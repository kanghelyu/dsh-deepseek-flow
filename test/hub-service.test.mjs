import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { loadFlowDocuments } from "../lib/document-workflow.js";
import { installHubPackage, registerTools } from "../lib/index.js";
import { UiStateStore } from "../lib/ui-state.js";
import {
  HUB_MIRROR_BASE,
  HUB_RAW_BASE,
  HUB_SITE_BASE,
  buildHubIndex,
  buildWorkflowPackage,
  compareSemver,
  makeCatalogEntry,
  packageText,
  stableStringify
} from "../lib/hub-protocol.js";
import { WorkflowHubService } from "../lib/hub-service.js";
import { HUB_RELEASE_DOWNLOAD_BASE } from "../lib/hub-stats.js";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function sendJson(res, status, body, headers = {}) {
  const bytes = Buffer.from(JSON.stringify(body), "utf8");
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(bytes.length),
    ...headers
  });
  res.end(bytes);
}

function sendBytes(res, status, bytes, headers = {}) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": String(bytes.length), ...headers });
  res.end(bytes);
}

async function startRegistry() {
  const state = {
    index: buildHubIndex([], "2026-12-20T15:00:00.000Z"),
    rawIndexStatus: 200,
    mirrorIndexStatus: 200,
    rawBundleStatus: 200,
    mirrorBundleStatus: 200,
    bundles: new Map(),
    bundleOverrides: new Map(),
    rawIndexBody: null,
    mirrorIndexBody: null,
    rawHits: 0,
    mirrorHits: 0,
    bundleHits: { raw: 0, mirror: 0 },
    stats: null,
    rawStatsStatus: 200,
    mirrorStatsStatus: 200,
    rawStatsBody: null,
    mirrorStatsBody: null,
    statsHits: { raw: 0, mirror: 0 },
    releaseAssets: new Map(),
    releaseStatus: 200,
    releaseHits: 0,
    api: null,
    apiRequests: []
  };
  const server = createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://127.0.0.1");
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks);
      let body = null;
      if (raw.length > 0) {
        try { body = JSON.parse(raw.toString("utf8")); } catch { body = raw; }
      }
      if (u.pathname.startsWith("/api/")) {
        state.apiRequests.push({ method: req.method, path: u.pathname, search: u.search, body });
        if (state.api) {
          const reply = await state.api({ method: req.method, url: u, body, state });
          return sendJson(res, reply.status ?? 200, reply.body ?? null, reply.headers ?? {});
        }
        return sendJson(res, 404, { message: "Not Found" });
      }
      const rawIndex = u.pathname === "/raw/owner/repo/main/index.json";
      const mirrorIndex = u.pathname === "/mirror/owner/repo@main/index.json";
      if (rawIndex || mirrorIndex) {
        if (rawIndex) state.rawHits += 1; else state.mirrorHits += 1;
        const status = rawIndex ? state.rawIndexStatus : state.mirrorIndexStatus;
        if (status !== 200) return sendJson(res, status, { message: `index status ${status}` });
        const bytes = (rawIndex ? state.rawIndexBody : state.mirrorIndexBody)
          ?? Buffer.from(`${stableStringify(state.index, 2)}\n`, "utf8");
        const etag = `"${sha256(bytes)}"`;
        if (rawIndex && req.headers["if-none-match"] === etag) {
          res.writeHead(304, { etag });
          return res.end();
        }
        return sendBytes(res, 200, bytes, { etag });
      }
      const rawStats = u.pathname === "/raw/owner/repo/main/stats.json";
      const mirrorStats = u.pathname === "/mirror/owner/repo@main/stats.json";
      if (rawStats || mirrorStats) {
        if (rawStats) state.statsHits.raw += 1; else state.statsHits.mirror += 1;
        const status = rawStats ? state.rawStatsStatus : state.mirrorStatsStatus;
        if (status !== 200) return sendJson(res, status, { message: `stats status ${status}` });
        const override = rawStats ? state.rawStatsBody : state.mirrorStatsBody;
        if (override !== null) return sendBytes(res, 200, Buffer.from(String(override), "utf8"));
        if (!state.stats) return sendJson(res, 404, { message: "Not Found" });
        return sendJson(res, 200, state.stats);
      }
      if (u.pathname.startsWith("/release-assets/")) {
        state.releaseHits += 1;
        if (state.releaseStatus !== 200) return sendJson(res, state.releaseStatus, { message: `release status ${state.releaseStatus}` });
        const bytes = state.releaseAssets.get(u.pathname.slice("/release-assets/".length));
        if (!bytes) return sendJson(res, 404, { message: "Not Found" });
        return sendBytes(res, 200, bytes);
      }
      const rawPrefix = "/raw/owner/repo/main/workflows/";
      const mirrorPrefix = "/mirror/owner/repo@main/workflows/";
      if (u.pathname.startsWith(rawPrefix) || u.pathname.startsWith(mirrorPrefix)) {
        const isRaw = u.pathname.startsWith(rawPrefix);
        if (isRaw) state.bundleHits.raw += 1; else state.bundleHits.mirror += 1;
        const status = isRaw ? state.rawBundleStatus : state.mirrorBundleStatus;
        if (status !== 200) return sendJson(res, status, { message: `bundle status ${status}` });
        const bytes = state.bundleOverrides.get(u.pathname) ?? state.bundles.get(u.pathname);
        if (!bytes) return sendJson(res, 404, { message: "Not Found" });
        return sendBytes(res, 200, bytes);
      }
      return sendJson(res, 404, { message: "Not Found" });
    } catch (error) {
      sendJson(res, 500, { message: String(error?.stack ?? error) });
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    state,
    base,
    rawBase: `${base}/raw/owner/repo/main`,
    mirrorBase: `${base}/mirror/owner/repo@main`,
    githubApiBase: `${base}/api`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

function publish(state, pkg) {
  const bytes = Buffer.from(packageText(pkg), "utf8");
  const release = {
    version: pkg.version,
    path: `workflows/${pkg.id}/${pkg.version}.json`,
    checksum: sha256(bytes),
    size: bytes.length,
    publishedAt: pkg.publishedAt,
    minPluginVersion: pkg.minPluginVersion
  };
  state.bundles.set(`/raw/owner/repo/main/${release.path}`, bytes);
  state.bundles.set(`/mirror/owner/repo@main/${release.path}`, bytes);
  state.releaseAssets.set(`${pkg.id}_${pkg.version}.json`, bytes);
  const existing = state.index.workflows.find((entry) => entry.id === pkg.id);
  const entry = existing
    ? {
        ...existing,
        name: pkg.name,
        description: pkg.description,
        author: pkg.author,
        license: pkg.license,
        category: pkg.category,
        tags: pkg.tags,
        latest: compareSemver(pkg.version, existing.latest) > 0 ? pkg.version : existing.latest,
        versions: [...existing.versions.filter((item) => item.version !== pkg.version), release]
          .sort((left, right) => compareSemver(left.version, right.version))
      }
    : makeCatalogEntry(pkg, { path: release.path, checksum: release.checksum, size: release.size });
  state.index = buildHubIndex(
    [...state.index.workflows.filter((item) => item.id !== pkg.id), entry].sort((left, right) => left.id.localeCompare(right.id)),
    new Date().toISOString()
  );
  return { entry, release, bytes };
}

function createHost(root) {
  return {
    root,
    store: new DflowStore(root),
    uiState: new UiStateStore(root),
    assistControllers: new Map(),
    assistRuns: new Map(),
    assistResults: new Map(),
    agentFinalizeRequests: new Map(),
    agentKnownActiveFlows: new Map(),
    assistResultTtlMs: null,
    assistantTimeoutMs: 10_000,
    loadUploadFlow: async (sessionId, saved) => loadFlowDocuments(saved, {
      policy: "prefer-disk",
      requireDocuments: true
    })
  };
}

function registeredTools(host) {
  const tools = new Map();
  registerTools({ tools: { register: (tool) => tools.set(tool.name, tool) } }, host);
  return tools;
}

async function setup(registry, overrides = {}) {
  const root = await mkdtemp(join(tmpdir(), "dflow-hub-service-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const service = new WorkflowHubService(host, {
    pluginVersion: "0.10.0",
    repository: "owner/repo",
    rawBase: registry.rawBase,
    mirrorBase: registry.mirrorBase,
    githubApiBase: registry.githubApiBase,
    fetchImpl: globalThis.fetch,
    timeoutMs: 3000,
    githubTimeoutMs: 3000,
    freshMs: 60_000,
    forkPollMs: 1,
    forkPolls: 3,
    tokenProvider: async () => "test-token",
    installPackage: (args) => installHubPackage(host, args),
    ...overrides
  });
  host.workflowHub = service;
  return { root, host, tools, service };
}

async function createFlow(tools, host, sessionId = "session-a", name = "Research Brief", description = "Turn sources into a concise evidence-backed brief.") {
  const created = await tools.get("flow_create").execute({
    name,
    description,
    language: "en",
    steps: ["Collect evidence", "Write the brief"]
  }, { agent: { id: sessionId } });
  assert.equal(created.ok, true);
  const saved = await host.store.listFlow(sessionId, created.id);
  assert.ok(saved);
  return saved;
}

function metadata(overrides = {}) {
  return {
    workflowId: "research-brief",
    name: "Research Brief",
    version: "1.0.0",
    description: "Turn sources into a concise evidence-backed brief.",
    readme: "## Research Brief\n\nUse this workflow when you need a short, source-backed brief from a defined research question.",
    category: "research",
    tags: ["research", "writing"],
    license: "MIT",
    ...overrides
  };
}

function packageFor(flow, overrides = {}, pluginVersion = "0.10.0") {
  return buildWorkflowPackage({
    flow,
    metadata: metadata(overrides),
    author: { github: "alice" },
    publishedAt: new Date(Date.now() - 1000).toISOString(),
    minPluginVersion: pluginVersion
  });
}

test("catalog falls back to mirror, revalidates by ETag, and survives an offline cache hit", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const flow = await createFlow(a.tools, a.host);
    publish(registry.state, packageFor(flow));
    registry.state.rawIndexStatus = 503;
    const first = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(first.catalog.workflows.length, 1);
    assert.match(first.source, /\/mirror\/owner\/repo@main\/$/);
    assert.equal(first.cached, false);
    assert.equal(first.stale, false);
    assert.ok(first.warnings.some((warning) => /503|HTTP/.test(warning)));
    assert.equal(registry.state.mirrorHits, 1);

    registry.state.rawIndexStatus = 200;
    registry.state.mirrorIndexStatus = 503;
    const revalidated = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(revalidated.catalog.workflows.length, 1);
    assert.equal(revalidated.cached, false);
    assert.ok(revalidated.source.startsWith(registry.rawBase));
    const before = registry.state.rawHits;
    const notModified = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(registry.state.rawHits, before + 1);
    assert.equal(notModified.cached, true);
    assert.equal(notModified.stale, false);
    assert.equal(notModified.catalog.workflows.length, 1);

    registry.state.rawIndexStatus = 503;
    registry.state.mirrorIndexStatus = 503;
    const offline = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(offline.cached, true);
    assert.equal(offline.stale, true);
    assert.equal(offline.catalog.workflows.length, 1);
    assert.equal(offline.warnings.length, 2);
  } finally {
    await registry.close();
  }
});

test("preview verifies bundle integrity and installs atomically into a Session-owned workflow", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const local = await createFlow(a.tools, a.host);
    const pkg = packageFor(local);
    const release = publish(registry.state, pkg);
    const preview = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(preview.workflowId, "research-brief");
    assert.equal(preview.package.version, "1.0.0");
    assert.equal(preview.targetFlowId, "hub--research-brief");
    assert.equal(preview.compatible, true);
    assert.equal(preview.conflict, null);
    assert.equal(preview.canOverwrite, false);
    assert.equal(preview.alreadyLatest, false);
    assert.equal(preview.updateAvailable, false);
    assert.equal(preview.bundle.checksum, release.release.checksum);

    const installed = await a.service.install({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(installed.ok, true);
    assert.equal(installed.updated, false);
    assert.equal(installed.previousVersion, null);
    assert.equal(installed.flow.id, "hub--research-brief");
    assert.equal(installed.flow.sessionId, "session-a");
    assert.match(installed.flow.name, /^DSF-/);
    assert.equal(installed.installed.version, "1.0.0");
    assert.equal(installed.installed.checksum, release.release.checksum);
    assert.equal(installed.installed.sessionId, "session-a");
    assert.ok(installed.flow.workflowContent.includes("Research Brief"));
    const session = await a.host.store.session("session-a");
    assert.equal(session.activeFlowId, "hub--research-brief");
    assert.equal(session.flows.find((flow) => flow.id === "hub--research-brief")?.docRoot.startsWith(a.root), true);
    assert.notEqual(session.flows.find((flow) => flow.id === "hub--research-brief")?.docRoot, local.docRoot);

    // A second install is blocked until the caller explicitly confirms overwrite
    // with the exact observed host revision.
    await assert.rejects(
      a.service.install({ sessionId: "session-a", workflowId: "research-brief" }),
      (error) => error.code === "HUB_FLOW_EXISTS"
    );
    const afterFirst = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(afterFirst.conflict, "installed");
    assert.equal(afterFirst.canOverwrite, true);
    assert.equal(afterFirst.alreadyLatest, true);
    assert.equal(afterFirst.installed.modified, false);

    const v2 = packageFor(local, { version: "1.1.0", readme: "## Research Brief v2\n\nAn improved, source-backed research brief workflow with an extra evidence check." });
    publish(registry.state, v2);
    await a.service.catalog({ sessionId: "session-a", force: true });
    const updatePreview = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(updatePreview.updateAvailable, true);
    assert.equal(updatePreview.installed.version, "1.0.0");
    assert.equal(updatePreview.package.version, "1.1.0");
    assert.equal(updatePreview.conflict, "installed");
    await assert.rejects(
      a.service.install({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0", overwrite: true }),
      (error) => error.code === "HUB_FLOW_CHANGED"
    );
    await assert.rejects(
      a.service.install({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0", overwrite: true, expectedRevision: updatePreview.installed.revision + 99, overwriteToken: updatePreview.overwriteToken }),
      (error) => error.code === "HUB_FLOW_CHANGED"
    );
    const updated = await a.service.install({
      sessionId: "session-a",
      workflowId: "research-brief",
      version: "1.1.0",
      overwrite: true,
      expectedRevision: updatePreview.installed.revision,
      overwriteToken: updatePreview.overwriteToken
    });
    assert.equal(updated.updated, true);
    assert.equal(updated.previousVersion, "1.0.0");
    assert.equal(updated.installed.version, "1.1.0");
    assert.equal(updated.flow.id, "hub--research-brief");
    assert.equal(updated.installed.revision, updatePreview.installed.revision + 1);
    const catalog = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(catalog.installed.length, 1);
    assert.equal(catalog.installed[0].version, "1.1.0");
    assert.equal(catalog.installed[0].modified, false);

    // Editing WORKFLOW.md directly in the workspace does not bump the stored
    // flow revision, but it is still a local modification that must be
    // surfaced in the overwrite confirmation.
    const installedForDocumentEdit = (await a.host.store.session("session-a")).flows.find((flow) => flow.id === "hub--research-brief");
    const installedEntryPath = join(installedForDocumentEdit.docRoot, installedForDocumentEdit.workflowDoc ?? "WORKFLOW.md");
    const originalEntryDocument = await readFile(installedEntryPath, "utf8");
    const cleanAfterUpdate = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(cleanAfterUpdate.conflict, "installed");
    assert.equal(typeof cleanAfterUpdate.overwriteToken, "string");
    await writeFile(installedEntryPath, `${originalEntryDocument.trimEnd()}\n\nA local note that was not saved through Studio.\n`, "utf8");
    const documentEdited = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(documentEdited.conflict, "modified");
    assert.equal(documentEdited.installed.modified, true);
    assert.equal(documentEdited.installed.revision, updated.installed.revision);
    assert.notEqual(documentEdited.overwriteToken, cleanAfterUpdate.overwriteToken);
    // A confirmation captured before the direct Markdown edit must not be
    // reusable: the revision is unchanged, but the document bytes are not.
    await assert.rejects(
      a.service.install({
        sessionId: "session-a",
        workflowId: "research-brief",
        version: "1.1.0",
        overwrite: true,
        expectedRevision: updated.installed.revision,
        overwriteToken: cleanAfterUpdate.overwriteToken
      }),
      (error) => error.code === "HUB_FLOW_CHANGED"
    );
    assert.ok((await readFile(installedEntryPath, "utf8")).includes("A local note that was not saved through Studio."));
    await writeFile(installedEntryPath, originalEntryDocument, "utf8");
    const documentRestored = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(documentRestored.conflict, "installed");
    assert.equal(documentRestored.installed.modified, false);
    assert.equal(documentRestored.overwriteToken, cleanAfterUpdate.overwriteToken);
    assert.equal("documentSnapshot" in documentRestored, false);

    // An edit that lands after the token check but before FileBatch reads the
    // documents must not silently become the overwrite baseline.
    const originalInstallPackage = a.service.installPackage.bind(a.service);
    const racedEntryDocument = `${originalEntryDocument.trimEnd()}\n\nA concurrent edit during install.\n`;
    a.service.installPackage = async (args) => {
      await writeFile(installedEntryPath, racedEntryDocument, "utf8");
      return originalInstallPackage(args);
    };
    await assert.rejects(
      a.service.install({
        sessionId: "session-a",
        workflowId: "research-brief",
        version: "1.1.0",
        overwrite: true,
        expectedRevision: documentRestored.installed.revision,
        overwriteToken: documentRestored.overwriteToken
      }),
      (error) => error.code === "HUB_FLOW_CHANGED"
    );
    a.service.installPackage = originalInstallPackage;
    assert.equal(await readFile(installedEntryPath, "utf8"), racedEntryDocument);
    await writeFile(installedEntryPath, originalEntryDocument, "utf8");

    // An edit after FileBatch has staged the documents is still detected at
    // commit and mapped to the same retryable conflict instead of a raw path error.
    const pendingLocalNote = `${originalEntryDocument.trimEnd()}\n\nA local edit awaiting explicit overwrite.\n`;
    await writeFile(installedEntryPath, pendingLocalNote, "utf8");
    const previewBeforeCommitRace = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    const originalStageHistory = a.host.store.stageHistory.bind(a.host.store);
    const racedAtCommitDocument = `${originalEntryDocument.trimEnd()}\n\nA concurrent edit before commit.\n`;
    let injectedCommitRace = false;
    a.host.store.stageHistory = async (...args) => {
      if (!injectedCommitRace) {
        injectedCommitRace = true;
        await writeFile(installedEntryPath, racedAtCommitDocument, "utf8");
      }
      return originalStageHistory(...args);
    };
    await assert.rejects(
      a.service.install({
        sessionId: "session-a",
        workflowId: "research-brief",
        version: "1.1.0",
        overwrite: true,
        expectedRevision: previewBeforeCommitRace.installed.revision,
        overwriteToken: previewBeforeCommitRace.overwriteToken
      }),
      (error) => error.code === "HUB_FLOW_CHANGED" && !/Document changed while saving/i.test(error.message)
    );
    a.host.store.stageHistory = originalStageHistory;
    assert.equal(injectedCommitRace, true);
    assert.equal(await readFile(installedEntryPath, "utf8"), racedAtCommitDocument);
    await writeFile(installedEntryPath, originalEntryDocument, "utf8");

    // The provenance marker travels with a copy to another Session. Even
    // without a local ledger record the Hub recognizes the workflow and asks
    // for an explicit overwrite instead of calling it a foreign collision.
    const installedFlow = (await a.host.store.session("session-a")).flows.find((flow) => flow.id === "hub--research-brief");
    await a.host.store.updateSession("session-b", (state) => ({
      ...state,
      activeFlowId: installedFlow.id,
      flows: [{ ...installedFlow, sessionId: "session-b", docRoot: `${installedFlow.docRoot}-copy` }]
    }));
    const copied = await a.service.previewInstall({ sessionId: "session-b", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(copied.conflict, "modified");
    assert.equal(copied.installed.recovered, true);
    assert.equal(copied.installed.version, "1.1.0");
    assert.equal(copied.canOverwrite, true);

    // Editing the installed flow is visible as "modified", but preview/install
    // still require a confirmed overwrite rather than silently clobbering it.
    const current = (await a.host.store.session("session-a")).flows.find((flow) => flow.id === "hub--research-brief");
    await a.host.store.updateSession("session-a", (state) => ({
      ...state,
      flows: state.flows.map((flow) => (flow.id === current.id ? { ...flow, name: "My local edit", revision: flow.revision + 1 } : flow))
    }));
    const modified = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(modified.conflict, "modified");
    assert.equal(modified.installed.modified, true);
    assert.equal(modified.alreadyLatest, true);
    assert.equal(modified.isDowngrade, false);

    // Losing the installation ledger does not strand the installed flow:
    // its marker supports an explicit recovery install and restores the ledger.
    await rm(join(a.root, "hub", "installed.json"));
    const recovered = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(recovered.conflict, "modified");
    assert.equal(recovered.installed.recovered, true);
    const recoveredInstall = await a.service.install({
      sessionId: "session-a",
      workflowId: "research-brief",
      version: "1.1.0",
      overwrite: true,
      expectedRevision: recovered.installed.revision,
      overwriteToken: recovered.overwriteToken
    });
    assert.equal(recoveredInstall.ok, true);
    assert.equal(recoveredInstall.updated, true);
    const afterRecovery = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief", version: "1.1.0" });
    assert.equal(afterRecovery.conflict, "installed");
    assert.equal(afterRecovery.installed.modified, false);
    assert.equal(afterRecovery.installed.recovered, undefined);

    // A document named "..notes/STEP.md" is inside the workspace; the snapshot
    // guard must not confuse its leading ".." with a parent-directory escape.
    await mkdir(join(a.root, "..notes"), { recursive: true });
    await writeFile(join(a.root, "..notes", "STEP.md"), "hello\n", "utf8");
    const snapshot = await a.service._readDocumentSnapshot({
      docRoot: a.root,
      workflowDoc: "WORKFLOW.md",
      docs: { "step-1": "..notes/STEP.md" }
    });
    assert.equal(snapshot.steps["step-1"], sha256("hello"));
  } finally {
    await registry.close();
  }
});

test("catalog and install reject tampered bundles, incompatible versions and unrelated local id collisions", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const local = await createFlow(a.tools, a.host);
    const pkg = packageFor(local);
    publish(registry.state, pkg);
    const path = `/raw/owner/repo/main/workflows/${pkg.id}/${pkg.version}.json`;
    const original = registry.state.bundles.get(path);
    const tampered = Buffer.from(original);
    tampered[tampered.length - 2] = tampered[tampered.length - 2] === 32 ? 33 : 32;
    registry.state.bundleOverrides.set(path, tampered);
    registry.state.bundleOverrides.set(`/mirror/owner/repo@main/workflows/${pkg.id}/${pkg.version}.json`, tampered);
    await assert.rejects(
      a.service.previewInstall({ sessionId: "session-a", workflowId: pkg.id }),
      (error) => error.code === "HUB_DOWNLOAD_FAILED" && /checksum|size|metadata/i.test(error.message)
    );
    assert.equal((await a.host.store.session("session-a")).flows.some((flow) => flow.id === "hub--research-brief"), false);
    registry.state.bundleOverrides.clear();

    // A mirror-only package download still works and is verified against the
    // same index checksum.
    registry.state.rawBundleStatus = 503;
    const mirrorPreview = await a.service.previewInstall({ sessionId: "session-a", workflowId: pkg.id });
    assert.equal(mirrorPreview.bundle.stale, false);
    assert.equal(mirrorPreview.package.id, pkg.id);
    registry.state.rawBundleStatus = 200;

    const future = packageFor(local, { version: "2.0.0", readme: "## Research Brief future\n\nA version of the workflow that requires a newer DeepSeek Flow runtime than the installed plugin." }, "9.0.0");
    publish(registry.state, future);
    await a.service.catalog({ sessionId: "session-a", force: true });
    const incompatible = await a.service.previewInstall({ sessionId: "session-a", workflowId: pkg.id });
    assert.equal(incompatible.compatible, false);
    await assert.rejects(
      a.service.install({ sessionId: "session-a", workflowId: pkg.id }),
      (error) => error.code === "HUB_INCOMPATIBLE"
    );

    // A local, non-hub workflow that happens to use the reserved namespace must
    // not be overwritten by a marketplace install.
    await a.tools.get("flow_put").execute({
      flow: { ...local, id: "hub--other-flow", name: "Private local copy" }
    }, { agent: { id: "session-a" } });
    const other = packageFor(local, { workflowId: "other-flow", name: "Other Flow", description: "A different workflow whose package id collides with a private local id." });
    publish(registry.state, other);
    await a.service.catalog({ sessionId: "session-a", force: true });
    const foreign = await a.service.previewInstall({ sessionId: "session-a", workflowId: "other-flow" });
    assert.equal(foreign.conflict, "foreign");
    assert.equal(foreign.canOverwrite, false);
    await assert.rejects(
      a.service.install({ sessionId: "session-a", workflowId: "other-flow", overwrite: true, expectedRevision: foreign.installed?.revision }),
      (error) => error.code === "HUB_FLOW_ID_CONFLICT"
    );

    await assert.rejects(
      a.service.previewInstall({ sessionId: "session-a", workflowId: "missing-flow" }),
      (error) => error.code === "HUB_WORKFLOW_NOT_FOUND"
    );
    await assert.rejects(
      a.service.previewInstall({ sessionId: "session-a", workflowId: pkg.id, version: "0.0.1" }),
      (error) => error.code === "HUB_VERSION_NOT_FOUND"
    );
    registry.state.rawIndexBody = Buffer.from("{not valid json");
    registry.state.mirrorIndexBody = Buffer.from("{not valid json");
    const cachedAfterCorruption = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(cachedAfterCorruption.cached, true);
    assert.equal(cachedAfterCorruption.stale, true);
    assert.equal(cachedAfterCorruption.catalog.workflows.length, 2);
    const fresh = await setup(registry);
    await assert.rejects(
      fresh.service.catalog({ force: true }),
      (error) => error.code === "HUB_UNAVAILABLE"
    );
  } finally {
    await registry.close();
  }
});

test("explicit upload opens a review PR, merges through the mock maintainer, then appears in catalog and installs", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const local = await createFlow(a.tools, a.host);
    const github = {
      login: "alice",
      forkExists: false,
      forkRef: "fork-before-sync",
      baseIndexText: `${stableStringify(registry.state.index, 2)}\n`,
      baseIndexSha: "index-sha-0",
      files: new Map(),
      prs: new Map(),
      nextPr: 41
    };
    registry.state.api = async ({ method, url, body, state }) => {
      const p = url.pathname;
      const ref = url.searchParams.get("ref") ?? "main";
      if (method === "GET" && p === "/api/user") return { body: { login: github.login } };
      if (method === "GET" && p === "/api/repos/owner/repo") return { body: { default_branch: "main" } };
      if (method === "GET" && p === "/api/repos/alice/repo") return github.forkExists ? { body: { default_branch: "main" } } : { status: 404, body: { message: "Not Found" } };
      if (method === "POST" && p === "/api/repos/owner/repo/forks") { github.forkExists = true; return { status: 202, body: { full_name: "alice/repo" } }; }
      if (method === "POST" && p === "/api/repos/alice/repo/merge-upstream") { github.forkRef = "upstream-1"; return { body: { merged: true } }; }
      if (method === "GET" && p === "/api/repos/owner/repo/git/ref/heads/main") return { body: { object: { sha: "upstream-1" } } };
      if (method === "GET" && p === "/api/repos/alice/repo/git/ref/heads/main") return { body: { object: { sha: github.forkRef } } };
      if (method === "POST" && p === "/api/repos/alice/repo/git/refs") {
        github.branches ??= new Set();
        github.branches.add(body.ref.replace("refs/heads/", ""));
        return { status: 201, body: { ref: body.ref } };
      }
      if (method === "GET" && /^\/api\/repos\/owner\/repo\/contents\//.test(p)) {
        const path = decodeURIComponent(p.slice("/api/repos/owner/repo/contents/".length));
        if (path === "index.json" && ref === "main") {
          const bytes = Buffer.from(github.baseIndexText, "utf8");
          return { body: { content: bytes.toString("base64").replace(/(.{60})/g, "$1\n"), sha: github.baseIndexSha } };
        }
        return { status: 404, body: { message: "Not Found" } };
      }
      if (method === "GET" && /^\/api\/repos\/alice\/repo\/contents\//.test(p)) {
        const path = decodeURIComponent(p.slice("/api/repos/alice/repo/contents/".length));
        const file = github.files.get(`${ref}|${path}`);
        if (file) return { body: { content: Buffer.from(file.text, "utf8").toString("base64"), sha: file.sha } };
        if (path === "index.json" && ref !== "main") return { body: { content: Buffer.from(github.baseIndexText, "utf8").toString("base64"), sha: github.baseIndexSha } };
        if (path === "index.json" && ref === "main") return { body: { content: Buffer.from(github.baseIndexText, "utf8").toString("base64"), sha: github.baseIndexSha } };
        return { status: 404, body: { message: "Not Found" } };
      }
      if (method === "PUT" && /^\/api\/repos\/alice\/repo\/contents\//.test(p)) {
        const path = decodeURIComponent(p.slice("/api/repos/alice/repo/contents/".length));
        const key = `${body.branch}|${path}`;
        const existing = github.files.get(key);
        if (path === "index.json" && body.sha !== (existing?.sha ?? github.baseIndexSha)) return { status: 409, body: { message: "sha does not match" } };
        if (existing) return { status: 422, body: { message: "file already exists" } };
        const text = Buffer.from(body.content.replace(/\s+/g, ""), "base64").toString("utf8");
        const file = { text, sha: `sha-${sha256(text)}` };
        github.files.set(key, file);
        return { status: 201, body: { content: { sha: file.sha }, commit: { sha: "commit" } } };
      }
      if (method === "POST" && p === "/api/repos/owner/repo/pulls") {
        const number = ++github.nextPr;
        const pr = { number, html_url: `https://github.com/owner/repo/pull/${number}`, title: body.title, state: "open", merged: false, head: body.head, base: body.base, body: body.body };
        github.prs.set(number, pr);
        // Keep the final head snapshot for the simulated maintainer merge.
        const headBranch = body.head.includes(":") ? body.head.split(":")[1] : body.head;
        pr.snapshot = {};
        for (const [key, file] of github.files) if (key.startsWith(`${headBranch}|`)) pr.snapshot[key.slice(headBranch.length + 1)] = file;
        return { status: 201, body: { number, html_url: pr.html_url, title: pr.title, state: "open" } };
      }
      if (method === "GET" && /^\/api\/repos\/owner\/repo\/pulls\/\d+$/.test(p)) {
        const number = Number(p.split("/").pop());
        return { body: github.prs.get(number) ?? { message: "Not Found" } };
      }
      return { status: 404, body: { message: `Unhandled mock GitHub endpoint ${method} ${p}` } };
    };
    const opened = await a.service.upload({
      sessionId: "session-a",
      flowId: local.id,
      metadata: { ...metadata(), authorName: "Alice Example" },
      consent: true
    });
    assert.equal(opened.ok, true);
    assert.equal(opened.submission.status, "pending");
    assert.equal(opened.submission.prNumber, 42);
    assert.equal(opened.submission.authorLogin, "alice");
    assert.equal(opened.submission.workflowId, "research-brief");
    assert.equal(opened.release.version, "1.0.0");
    const firstRefCreate = registry.state.apiRequests.find((request) => request.method === "POST" && request.path === "/api/repos/alice/repo/git/refs");
    assert.ok(firstRefCreate);
    assert.equal(firstRefCreate.body.sha, "upstream-1");
    const packagePut = [...github.files.keys()].find((key) => key.includes("|workflows/research-brief/1.0.0.json"));
    assert.ok(packagePut, "the portable package was committed to the submission branch");
    assert.equal(github.baseIndexText, `${stableStringify(registry.state.index, 2)}\n`, "submission did not write the protected base branch");
    const pr = github.prs.get(42);
    assert.match(pr.body, /deepseek-flow-workflow\/1/);
    assert.match(pr.body, /not listed publicly until a maintainer approves and merges it/);
    assert.ok(pr.snapshot["workflows/research-brief/1.0.0.json"]);
    const submittedPackage = JSON.parse(pr.snapshot["workflows/research-brief/1.0.0.json"].text);
    assert.equal(submittedPackage.flow.docRoot, undefined);
    assert.equal(submittedPackage.flow.sessionId, undefined);
    assert.equal(submittedPackage.author.github, "alice");
    assert.equal(submittedPackage.author.name, "Alice Example");

    // A local ledger write failure after the PR was opened must be reported as
    // a warning with recorded:false, not thrown as an upload failure (which
    // would invite a retry and a duplicate PR).
    const originalWriteSubmissions = a.service._writeSubmissions.bind(a.service);
    a.service._writeSubmissions = async () => { throw new Error("simulated disk full"); };
    const second = await createFlow(a.tools, a.host, "session-a", "Second Brief", "Turn sources into a second concise evidence-backed brief.");
    const unrecorded = await a.service.upload({
      sessionId: "session-a",
      flowId: second.id,
      metadata: metadata({
        workflowId: "second-brief",
        name: "Second Brief",
        description: "Turn sources into a second concise evidence-backed brief.",
        readme: "## Second Brief\n\nUse this workflow when you need a second short, source-backed brief from a defined research question."
      }),
      consent: true
    });
    a.service._writeSubmissions = originalWriteSubmissions;
    assert.equal(unrecorded.ok, true);
    assert.equal(unrecorded.recorded, false);
    assert.equal(unrecorded.warnings.length, 1);
    assert.match(unrecorded.warnings[0], /could not be saved locally/i);
    assert.equal(unrecorded.submission.prNumber, 43);
    assert.equal(github.prs.size, 2, "the PR was opened exactly once despite the ledger failure");

    const beforeMergeCatalog = await a.service.catalog({ force: true });
    assert.equal(beforeMergeCatalog.catalog.workflows.length, 0, "unmerged PR is not public catalog content");
    const pending = await a.service.submissions({ sessionId: "session-a", refresh: true });
    assert.equal(pending.submissions[0].status, "pending");
    assert.equal(pending.submissions[0].mergedAt, null);

    // Simulate a maintainer approving and merging PR #42: the base index and
    // package become public exactly as committed in the PR head snapshot.
    const mergedAt = "2026-12-20T15:30:00.000Z";
    const headIndexText = pr.snapshot["index.json"].text;
    github.baseIndexText = headIndexText;
    github.baseIndexSha = `sha-${sha256(headIndexText)}`;
    pr.state = "closed";
    pr.merged = true;
    pr.merged_at = mergedAt;
    pr.merged_at = mergedAt;
    registry.state.index = JSON.parse(headIndexText);
    registry.state.bundles.set("/raw/owner/repo/main/workflows/research-brief/1.0.0.json", Buffer.from(pr.snapshot["workflows/research-brief/1.0.0.json"].text, "utf8"));
    registry.state.bundles.set("/mirror/owner/repo@main/workflows/research-brief/1.0.0.json", Buffer.from(pr.snapshot["workflows/research-brief/1.0.0.json"].text, "utf8"));

    const refreshed = await a.service.submissions({ sessionId: "session-a", refresh: true });
    assert.equal(refreshed.submissions[0].status, "merged");
    assert.equal(refreshed.submissions[0].mergedAt, mergedAt);
    const publicCatalog = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(publicCatalog.catalog.workflows.length, 1);
    assert.equal(publicCatalog.catalog.workflows[0].id, "research-brief");
    assert.equal(publicCatalog.catalog.workflows[0].latest, "1.0.0");
    const installed = await a.service.install({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(installed.ok, true);
    assert.equal(installed.installed.version, "1.0.0");
    assert.equal(installed.flow.id, "hub--research-brief");
    assert.equal(installed.installed.checksum, sha256(pr.snapshot["workflows/research-brief/1.0.0.json"].text));

    // A second explicit submission for the already-published version fails at
    // the preflight, and no second PR is opened.
    const branchesBeforeConflict = new Set(github.branches);
    const filesBeforeConflict = new Set(github.files.keys());
    const packagePutsBeforeConflict = registry.state.apiRequests.filter((request) => request.method === "PUT" && request.path.includes("/contents/workflows/")).length;
    await assert.rejects(
      a.service.upload({ sessionId: "session-a", flowId: local.id, metadata: metadata(), consent: true }),
      (error) => error.code === "HUB_VERSION_EXISTS"
    );
    assert.equal(github.prs.size, 2);
    assert.deepEqual([...github.branches].sort(), [...branchesBeforeConflict].sort(), "a predictable version conflict must not create an orphan branch");
    assert.deepEqual([...github.files.keys()].sort(), [...filesBeforeConflict].sort(), "a predictable version conflict must not commit another package");
    assert.equal(registry.state.apiRequests.filter((request) => request.method === "PUT" && request.path.includes("/contents/workflows/")).length, packagePutsBeforeConflict);
  } finally {
    await registry.close();
  }
});

test("upload stays opt-in and validates local ownership, metadata and credentials before writing", async () => {
  const registry = await startRegistry();
  try {
    let tokenValue = null;
    const a = await setup(registry, { tokenProvider: async () => tokenValue });
    const local = await createFlow(a.tools, a.host);
    const request = { sessionId: "session-a", flowId: local.id, metadata: metadata() };
    await assert.rejects(a.service.upload(request), (error) => error.code === "HUB_CONSENT_REQUIRED");
    await assert.rejects(a.service.upload({ ...request, consent: "yes" }), (error) => error.code === "HUB_CONSENT_REQUIRED");
    await assert.rejects(a.service.upload({ ...request, consent: true, metadata: metadata({ workflowId: "Bad ID" }) }), (error) => error.code === "HUB_UPLOAD_INVALID");
    await assert.rejects(a.service.upload({ ...request, consent: true }), (error) => error.code === "HUB_GITHUB_AUTH");
    assert.equal(registry.state.apiRequests.length, 0, "missing consent/invalid metadata/missing auth never contacted GitHub");

    tokenValue = "test-token";
    await assert.rejects(
      a.service.upload({ ...request, sessionId: "session-b", consent: true }),
      (error) => error.code === "HUB_UPLOAD_LOCAL_ONLY"
    );
    const prepared = await a.service.prepareUpload({ sessionId: "session-a", flowId: local.id });
    assert.equal(prepared.workflowIdSuggestion, "research-brief");
    assert.equal(prepared.nameSuggestion, "Research Brief");
    assert.equal(prepared.nodeCount, local.nodes.length);
    assert.equal(prepared.docCount, Object.keys(local.docs).length);
    assert.equal(registry.state.apiRequests.length, 0);
  } finally {
    await registry.close();
  }
});

test("submission branch uses the newer upstream head when the fork advances during merge-upstream", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    let upstream = "upstream-1";
    let fork = null;
    let mergeCalls = 0;
    let createdRef = null;
    a.service._github = async (method, path, options = {}) => {
      if (method === "GET" && path === "/repos/owner/repo") return { ok: true, status: 200, data: { default_branch: "main" } };
      if (method === "GET" && path === "/repos/owner/repo/git/ref/heads/main") return { ok: true, status: 200, data: { object: { sha: upstream } } };
      if (method === "GET" && path === "/repos/alice/repo") return fork
        ? { ok: true, status: 200, data: { default_branch: "main" } }
        : { ok: false, status: 404, data: {} };
      if (method === "POST" && path === "/repos/owner/repo/forks") {
        fork = "fork-0";
        return { ok: true, status: 202, data: {} };
      }
      if (method === "POST" && path === "/repos/alice/repo/merge-upstream") {
        mergeCalls += 1;
        fork = "upstream-2";
        upstream = "upstream-2";
        return { ok: true, status: 200, data: { merged: true } };
      }
      if (method === "GET" && path === "/repos/alice/repo/git/ref/heads/main") return { ok: true, status: 200, data: { object: { sha: fork } } };
      if (method === "POST" && path === "/repos/alice/repo/git/refs") {
        createdRef = options.body;
        return { ok: true, status: 201, data: {} };
      }
      throw new Error(`Unexpected GitHub mock request: ${method} ${path}`);
    };

    const prepared = await a.service._prepareUploadBranch({
      token: "test-token",
      login: "alice",
      pkg: { id: "research-brief", version: "1.0.0" }
    });
    assert.equal(mergeCalls, 1);
    assert.equal(prepared.upstreamSha, "upstream-2");
    assert.equal(createdRef.sha, "upstream-2");
  } finally {
    await registry.close();
  }
});

test("HTTP errors with large bodies are streamed only up to the diagnostic limit", async () => {
  const registry = await startRegistry();
  const huge = createServer((_req, res) => {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    const chunk = "x".repeat(4096);
    for (let index = 0; index < 64; index += 1) res.write(chunk);
    res.end();
  });
  try {
    await new Promise((resolve) => huge.listen(0, "127.0.0.1", resolve));
    const a = await setup(registry);
    const result = await a.service._http(`http://127.0.0.1:${huge.address().port}/huge`, { maxBytes: 1024 * 1024 });
    assert.equal(result.ok, false);
    assert.equal(result.status, 500);
    assert.equal(result.text.length, 4000);
    assert.equal(result.text, "x".repeat(4000));
  } finally {
    await registry.close();
    await new Promise((resolve) => huge.close(resolve));
  }
});

test("catalog overlays measured download counts from stats.json and keeps a stale copy when stats go offline", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const brief = packageFor(await createFlow(a.tools, a.host));
    publish(registry.state, brief);
    const cleanupFlow = await createFlow(a.tools, a.host, "session-a", "Data Cleanup", "Clean tabular data before analysis.");
    const cleanup = packageFor(cleanupFlow, {
      workflowId: "data-cleanup",
      name: "Data Cleanup",
      version: "1.0.0",
      description: "Clean tabular data before analysis.",
      tags: ["data"],
      category: "data"
    });
    publish(registry.state, cleanup);
    registry.state.stats = {
      schema: 1,
      generatedAt: "2026-12-22T06:00:00.000Z",
      workflows: {
        "research-brief": { downloads: 1250, versions: { "1.0.0": 1250 } },
        "not-in-catalog": { downloads: 9, versions: { "1.0.0": 9 } }
      }
    };

    const first = await a.service.catalog({ sessionId: "session-a", force: true });
    const byId = Object.fromEntries(first.catalog.workflows.map((entry) => [entry.id, entry]));
    assert.equal(byId["research-brief"].downloads, 1250);
    assert.equal(byId["data-cleanup"].downloads, null, "unmeasured workflows stay unknown instead of zero");
    assert.deepEqual(first.stats, {
      available: true,
      generatedAt: "2026-12-22T06:00:00.000Z",
      source: registry.rawBase + "/",
      cached: false,
      stale: false
    });
    assert.deepEqual(first.warnings, []);
    assert.equal(registry.state.statsHits.raw, 1);

    const cached = await a.service.catalog({ sessionId: "session-a" });
    assert.equal(cached.stats.cached, true);
    assert.equal(cached.stats.stale, false);
    assert.equal(cached.catalog.workflows.find((entry) => entry.id === "research-brief").downloads, 1250);
    assert.equal(registry.state.statsHits.raw, 1, "fresh stats cache avoids another request");

    registry.state.stats.workflows["research-brief"] = { downloads: 1300, versions: { "1.0.0": 1300 } };
    const refreshed = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(refreshed.catalog.workflows.find((entry) => entry.id === "research-brief").downloads, 1300);
    assert.equal(refreshed.stats.cached, false);

    registry.state.rawStatsStatus = 503;
    registry.state.mirrorStatsStatus = 503;
    const stale = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(stale.catalog.workflows.find((entry) => entry.id === "research-brief").downloads, 1300);
    assert.equal(stale.stats.available, true);
    assert.equal(stale.stats.cached, true);
    assert.equal(stale.stats.stale, true);
    assert.deepEqual(stale.warnings, [], "stats failures never leak into catalog warnings");
  } finally {
    await registry.close();
  }
});

test("missing or malformed stats never block the catalog, and mirror stats are used as a fallback", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    publish(registry.state, packageFor(await createFlow(a.tools, a.host)));

    const missing = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(missing.catalog.workflows.length, 1);
    assert.equal(missing.catalog.workflows[0].downloads, null);
    assert.equal(missing.stats.available, false);
    assert.equal(missing.stats.generatedAt, null);
    assert.deepEqual(missing.warnings, []);

    // Invalid JSON on raw, wrong schema on mirror: treated as unavailable.
    registry.state.rawStatsBody = "{not json";
    registry.state.mirrorStatsBody = JSON.stringify({ schema: 2, workflows: { "research-brief": { downloads: 5 } } });
    const malformed = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(malformed.stats.available, false);
    assert.equal(malformed.catalog.workflows[0].downloads, null);

    // Raw fails, mirror serves valid stats.
    registry.state.rawStatsBody = null;
    registry.state.mirrorStatsBody = null;
    registry.state.rawStatsStatus = 500;
    registry.state.mirrorStatsStatus = 200;
    registry.state.stats = {
      schema: 1,
      generatedAt: "2026-12-22T06:00:00.000Z",
      workflows: { "research-brief": { downloads: 42, versions: { "1.0.0": 42 } } }
    };
    const fallback = await a.service.catalog({ sessionId: "session-a", force: true });
    assert.equal(fallback.stats.available, true);
    assert.equal(fallback.stats.source, registry.mirrorBase + "/");
    assert.equal(fallback.catalog.workflows[0].downloads, 42);
    assert.equal(registry.state.statsHits.raw, 3);
    assert.equal(registry.state.statsHits.mirror, 3);
  } finally {
    await registry.close();
  }
});

test("official catalog fetches stats.json from the Pages site and never from protected main", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry);
    const brief = packageFor(await createFlow(a.tools, a.host));
    publish(registry.state, brief);
    const indexBytes = Buffer.from(JSON.stringify(registry.state.index), "utf8");
    const stats = {
      schema: 1,
      generatedAt: "2026-12-23T08:00:00.000Z",
      workflows: { "research-brief": { downloads: 7, versions: { "1.0.0": 7 } } }
    };
    const requested = [];
    const fetchImpl = async (url) => {
      requested.push(String(url));
      if (String(url) === HUB_RAW_BASE + "/index.json") {
        return new Response(indexBytes, { status: 200, headers: { "content-type": "application/json" } });
      }
      if (String(url) === HUB_SITE_BASE + "stats.json") {
        return new Response(JSON.stringify(stats), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
    };
    const service = new WorkflowHubService(createHost(a.root), { fetchImpl, freshMs: 0, timeoutMs: 3000 });
    assert.equal(service.officialRegistry, true);
    assert.deepEqual(service._statsBases({ source: HUB_RAW_BASE + "/" }), [
      HUB_SITE_BASE,
      HUB_RAW_BASE + "/",
      HUB_MIRROR_BASE + "/"
    ]);
    const catalog = await service.catalog({ sessionId: "session-a", force: true });
    assert.equal(catalog.stats.available, true);
    assert.equal(catalog.stats.source, HUB_SITE_BASE);
    assert.equal(catalog.stats.cached, false);
    assert.equal(catalog.catalog.workflows.find((entry) => entry.id === "research-brief").downloads, 7);
    assert.deepEqual(requested, [HUB_RAW_BASE + "/index.json", HUB_SITE_BASE + "stats.json"]);
    assert.equal(a.service.officialRegistry, false, "custom registries stay on their own bases");
  } finally {
    await registry.close();
  }
});

test("installs prefer the counted GitHub release asset and fall back to catalog copies when it is missing or tampered", async () => {
  const registry = await startRegistry();
  try {
    const a = await setup(registry, { downloadBase: `${registry.base}/release-assets/`, freshMs: 0 });
    assert.equal(a.service.downloadBase, `${registry.base}/release-assets/`);
    const custom = await setup(registry);
    assert.equal(custom.service.downloadBase, null, "custom registries stay on their own bases by default");
    assert.equal(new WorkflowHubService(createHost(a.root), {}).downloadBase, HUB_RELEASE_DOWNLOAD_BASE, "official catalog defaults to release assets");

    const brief = packageFor(await createFlow(a.tools, a.host));
    const release = publish(registry.state, brief);
    const preview = await a.service.previewInstall({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(preview.bundle.checksum, release.release.checksum);
    assert.equal(preview.bundle.cached, false);
    assert.equal(registry.state.releaseHits, 1);
    assert.equal(registry.state.bundleHits.raw, 0);
    assert.equal(registry.state.bundleHits.mirror, 0);

    const installed = await a.service.install({ sessionId: "session-a", workflowId: "research-brief" });
    assert.equal(installed.ok, true);
    assert.equal(installed.installed.checksum, release.release.checksum);
    assert.equal(registry.state.releaseHits, 1, "install reuses the bundle cached by preview");

    // Missing release asset: the raw catalog copy still installs.
    const cleanupFlow = await createFlow(a.tools, a.host, "session-b", "Data Cleanup", "Clean tabular data before analysis.");
    const cleanup = packageFor(cleanupFlow, {
      workflowId: "data-cleanup",
      name: "Data Cleanup",
      version: "2.0.0",
      description: "Clean tabular data before analysis.",
      tags: ["data"],
      category: "data"
    });
    const cleanupRelease = publish(registry.state, cleanup);
    registry.state.releaseAssets.delete("data-cleanup_2.0.0.json");
    const missing = await a.service.previewInstall({ sessionId: "session-b", workflowId: "data-cleanup" });
    assert.equal(missing.bundle.checksum, cleanupRelease.release.checksum);
    assert.equal(registry.state.releaseHits, 2);
    assert.equal(registry.state.bundleHits.raw, 1);
    assert.ok(missing.bundle.warnings.some((warning) => warning.includes("HTTP 404")));

    // Tampered release asset: checksum verification rejects it and raw is used.
    const thirdFlow = await createFlow(a.tools, a.host, "session-c", "Weekly Review", "Review the week against your goals.");
    const third = packageFor(thirdFlow, {
      workflowId: "weekly-review",
      name: "Weekly Review",
      version: "1.0.0",
      description: "Review the week against your goals.",
      tags: ["planning"],
      category: "productivity"
    });
    const thirdRelease = publish(registry.state, third);
    registry.state.releaseAssets.set("weekly-review_1.0.0.json", Buffer.from("tampered", "utf8"));
    const tampered = await a.service.previewInstall({ sessionId: "session-c", workflowId: "weekly-review" });
    assert.equal(tampered.bundle.checksum, thirdRelease.release.checksum);
    assert.equal(registry.state.releaseHits, 3);
    assert.equal(registry.state.bundleHits.raw, 2);
    assert.ok(tampered.bundle.warnings.some((warning) => warning.includes("size mismatch")));
  } finally {
    await registry.close();
  }
});
