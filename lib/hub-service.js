// DeepSeek Flow public workflow hub. Browsing and download are read-only. The
// only method that writes to GitHub is upload(), and it refuses to start
// without the explicit consent flag set by the confirmation UI.

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import {
  HUB_INDEX_SCHEMA,
  HUB_LIMITS,
  HUB_MIRROR_BASE,
  HUB_RAW_BASE,
  HUB_REPOSITORY,
  HUB_REPOSITORY_URL,
  HUB_SITE_BASE,
  assertHubIndex,
  assertWorkflowPackage,
  buildHubIndex,
  buildWorkflowPackage,
  compareSemver,
  isValidHubId,
  isValidSemver,
  makeCatalogEntry,
  normalizeHubTags,
  packageText,
  pluginSatisfies,
  slugifyWorkflowId,
  stableStringify,
  validateUploadMetadata
} from "./hub-protocol.js";
import { resolveGitHubToken } from "./hub-github.js";
import { flowRevision } from "./dflow-store.js";
import {
  HUB_RELEASE_DOWNLOAD_BASE,
  HUB_STATS_MAX_BYTES,
  mergeCatalogDownloads,
  normalizeHubStats,
  releaseAssetUrl
} from "./hub-stats.js";

const unique = (values) => [...new Set(values.filter(Boolean))];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const blankState = () => ({ schema: 1, installations: [] });
const blankSubmissions = () => ({ schema: 1, submissions: [] });

function hubError(code, message) {
  const error = new Error(`${code}: ${message}`);
  error.code = code;
  return error;
}

function messageOf(error) {
  return String(error?.message ?? error).slice(0, 500);
}

function normalizeRegistryBase(value) {
  if (!value) return null;
  try {
    let url = new URL(String(value));
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.pathname.endsWith("index.json")) url = new URL(".", url);
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    return url.toString();
  } catch {
    return null;
  }
}

function baseLabel(value) {
  try {
    return new URL(value).host;
  } catch {
    return String(value);
  }
}

function stripDsfPrefix(name) {
  return String(name ?? "").replace(/^DSF-\s*/i, "").trim();
}

export class WorkflowHubService {
  constructor(host, options = {}) {
    this.host = host;
    this.root = join(host.root, "hub");
    this.cacheFile = join(this.root, "cache", "catalog.json");
    this.packagesDir = join(this.root, "cache", "packages");
    this.installedFile = join(this.root, "installed.json");
    this.submissionsFile = join(this.root, "submissions.json");
    this.pluginVersion = options.pluginVersion ?? "0.11.1";
    this.repository = options.repository ?? HUB_REPOSITORY;
    this.apiBase = String(options.githubApiBase ?? "https://api.github.com").replace(/\/+$/, "");
    this.rawBase = normalizeRegistryBase(options.rawBase ?? HUB_RAW_BASE);
    this.mirrorBase = normalizeRegistryBase(options.mirrorBase ?? HUB_MIRROR_BASE);
    // Official catalogs are served next to GitHub release assets so downloads
    // can be counted. Custom registries (and tests) stay on their own bases
    // unless a downloadBase is configured explicitly.
    const officialRegistry = this.rawBase === normalizeRegistryBase(HUB_RAW_BASE) && this.mirrorBase === normalizeRegistryBase(HUB_MIRROR_BASE);
    this.officialRegistry = officialRegistry;
    const requestedDownloads = options.downloadBase === undefined ? (officialRegistry ? HUB_RELEASE_DOWNLOAD_BASE : null) : options.downloadBase;
    this.downloadBase = normalizeRegistryBase(requestedDownloads);
    this.statsCacheFile = join(this.root, "cache", "stats.json");
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider ?? (() => resolveGitHubToken());
    this.installPackage = options.installPackage;
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.githubTimeoutMs = options.githubTimeoutMs ?? 30000;
    this.freshMs = options.freshMs ?? 120000;
    this.forkPollMs = options.forkPollMs ?? 1500;
    this.forkPolls = options.forkPolls ?? 12;
    this.locks = new Map();
  }

  // ---------- small reliability helpers ----------

  async _withLock(key, task) {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release;
    const waiting = new Promise((resolveWaiting) => { release = resolveWaiting; });
    const tail = previous.then(() => waiting);
    this.locks.set(key, tail);
    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.locks.get(key) === tail) this.locks.delete(key);
    }
  }

  async _delay(ms) {
    if (!ms) return;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
  }

  async _atomicWrite(path, data) {
    await mkdir(dirname(path), { recursive: true });
    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, data);
    await rename(temporary, path);
  }

  async _writeJson(path, value) {
    await this._atomicWrite(path, `${stableStringify(value, 2)}\n`);
  }

  async _readJson(path, fallback = null) {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
      if (error?.code === "ENOENT") return fallback;
      return fallback;
    }
  }

  _requireSession(sessionId) {
    if (typeof sessionId !== "string" || !sessionId.trim()) throw hubError("HUB_INVALID_REQUEST", "sessionId is required.");
    return sessionId;
  }

  async _http(url, { method = "GET", headers = {}, body, timeoutMs = this.timeoutMs, maxBytes = HUB_LIMITS.packageBytes } = {}) {
    if (typeof this.fetchImpl !== "function") throw new Error("This runtime has no fetch implementation.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetchImpl(url, { method, headers, body, signal: controller.signal, redirect: "follow" });
      const status = Number(response.status);
      const ok = Boolean(response.ok ?? (status >= 200 && status < 300));
      if (status === 304) return { ok: false, status, headers: response.headers, bytes: Buffer.alloc(0), text: "" };
      // Error bodies are bounded too. Never call response.text()/arrayBuffer()
      // on an unbounded remote response: a large proxy error page must not be
      // buffered just to show a short diagnostic.
      const limit = ok ? maxBytes : Math.min(maxBytes, 4096);
      const declared = Number(response.headers?.get?.("content-length") ?? NaN);
      if (Number.isFinite(declared) && declared > limit) {
        if (ok) throw new Error(`response exceeds the ${maxBytes}-byte limit`);
        try { await response.body?.cancel?.(); } catch {}
        return { ok: false, status, headers: response.headers, bytes: Buffer.alloc(0), text: `Response body omitted: ${declared} bytes exceeds the ${limit}-byte error limit.` };
      }
      let bytes;
      if (response.body && typeof response.body.getReader === "function") {
        const reader = response.body.getReader();
        const chunks = [];
        let total = 0;
        let truncated = false;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = Buffer.from(value);
          if (total + chunk.length > limit) {
            if (!ok) chunks.push(chunk.subarray(0, limit - total));
            try { await reader.cancel(); } catch {}
            if (ok) throw new Error(`response exceeds the ${maxBytes}-byte limit`);
            truncated = true;
            break;
          }
          total += chunk.length;
          chunks.push(chunk);
        }
        bytes = Buffer.concat(chunks);
        if (!truncated && bytes.length > limit) bytes = bytes.subarray(0, limit);
      } else {
        if (!ok) return { ok: false, status, headers: response.headers, bytes: Buffer.alloc(0), text: "" };
        bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > limit) {
          throw new Error(`response exceeds the ${maxBytes}-byte limit`);
        }
      }
      if (!ok) return { ok: false, status, headers: response.headers, bytes: Buffer.alloc(0), text: bytes.toString("utf8").slice(0, 4000) };
      return { ok: true, status, headers: response.headers, bytes, text: "" };
    } finally {
      clearTimeout(timer);
    }
  }

  _githubFailure(result) {
    let detail = result.text || `HTTP ${result.status}`;
    try {
      const parsed = JSON.parse(detail);
      detail = parsed.message || detail;
      if (typeof parsed.documentation_url === "string") detail += ` (${parsed.documentation_url})`;
    } catch {}
    if (result.status === 401) return hubError("HUB_GITHUB_AUTH", `GitHub rejected the login token (401). Run \`gh auth login\` or set DEEPSEEK_FLOW_GITHUB_TOKEN, then retry. ${detail}`);
    if (result.status === 403 && /rate limit/i.test(detail)) return hubError("HUB_GITHUB_RATE_LIMIT", `GitHub API rate limit reached. Wait a little and retry. ${detail}`);
    if (result.status === 403) return hubError("HUB_GITHUB_FORBIDDEN", `GitHub denied this action (403). Check that your token can write to the repository. ${detail}`);
    if (result.status === 404) return hubError("HUB_GITHUB_NOT_FOUND", `GitHub resource was not found (404). ${detail}`);
    if (result.status === 409) return hubError("HUB_GITHUB_CONFLICT", `The repository changed while publishing. Retry the upload. ${detail}`);
    if (result.status === 422) return hubError("HUB_GITHUB_REJECTED", `GitHub rejected the request (422). ${detail}`);
    return hubError(`HUB_GITHUB_HTTP_${result.status}`, `GitHub API error (${result.status}). ${detail}`);
  }

  async _github(method, path, { token, body, allow = [], timeoutMs = this.githubTimeoutMs, maxBytes = 2 * 1024 * 1024 } = {}) {
    const headers = {
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "deepseek-flow-hub",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    };
    const result = await this._http(`${this.apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      timeoutMs,
      maxBytes
    });
    if (allow.includes(result.status)) return { ok: false, status: result.status, data: null };
    if (!result.ok) throw this._githubFailure(result);
    let data = null;
    if (result.bytes.length > 0) {
      try {
        data = JSON.parse(result.bytes.toString("utf8"));
      } catch {
        throw hubError("HUB_GITHUB_RESPONSE", "GitHub returned an unreadable response. Retry the action.");
      }
    }
    return { ok: true, status: result.status, data };
  }

  // ---------- catalog and verified bundle downloads ----------

  _registryBases() {
    return unique([this.rawBase, this.mirrorBase]);
  }

  async _readCatalogCache() {
    const cached = await this._readJson(this.cacheFile, null);
    if (!cached || !cached.index || typeof cached.source !== "string" || !Number.isFinite(cached.fetchedAt)) return null;
    try {
      assertHubIndex(cached.index);
      return cached;
    } catch {
      return null;
    }
  }

  async _loadCatalog({ force = false } = {}) {
    return this._withLock("catalog", async () => {
      const cached = await this._readCatalogCache();
      if (!force && cached && Date.now() - cached.fetchedAt < this.freshMs) {
        return { index: cached.index, source: cached.source, fetchedAt: cached.fetchedAt, cached: true, stale: false, warnings: [] };
      }
      const warnings = [];
      for (const base of this._registryBases()) {
        try {
          const headers = { "Accept": "application/json", "User-Agent": "deepseek-flow-hub" };
          if (cached && cached.source === base && cached.etag) headers["If-None-Match"] = cached.etag;
          const result = await this._http(new URL("index.json", base).toString(), {
            headers,
            maxBytes: HUB_LIMITS.indexBytes,
            timeoutMs: this.timeoutMs
          });
          if (result.status === 304 && cached && cached.source === base) {
            const refreshed = { ...cached, fetchedAt: Date.now() };
            await this._writeJson(this.cacheFile, refreshed);
            return { index: cached.index, source: base, fetchedAt: refreshed.fetchedAt, cached: true, stale: false, warnings };
          }
          if (!result.ok) throw new Error(`HTTP ${result.status}`);
          let index;
          try {
            index = JSON.parse(result.bytes.toString("utf8"));
          } catch {
            throw new Error("index is not valid JSON");
          }
          assertHubIndex(index);
          const fresh = {
            index,
            source: base,
            fetchedAt: Date.now(),
            etag: result.headers?.get?.("etag") ?? null
          };
          await this._writeJson(this.cacheFile, fresh);
          return { index, source: base, fetchedAt: fresh.fetchedAt, cached: false, stale: false, warnings };
        } catch (error) {
          warnings.push(`${baseLabel(base)}: ${messageOf(error)}`);
        }
      }
      if (cached) return { index: cached.index, source: cached.source, fetchedAt: cached.fetchedAt, cached: true, stale: true, warnings };
      throw hubError("HUB_UNAVAILABLE", `Unable to load the public Workflow Hub (${warnings.join("; ")}). Check your network connection and try again.`);
    });
  }

  async catalog(request = {}) {
    const force = request?.force === true;
    const loaded = await this._loadCatalog({ force });
    const statsLoaded = await this._loadStats(loaded, { force });
    const installed = await this._installedForSession(typeof request?.sessionId === "string" ? request.sessionId : "");
    return {
      catalog: mergeCatalogDownloads(loaded.index, statsLoaded.stats),
      source: loaded.source,
      fetchedAt: loaded.fetchedAt,
      cached: loaded.cached,
      stale: loaded.stale,
      warnings: loaded.warnings,
      stats: {
        available: Boolean(statsLoaded.stats),
        generatedAt: statsLoaded.stats?.generatedAt ?? null,
        source: statsLoaded.source,
        cached: statsLoaded.cached,
        stale: statsLoaded.stale
      },
      pluginVersion: this.pluginVersion,
      repository: this.repository,
      repositoryUrl: HUB_REPOSITORY_URL,
      installed
    };
  }

  _statsBases(loaded) {
    const bases = unique([loaded?.source, ...this._registryBases()]);
    // The Hub publishes stats.json through GitHub Pages (the workflow cannot
    // push to protected main). Official catalogs read it there; custom
    // registries and tests keep stats beside their own index.
    return this.officialRegistry ? unique([HUB_SITE_BASE, ...bases]) : bases;
  }

  async _readStatsCache() {
    const cached = await this._readJson(this.statsCacheFile, null);
    if (!cached || typeof cached !== "object") return null;
    const stats = normalizeHubStats(cached.stats);
    if (!stats) return null;
    return {
      stats,
      source: typeof cached.source === "string" ? cached.source : null,
      fetchedAt: Number.isFinite(cached.fetchedAt) ? cached.fetchedAt : 0
    };
  }

  // Download counters are a best-effort overlay: a missing, slow or malformed
  // stats.json never blocks the catalog. A fresh cached copy wins; after that
  // a stale cache is still better than showing no numbers at all.
  async _loadStats(loaded, { force = false } = {}) {
    return this._withLock("stats", async () => {
      const cached = await this._readStatsCache();
      if (cached && !force && Date.now() - cached.fetchedAt < this.freshMs) {
        return { stats: cached.stats, source: cached.source, cached: true, stale: false };
      }
      for (const base of this._statsBases(loaded)) {
        try {
          const result = await this._http(new URL("stats.json", base).toString(), {
            headers: { "Accept": "application/json", "User-Agent": "deepseek-flow-hub" },
            maxBytes: HUB_STATS_MAX_BYTES,
            timeoutMs: this.timeoutMs
          });
          if (!result.ok) throw new Error(`HTTP ${result.status}`);
          let parsed;
          try {
            parsed = JSON.parse(result.bytes.toString("utf8"));
          } catch {
            throw new Error("invalid JSON");
          }
          const stats = normalizeHubStats(parsed);
          if (!stats) throw new Error("invalid stats document");
          await this._writeJson(this.statsCacheFile, { stats, source: base, fetchedAt: Date.now() });
          return { stats, source: base, cached: false, stale: false };
        } catch {
          // Try the next registry base.
        }
      }
      if (cached) return { stats: cached.stats, source: cached.source, cached: true, stale: true };
      return { stats: null, source: null, cached: false, stale: false };
    });
  }

  _releaseFor(entry, version) {
    if (version === undefined || version === null || version === "") return entry.versions.find((release) => release.version === entry.latest) ?? null;
    return entry.versions.find((release) => release.version === version) ?? null;
  }

  _verifyBundleBytes(bytes, entry, release) {
    if (bytes.length !== release.size) throw new Error(`size mismatch (expected ${release.size}, received ${bytes.length})`);
    const actualChecksum = sha256(bytes);
    if (actualChecksum !== release.checksum) throw new Error("SHA-256 checksum mismatch");
    let rawText;
    try {
      rawText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("package is not valid UTF-8");
    }
    let pkg;
    try {
      pkg = JSON.parse(rawText);
    } catch {
      throw new Error("package is not valid JSON");
    }
    assertWorkflowPackage(pkg);
    const mismatches = [];
    if (pkg.id !== entry.id) mismatches.push("id");
    if (pkg.version !== release.version) mismatches.push("version");
    if (pkg.name !== entry.name) mismatches.push("name");
    if (pkg.description !== entry.description) mismatches.push("description");
    if (pkg.author?.github !== entry.author.github || (pkg.author?.name ?? undefined) !== (entry.author?.name ?? undefined)) mismatches.push("author");
    if (pkg.license !== entry.license) mismatches.push("license");
    if (pkg.category !== entry.category) mismatches.push("category");
    if (JSON.stringify(pkg.tags) !== JSON.stringify(entry.tags)) mismatches.push("tags");
    if (pkg.publishedAt !== release.publishedAt) mismatches.push("publishedAt");
    if (pkg.minPluginVersion !== release.minPluginVersion) mismatches.push("minPluginVersion");
    if (mismatches.length) throw new Error(`package metadata does not match the index: ${mismatches.join(", ")}`);
    return { pkg, rawText };
  }

  async _readCachedBundle(entry, release) {
    if (!/^[0-9a-f]{64}$/.test(release.checksum ?? "")) return null;
    try {
      const bytes = await readFile(join(this.packagesDir, `${release.checksum}.json`));
      const verified = this._verifyBundleBytes(bytes, entry, release);
      return { ...verified, checksum: release.checksum, size: bytes.length, base: "cache", cached: true };
    } catch {
      return null;
    }
  }

  async _fetchBundle(loaded, entry, release, { force = false } = {}) {
    const warnings = [...(loaded.warnings ?? [])];
    if (!force) {
      const cached = await this._readCachedBundle(entry, release);
      if (cached) return { ...cached, stale: Boolean(loaded.stale), warnings };
    }
    // GitHub release assets are the canonical copy: fetching them there is
    // what increments the download counter the Hub reports. A release that is
    // missing or unreachable falls through to the raw/mirror catalog copies.
    const releaseUrl = releaseAssetUrl(entry.id, release.version, this.downloadBase);
    if (releaseUrl) {
      try {
        const result = await this._http(releaseUrl, {
          headers: { "Accept": "application/json", "User-Agent": "deepseek-flow-hub" },
          maxBytes: HUB_LIMITS.packageBytes,
          timeoutMs: this.timeoutMs
        });
        if (!result.ok) throw new Error(`HTTP ${result.status}`);
        const verified = this._verifyBundleBytes(result.bytes, entry, release);
        await this._atomicWrite(join(this.packagesDir, `${release.checksum}.json`), Buffer.from(verified.rawText, "utf8"));
        return { ...verified, checksum: release.checksum, size: result.bytes.length, base: this.downloadBase, cached: false, stale: false, warnings };
      } catch (error) {
        warnings.push(`${baseLabel(this.downloadBase)}: ${messageOf(error)}`);
      }
    }
    const bases = unique([loaded.source, ...this._registryBases()]);
    for (const base of bases) {
      try {
        const result = await this._http(new URL(release.path, base).toString(), {
          headers: { "Accept": "application/json", "User-Agent": "deepseek-flow-hub" },
          maxBytes: HUB_LIMITS.packageBytes,
          timeoutMs: this.timeoutMs
        });
        if (!result.ok) throw new Error(`HTTP ${result.status}`);
        const verified = this._verifyBundleBytes(result.bytes, entry, release);
        const path = join(this.packagesDir, `${release.checksum}.json`);
        await this._atomicWrite(path, Buffer.from(verified.rawText, "utf8"));
        return { ...verified, checksum: release.checksum, size: result.bytes.length, base, cached: false, stale: false, warnings };
      } catch (error) {
        warnings.push(`${baseLabel(base)}: ${messageOf(error)}`);
      }
    }
    throw hubError("HUB_DOWNLOAD_FAILED", `Could not download and verify ${entry.id}@${release.version} (${warnings.join("; ")}).`);
  }

  // ---------- local installation state ----------

  async _readInstallations() {
    const state = await this._readJson(this.installedFile, blankState());
    return state?.schema === 1 && Array.isArray(state.installations) ? state.installations : [];
  }

  async _readDocumentSnapshot(flow) {
    if (!flow?.docRoot || !flow?.docs || typeof flow.docs !== "object") return null;
    const readDocument = async (relativePath) => {
      if (typeof relativePath !== "string" || !relativePath) return null;
      try {
        const absolute = resolve(flow.docRoot, relativePath);
        const inside = relative(flow.docRoot, absolute);
        if (!inside || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside)) return null;
        const text = await readFile(absolute, "utf8");
        return sha256(text.trimEnd());
      } catch {
        return null;
      }
    };
    const snapshot = {
      workflow: await readDocument(flow.workflowDoc ?? "WORKFLOW.md"),
      steps: {}
    };
    for (const [nodeId, docPath] of Object.entries(flow.docs)) {
      snapshot.steps[nodeId] = await readDocument(docPath);
    }
    return snapshot;
  }

  async _documentsModified(flow, baseline) {
    if (!baseline || typeof baseline !== "object") return true;
    const current = await this._readDocumentSnapshot(flow);
    if (!current) return true;
    if ((baseline.workflow ?? null) !== (current.workflow ?? null)) return true;
    const stepIds = new Set([...Object.keys(baseline.steps ?? {}), ...Object.keys(current.steps ?? {})]);
    for (const stepId of stepIds) {
      if ((baseline.steps?.[stepId] ?? null) !== (current.steps?.[stepId] ?? null)) return true;
    }
    return false;
  }

  // Bind an overwrite confirmation to both the Host revision and the actual
  // Markdown bytes. Direct edits to WORKFLOW.md / STEP.md do not bump the
  // stored revision, so a revision alone is not enough to prove that the copy
  // the user reviewed is still the copy that will be replaced.
  async _documentFingerprint(flow, revision = flowRevision(flow), snapshot = undefined) {
    const documents = snapshot === undefined ? await this._readDocumentSnapshot(flow) : snapshot;
    const steps = Object.fromEntries(Object.entries(documents?.steps ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    return sha256(stableStringify({ revision, documents: documents ? { ...documents, steps } : null }));
  }

  async _installedForSession(sessionId) {
    if (!sessionId) return [];
    let flows;
    try {
      flows = (await this.host.store.session(sessionId)).flows ?? [];
    } catch {
      return [];
    }
    const byId = new Map(flows.map((flow) => [flow.id, flow]));
    const installations = await this._readInstallations();
    const result = [];
    const recorded = new Set();
    for (const record of installations) {
      if (record.sessionId !== sessionId) continue;
      const flow = byId.get(record.localFlowId);
      if (!flow) continue;
      recorded.add(record.workflowId);
      const revision = flowRevision(flow);
      const documentsModified = await this._documentsModified(flow, record.documents);
      const { documents: _documents, ...publicRecord } = record;
      result.push({ ...publicRecord, revision, modified: revision !== record.revision || documentsModified });
    }
    // A copied flow or a failed ledger write can leave a flow without its
    // Session record. The Hub marker on the flow still identifies it, so an
    // explicit update is possible instead of being misreported as foreign.
    for (const flow of flows) {
      const marker = flow?.hub;
      if (!marker || typeof marker !== "object") continue;
      if (!isValidHubId(marker.workflowId) || !isValidSemver(marker.version)) continue;
      if (recorded.has(marker.workflowId)) continue;
      const revision = flowRevision(flow);
      result.push({
        sessionId,
        workflowId: marker.workflowId,
        localFlowId: flow.id,
        version: marker.version,
        checksum: /^[0-9a-f]{64}$/.test(marker.checksum ?? "") ? marker.checksum : null,
        revision,
        installedAt: typeof marker.installedAt === "string" ? marker.installedAt : null,
        updatedAt: typeof marker.installedAt === "string" ? marker.installedAt : null,
        installedFrom: "marketplace",
        // Without a ledger revision there is no trustworthy local baseline;
        // require explicit overwrite confirmation rather than assume pristine.
        modified: true,
        recovered: true
      });
    }
    return result;
  }

  async _writeInstallations(installations) {
    await this._writeJson(this.installedFile, { schema: 1, installations });
  }

  async _readSubmissions() {
    const state = await this._readJson(this.submissionsFile, blankSubmissions());
    return state?.schema === 1 && Array.isArray(state.submissions) ? state.submissions : [];
  }

  async _writeSubmissions(submissions) {
    await this._writeJson(this.submissionsFile, { schema: 1, submissions });
  }

  // ---------- preview and install ----------

  async _previewInstall(request = {}) {
    const sessionId = this._requireSession(request?.sessionId);
    const workflowId = request?.workflowId;
    if (!isValidHubId(workflowId)) throw hubError("HUB_INVALID_REQUEST", "A valid workflowId is required.");
    const loaded = await this._loadCatalog({});
    const entry = loaded.index.workflows.find((candidate) => candidate.id === workflowId);
    if (!entry) throw hubError("HUB_WORKFLOW_NOT_FOUND", `Workflow "${workflowId}" is not in the public hub.`);
    const release = this._releaseFor(entry, request?.version);
    if (!release) throw hubError("HUB_VERSION_NOT_FOUND", `Version "${String(request?.version)}" is not published for "${workflowId}".`);
    const bundle = await this._fetchBundle(loaded, entry, release);
    const installations = await this._installedForSession(sessionId);
    const session = await this.host.store.session(sessionId);
    const targetFlowId = `hub--${entry.id}`;
    let installed = installations.find((candidate) => candidate.workflowId === entry.id) ?? null;
    const exists = (session.flows ?? []).some((flow) => flow.id === targetFlowId);
    let conflict = null;
    if (exists) conflict = installed ? (installed.modified ? "modified" : "installed") : "foreign";
    else installed = null;
    const targetFlow = exists ? (session.flows ?? []).find((flow) => flow.id === targetFlowId) : null;
    const documentSnapshot = conflict === "installed" || conflict === "modified"
      ? await this._readDocumentSnapshot(targetFlow)
      : null;
    const overwriteToken = documentSnapshot
      ? await this._documentFingerprint(targetFlow, installed.revision, documentSnapshot)
      : null;
    const alreadyLatest = installed ? compareSemver(installed.version, entry.latest) >= 0 : false;
    const preview = {
      workflow: entry,
      release,
      package: bundle.pkg,
      workflowId: entry.id,
      targetFlowId,
      bundle: {
        checksum: release.checksum,
        size: release.size,
        cached: bundle.cached,
        stale: Boolean(bundle.stale),
        warnings: bundle.warnings
      },
      compatible: pluginSatisfies(this.pluginVersion, release.minPluginVersion),
      pluginVersion: this.pluginVersion,
      installed,
      conflict,
      exists,
      overwriteToken,
      canOverwrite: conflict === "installed" || conflict === "modified",
      alreadyLatest,
      updateAvailable: installed ? compareSemver(installed.version, entry.latest) < 0 : false,
      isDowngrade: installed ? compareSemver(release.version, installed.version) < 0 : false
    };
    return { preview, documentSnapshot };
  }

  async previewInstall(request = {}) {
    return (await this._previewInstall(request)).preview;
  }

  async install(request = {}) {
    const sessionId = this._requireSession(request?.sessionId);
    const workflowId = request?.workflowId;
    if (!isValidHubId(workflowId)) throw hubError("HUB_INVALID_REQUEST", "A valid workflowId is required.");
    return this._withLock(`install:${sessionId}:${workflowId}`, async () => {
      const { preview, documentSnapshot } = await this._previewInstall({ sessionId, workflowId, version: request?.version });
      if (!preview.compatible) {
        throw hubError("HUB_INCOMPATIBLE", `This workflow needs DeepSeek Flow ${preview.release.minPluginVersion} or newer; the running plugin is ${this.pluginVersion}.`);
      }
      if (preview.conflict === "foreign") {
        throw hubError("HUB_FLOW_ID_CONFLICT", `This Session already has a local workflow with id "${preview.targetFlowId}" that was not installed from the hub. Rename or remove it, or install from another Session.`);
      }
      if (request?.overwrite === true && !preview.conflict) {
        throw hubError("HUB_FLOW_CHANGED", "The installed workflow changed after the preview. Review it again before overwriting.");
      }
      if (preview.conflict) {
        if (request?.overwrite !== true) {
          throw hubError("HUB_FLOW_EXISTS", `"${preview.workflow.name}" is already installed in this Session. Confirm an explicit update (or reinstall) to replace the local copy.`);
        }
        if (
          !Number.isInteger(request?.expectedRevision) ||
          request.expectedRevision !== preview.installed?.revision ||
          typeof request?.overwriteToken !== "string" ||
          request.overwriteToken !== preview.overwriteToken
        ) {
          throw hubError("HUB_FLOW_CHANGED", "The installed workflow changed after the preview. Review it again before overwriting.");
        }
      }
      let saved;
      try {
        saved = await this.installPackage({
          sessionId,
          package: preview.package,
          entry: preview.workflow,
          release: preview.release,
          overwrite: Boolean(preview.installed),
          expectedRevision: preview.installed?.revision,
          expectedDocuments: documentSnapshot
        });
      } catch (error) {
        if (
          error?.code === "HUB_FLOW_CHANGED"
          || error?.name === "FlowRevisionConflictError"
          || /revision conflict|changed since|Document changed while saving|Concurrent edit prevented rollback|Document changed on disk/i.test(String(error?.message))
        ) {
          throw hubError("HUB_FLOW_CHANGED", "The installed workflow changed while installing. Preview again before retrying.");
        }
        throw error;
      }
      if (!saved?.id) throw hubError("HUB_INSTALL_FAILED", "The Host did not confirm the installed workflow.");
      const now = new Date().toISOString();
      const documents = await this._readDocumentSnapshot(saved);
      const record = {
        sessionId,
        workflowId: preview.workflowId,
        localFlowId: saved.id,
        version: preview.package.version,
        checksum: preview.release.checksum,
        revision: flowRevision(saved),
        installedAt: now,
        updatedAt: now,
        installedFrom: "marketplace"
      };
      if (documents) record.documents = documents;
      // Different workflows can be installed concurrently. Serialize the
      // read-modify-write so neither installation record is lost.
      await this._withLock("installations", async () => {
        const installations = await this._readInstallations();
        const next = [...installations.filter((item) => !(item.sessionId === sessionId && item.workflowId === workflowId)), record];
        await this._writeInstallations(next);
      });
      const publicRecord = { ...record, modified: false };
      return {
        ok: true,
        flow: saved,
        installed: publicRecord,
        workflow: preview.workflow,
        release: preview.workflow.versions.find((item) => item.version === preview.package.version) ?? preview.release,
        previousVersion: preview.installed?.version ?? null,
        updated: Boolean(preview.installed),
        warnings: preview.bundle.warnings ?? []
      };
    });
  }

  // ---------- explicit upload, maintainer review gate and status ----------

  async _loadLocalUploadFlow(sessionId, flowId) {
    if (typeof flowId !== "string" || !flowId.trim()) throw hubError("HUB_INVALID_REQUEST", "flowId is required.");
    const session = await this.host.store.session(sessionId);
    const saved = (session.flows ?? []).find((flow) => flow.id === flowId);
    if (!saved) throw hubError("HUB_UPLOAD_LOCAL_ONLY", "Only a workflow saved in this Session can be uploaded. Save or copy the workflow into this Session first.");
    return { saved, session };
  }

  async _loadUploadFlowFromHost(sessionId, flowId) {
    const { saved } = await this._loadLocalUploadFlow(sessionId, flowId);
    if (typeof this.host.loadUploadFlow !== "function") {
      throw hubError("HUB_UPLOAD_UNAVAILABLE", "The Host upload loader is not configured.");
    }
    const flow = await this.host.loadUploadFlow(sessionId, saved);
    if (!flow?.workflowContent?.trim()) throw hubError("HUB_UPLOAD_INCOMPLETE", "The saved workflow has no WORKFLOW.md entry document. Save it in Studio before uploading.");
    return flow;
  }

  async prepareUpload(request = {}) {
    const sessionId = this._requireSession(request?.sessionId);
    const flowId = request?.flowId;
    const flow = await this._loadUploadFlowFromHost(sessionId, flowId);
    const cleanName = stripDsfPrefix(flow.name ?? flowId);
    return {
      flowId,
      nameSuggestion: cleanName || "Workflow",
      workflowIdSuggestion: slugifyWorkflowId(cleanName || flowId),
      descriptionSuggestion: typeof flow.description === "string" ? flow.description : "",
      nodeCount: Array.isArray(flow.nodes) ? flow.nodes.length : 0,
      edgeCount: Array.isArray(flow.edges) ? flow.edges.length : 0,
      docCount: flow.docs && typeof flow.docs === "object" ? Object.keys(flow.docs).length : 0,
      language: flow.language === "en" ? "en" : "zh",
      revision: Number.isInteger(flow.revision) ? flow.revision : 0
    };
  }

  async _getGitHubLogin(token) {
    const user = await this._github("GET", "/user", { token });
    const login = user.data?.login;
    if (typeof login !== "string" || !login) throw hubError("HUB_GITHUB_AUTH", "GitHub did not return an authenticated user. Check your token and retry.");
    return login;
  }

  async _refSha(repoPath, branch, token) {
    const ref = await this._github("GET", `/repos/${repoPath}/git/ref/heads/${branch}`, { token });
    const sha = ref.data?.object?.sha;
    if (typeof sha !== "string" || !sha) throw hubError("HUB_GITHUB_RESPONSE", `GitHub did not return the branch head for ${repoPath}/${branch}.`);
    return sha;
  }

  async _prepareUploadBranch({ token, login, pkg, beforeBranch }) {
    const [owner] = this.repository.split("/");
    const repoInfo = await this._github("GET", `/repos/${this.repository}`, { token });
    const baseBranch = repoInfo.data?.default_branch || "main";
    const ownerUpload = login.toLowerCase() === owner.toLowerCase();
    let headRepoPath = this.repository;
    let headBranch = baseBranch;
    let upstreamSha = await this._refSha(this.repository, baseBranch, token);
    // Preflight the public index before creating a fork or any branch. The
    // same check runs again after fork sync, immediately before the branch is
    // created, so a predictable ID/version conflict leaves no orphan writes.
    if (beforeBranch) await beforeBranch({ baseBranch, headRepoPath, upstreamSha, ownerUpload });

    if (!ownerUpload) {
      headRepoPath = `${login}/${this.repository.split("/")[1]}`;
      let fork = await this._github("GET", `/repos/${headRepoPath}`, { token, allow: [404] });
      if (!fork.ok) {
        const forkCreation = await this._github("POST", `/repos/${this.repository}/forks`, { token, body: { default_branch_only: true } });
        // GitHub returns 202 with the queued clone. A fork may need a few
        // seconds before its default branch ref becomes readable.
        if (forkCreation.status !== 201 && forkCreation.status !== 202 && forkCreation.status !== 200) {
          throw hubError("HUB_FORK_FAILED", "GitHub did not accept the fork request.");
        }
        for (let attempt = 0; attempt < this.forkPolls; attempt += 1) {
          await this._delay(this.forkPollMs);
          fork = await this._github("GET", `/repos/${headRepoPath}`, { token, allow: [404] });
          if (fork.ok) break;
        }
        if (!fork.ok) {
          throw hubError("HUB_FORK_PENDING", `Your GitHub fork (${headRepoPath}) is still being created. Wait a moment and submit again; no pull request was opened yet.`);
        }
      }
      headBranch = fork.data?.default_branch || baseBranch;
      // Fast-forward the fork's default branch to the upstream head before
      // creating the submission branch. Retry via merge-upstream if needed.
      let synced = false;
      for (let attempt = 0; attempt < 3 && !synced; attempt += 1) {
        const merge = await this._github("POST", `/repos/${headRepoPath}/merge-upstream`, { token, body: { branch: headBranch }, allow: [409, 422] });
        if (!merge.ok && attempt === 2) {
          throw hubError("HUB_FORK_SYNC", `Could not fast-forward your fork (${headRepoPath}). Open your fork on GitHub, sync it with upstream, and retry the upload.`);
        }
        for (let poll = 0; poll < this.forkPolls; poll += 1) {
          if (poll > 0) await this._delay(this.forkPollMs);
          try {
            const forkSha = await this._refSha(headRepoPath, headBranch, token);
            if (forkSha === upstreamSha) { synced = true; break; }
            // merge-upstream can fast-forward to a newer upstream commit than
            // the one we read before the request. Accept the fork only when it
            // exactly matches the current upstream head, and use that head as
            // the submission branch base.
            const currentUpstreamSha = await this._refSha(this.repository, baseBranch, token);
            if (forkSha === currentUpstreamSha) {
              upstreamSha = currentUpstreamSha;
              synced = true;
              break;
            }
          } catch {}
        }
      }
      if (!synced) throw hubError("HUB_FORK_SYNC", `Your fork (${headRepoPath}) is still syncing with upstream. Wait a moment and submit again.`);
    }

    if (beforeBranch) await beforeBranch({ baseBranch, headRepoPath, upstreamSha, ownerUpload });
    const branch = `hub-upload-${pkg.id.slice(0, 20)}-${pkg.version.replace(/\./g, "-")}-${Date.now().toString(36)}`;
    try {
      await this._github("POST", `/repos/${headRepoPath}/git/refs`, { token, body: { ref: `refs/heads/${branch}`, sha: upstreamSha } });
    } catch (error) {
      throw hubError("HUB_BRANCH_CREATE_FAILED", `Could not create the submission branch. Check that your GitHub account can write to ${headRepoPath}. ${messageOf(error)}`);
    }
    return { baseBranch, headRepoPath, branch, ownerUpload, upstreamSha };
  }

  async _putRepoFile({ token, repoPath, path, body }) {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    return this._github("PUT", `/repos/${repoPath}/contents/${encoded}`, { token, body, maxBytes: 4 * 1024 * 1024 });
  }

  async _readRepoText({ token, repoPath, path, ref }) {
    const encoded = path.split("/").map(encodeURIComponent).join("/");
    const response = await this._github("GET", `/repos/${repoPath}/contents/${encoded}?ref=${encodeURIComponent(ref)}`, { token });
    if (typeof response.data?.content === "string" && response.data.content.length > 0) {
      let text;
      try {
        text = Buffer.from(response.data.content.replace(/\s+/g, ""), "base64").toString("utf8");
      } catch {
        throw hubError("HUB_GITHUB_RESPONSE", `Could not decode ${path} from GitHub.`);
      }
      return { text, sha: response.data.sha };
    }
    if (typeof response.data?.download_url === "string") {
      const raw = await this._http(response.data.download_url, {
        headers: { "Accept": "application/vnd.github.raw", ...(token ? { Authorization: `Bearer ${token}` } : {}), "User-Agent": "deepseek-flow-hub" },
        maxBytes: HUB_LIMITS.indexBytes,
        timeoutMs: this.githubTimeoutMs
      });
      if (!raw.ok) throw hubError("HUB_GITHUB_RESPONSE", `Could not read ${path} from GitHub.`);
      return { text: raw.bytes.toString("utf8"), sha: response.data.sha };
    }
    throw hubError("HUB_GITHUB_RESPONSE", `GitHub did not return the contents of ${path}.`);
  }

  _renderPullRequestBody({ pkg, path, checksum, size, login }) {
    const safe = (value) => String(value).replace(/[\r\n]+/g, " ").replace(/`/g, "'");
    return [
      "## Workflow submission",
      "",
      `**${safe(pkg.name)}** (\`${pkg.id}\` v${pkg.version}) by @${login}`,
      "",
      safe(pkg.description),
      "",
      "### Automated preflight",
      "- [x] DeepSeek Flow workflow protocol `deepseek-flow-workflow/1`",
      "- [x] Flow graph and semantic validation",
      "- [x] Index metadata and package metadata agree",
      `- [x] SHA-256 verified for \`${path}\` (${size} bytes)`,
      "- [x] Index updated and revalidated",
      "",
      "### Maintainer review checklist",
      "- [ ] Protocol fields, version, author ownership and license are accurate",
      "- [ ] Instructions are safe: no secrets, credential access, malicious downloads or destructive steps",
      "- [ ] Workflow graph, documentation and license permit public redistribution",
      "- [ ] Optional: smoke-test the workflow",
      "",
      "This pull request is the review gate: the workflow is not listed publicly until a maintainer approves and merges it.",
      "",
      "---",
      `Checksum: \`${checksum}\``
    ].join("\n");
  }

  async _readSubmissionIndex(token, ref) {
    const response = await this._readRepoText({ token, repoPath: this.repository, path: "index.json", ref });
    let index;
    try {
      index = JSON.parse(response.text);
    } catch {
      throw hubError("HUB_INDEX_INVALID", "The public hub index is not valid JSON. No pull request was opened.");
    }
    assertHubIndex(index);
    return index;
  }

  _assertSubmissionAllowed(baseIndex, pkg, login) {
    const existing = baseIndex.workflows.find((entry) => entry.id === pkg.id) ?? null;
    if (existing && existing.author.github.toLowerCase() !== login.toLowerCase()) {
      throw hubError("HUB_ID_TAKEN", `Workflow id "${pkg.id}" belongs to @${existing.author.github}. Choose a different workflowId.`);
    }
    if (existing && existing.versions.some((release) => release.version === pkg.version)) {
      throw hubError("HUB_VERSION_EXISTS", `Version ${pkg.version} of "${pkg.id}" is already published. Increase the version number.`);
    }
    if (existing && compareSemver(pkg.version, existing.latest) <= 0) {
      throw hubError("HUB_VERSION_ORDER", `New versions must be greater than the latest published version (${existing.latest}).`);
    }
    return existing;
  }

  async _createSubmissionPullRequest({ token, login, pkg, rawText }) {
    const bytes = Buffer.from(rawText, "utf8");
    const checksum = sha256(bytes);
    const size = bytes.length;
    const path = `workflows/${pkg.id}/${pkg.version}.json`;
    const prepared = await this._prepareUploadBranch({
      token,
      login,
      pkg,
      beforeBranch: async ({ baseBranch }) => {
        const baseIndex = await this._readSubmissionIndex(token, baseBranch);
        this._assertSubmissionAllowed(baseIndex, pkg, login);
      }
    });
    const { baseBranch, headRepoPath, branch, ownerUpload } = prepared;
    const packageBody = {
      message: `feat(hub): add ${pkg.id}@${pkg.version}`,
      content: bytes.toString("base64"),
      branch
    };
    try {
      await this._putRepoFile({ token, repoPath: headRepoPath, path, body: packageBody });
    } catch (error) {
      if (error?.code === "HUB_GITHUB_REJECTED" || error?.status === 422) {
        throw hubError("HUB_UPLOAD_WRITE_FAILED", `GitHub did not accept the new workflow file on ${headRepoPath}. Another submission may have used this path; retry with a new branch. ${messageOf(error)}`);
      }
      throw error;
    }

    const baseIndex = await this._readSubmissionIndex(token, baseBranch);
    const existing = this._assertSubmissionAllowed(baseIndex, pkg, login);
    const release = {
      version: pkg.version,
      path,
      checksum,
      size,
      publishedAt: pkg.publishedAt,
      minPluginVersion: pkg.minPluginVersion
    };
    const nextEntry = existing
      ? {
          ...existing,
          name: pkg.name,
          description: pkg.description,
          author: pkg.author,
          license: pkg.license,
          category: pkg.category,
          tags: pkg.tags,
          latest: pkg.version,
          versions: [...existing.versions, release].sort((left, right) => compareSemver(left.version, right.version))
        }
      : makeCatalogEntry(pkg, { path, checksum, size });
    const nextIndex = buildHubIndex(
      [...baseIndex.workflows.filter((entry) => entry.id !== pkg.id), nextEntry].sort((left, right) => left.id.localeCompare(right.id)),
      new Date().toISOString()
    );
    assertHubIndex(nextIndex);
    const nextIndexText = `${stableStringify(nextIndex, 2)}\n`;
    const headIndexRead = await this._readRepoText({ token, repoPath: headRepoPath, path: "index.json", ref: branch });
    try {
      await this._putRepoFile({
        token,
        repoPath: headRepoPath,
        path: "index.json",
        body: {
          message: `chore(hub): add ${pkg.id}@${pkg.version} to index`,
          content: Buffer.from(nextIndexText, "utf8").toString("base64"),
          sha: headIndexRead.sha,
          branch
        }
      });
    } catch (error) {
      if (error?.code === "HUB_GITHUB_CONFLICT") {
        throw hubError("HUB_INDEX_CHANGED", "The public hub index was updated while you were submitting. Retry the upload; your new submission branch is safe to discard.");
      }
      throw error;
    }
    const pr = await this._github("POST", `/repos/${this.repository}/pulls`, {
      token,
      body: {
        title: `[Hub] ${pkg.id} v${pkg.version}`,
        head: ownerUpload ? branch : `${login}:${branch}`,
        base: baseBranch,
        body: this._renderPullRequestBody({ pkg, path, checksum, size, login })
      }
    });
    return {
      number: pr.data?.number,
      url: pr.data?.html_url,
      title: pr.data?.title ?? `[Hub] ${pkg.id} v${pkg.version}`,
      state: pr.data?.state ?? "open",
      branch,
      headRepoPath,
      baseBranch,
      checksum,
      size,
      path
    };
  }

  async upload(request = {}) {
    if (request?.consent !== true) {
      throw hubError("HUB_CONSENT_REQUIRED", "Uploading is off by default. Tick the explicit publication confirmation before submitting.");
    }
    const sessionId = this._requireSession(request?.sessionId);
    const flowId = request?.flowId;
    const metadata = request?.metadata;
    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) throw hubError("HUB_UPLOAD_INVALID", "Upload metadata is required.");
    // Build and validate the complete, portable package from the authoritative
    // saved flow before asking GitHub for anything. Nothing is uploaded yet.
    const flow = await this._loadUploadFlowFromHost(sessionId, flowId);
    const normalizedMetadata = { ...metadata, tags: normalizeHubTags(metadata.tags) };
    const metadataErrors = validateUploadMetadata(normalizedMetadata);
    if (metadataErrors.length > 0) {
      throw hubError("HUB_UPLOAD_INVALID", `Check the upload details:\n- ${metadataErrors.join("\n- ")}`);
    }
    let token;
    try {
      token = await this.tokenProvider();
    } catch {
      token = null;
    }
    if (!token) {
      throw hubError("HUB_GITHUB_AUTH", "GitHub upload needs an authenticated account. Run `gh auth login` or set DEEPSEEK_FLOW_GITHUB_TOKEN, then retry. No files have been sent.");
    }
    const login = await this._getGitHubLogin(token);
    const author = {
      github: login,
      ...(normalizedMetadata.authorName ? { name: normalizedMetadata.authorName } : {})
    };
    let pkg;
    try {
      pkg = buildWorkflowPackage({
        flow,
        metadata: normalizedMetadata,
        author,
        publishedAt: new Date().toISOString(),
        minPluginVersion: this.pluginVersion
      });
    } catch (error) {
      throw hubError("HUB_UPLOAD_INVALID", messageOf(error).replace(/^Error:\s*/, ""));
    }
    const rawText = packageText(pkg);
    const bytes = Buffer.from(rawText, "utf8");
    if (bytes.length > HUB_LIMITS.packageBytes) throw hubError("HUB_UPLOAD_INVALID", "The workflow package is larger than the public hub limit.");
    let pull;
    try {
      pull = await this._createSubmissionPullRequest({ token, login, pkg, rawText });
    } catch (error) {
      if (error?.code?.startsWith?.("HUB_")) throw error;
      throw hubError("HUB_UPLOAD_FAILED", messageOf(error));
    }
    if (!Number.isInteger(pull.number) || !pull.url) throw hubError("HUB_GITHUB_RESPONSE", "GitHub did not return the created pull request. Check your GitHub notifications before retrying.");
    const now = new Date().toISOString();
    const record = {
      id: `pr-${pull.number}`,
      sessionId,
      flowId,
      workflowId: pkg.id,
      version: pkg.version,
      name: pkg.name,
      authorLogin: login,
      prNumber: pull.number,
      prUrl: pull.url,
      prTitle: pull.title,
      branch: pull.branch,
      status: "pending",
      submittedAt: now,
      updatedAt: now,
      mergedAt: null
    };
    let recorded = true;
    try {
      await this._withLock("submissions", async () => {
        const submissions = await this._readSubmissions();
        await this._writeSubmissions([record, ...submissions.filter((item) => item.prNumber !== record.prNumber)]);
      });
    } catch {
      // The PR is already open on GitHub. A local ledger failure must not turn
      // that success into a retry prompt that would open a duplicate PR.
      recorded = false;
    }
    return {
      ok: true,
      recorded,
      warnings: recorded ? [] : ["The pull request was opened, but its review status could not be saved locally. Keep its link to track it on GitHub."],
      submission: record,
      release: { version: pkg.version, path: pull.path, checksum: pull.checksum, size: pull.size },
      package: { id: pkg.id, name: pkg.name, version: pkg.version }
    };
  }

  _statusForPull(data) {
    if (data?.merged) return "merged";
    if (data?.state === "closed") return "closed";
    if (data?.draft) return "draft";
    return "pending";
  }

  async _fetchPullStatus(number, token) {
    const path = `/repos/${this.repository}/pulls/${number}`;
    let response;
    try {
      response = await this._github("GET", path, { token });
    } catch (error) {
      if (token && error?.code === "HUB_GITHUB_AUTH") response = await this._github("GET", path, {});
      else throw error;
    }
    const data = response.data ?? {};
    return {
      status: this._statusForPull(data),
      mergedAt: data.merged_at ?? null,
      closedAt: data.closed_at ?? null,
      prUrl: data.html_url ?? null,
      prTitle: data.title ?? null
    };
  }

  async submissions(request = {}) {
    const sessionId = typeof request?.sessionId === "string" && request.sessionId ? request.sessionId : null;
    let submissions = (await this._readSubmissions())
      .filter((item) => !sessionId || item.sessionId === sessionId)
      .sort((left, right) => String(right.submittedAt).localeCompare(String(left.submittedAt)));
    const warnings = [];
    if (request?.refresh === true) {
      let token = null;
      try { token = await this.tokenProvider(); } catch {}
      const open = submissions.filter((item) => item.status === "pending" || item.status === "draft");
      if (open.length > 0) {
        await this._withLock("submissions", async () => {
          const all = await this._readSubmissions();
          let changed = false;
          for (const item of open) {
            try {
              const fresh = await this._fetchPullStatus(item.prNumber, token);
              const target = all.find((candidate) => candidate.prNumber === item.prNumber);
              if (target) {
                Object.assign(target, fresh, { updatedAt: new Date().toISOString() });
                changed = true;
              }
            } catch (error) {
              warnings.push(`PR #${item.prNumber}: ${messageOf(error)}`);
            }
          }
          if (changed) await this._writeSubmissions(all);
        });
        submissions = (await this._readSubmissions())
          .filter((item) => !sessionId || item.sessionId === sessionId)
          .sort((left, right) => String(right.submittedAt).localeCompare(String(left.submittedAt)));
      }
    }
    return { submissions, warnings };
  }
}

export const workflowHubInternals = {
  normalizeRegistryBase,
  baseLabel,
  stripDsfPrefix,
  sha256,
  hubError
};
