import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { FileBatch, readIfPresent } from "./file-batch.js";
import { join } from "node:path";

export class FlowRevisionConflictError extends Error {
  constructor(flowId, expected, actual) {
    super([
      `Flow "${flowId}" changed after it was loaded.`,
      `Expected revision ${expected ?? "missing"}, current revision is ${actual}.`,
      "Reload with flow_read or refresh Studio, merge the latest changes, then save again.",
      "Use force=true only when intentionally replacing the current version."
    ].join("\n"));
    this.name = "FlowRevisionConflictError";
    this.code = "FLOW_REVISION_CONFLICT";
    this.flowId = flowId;
    this.expectedRevision = expected;
    this.actualRevision = actual;
  }
}

export function flowRevision(flow) {
  const value = Number(flow?.revision);
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

export function nextFlowRevision(incoming, current, options = {}) {
  if (!current) return 1;
  const actual = flowRevision(current);
  const rawExpected = options.expectedRevision ?? incoming?.revision;
  const expected = rawExpected === undefined || rawExpected === null || rawExpected === ""
    ? undefined
    : Number(rawExpected);
  if (options.force !== true && (!Number.isInteger(expected) || expected !== actual)) {
    throw new FlowRevisionConflictError(incoming?.id ?? current.id, expected, actual);
  }
  return actual + 1;
}

const HISTORY_LIMIT = 5;

export class DflowStore {
  constructor(root) {
    this.root = root;
    this.locks = new Map();
  }

  sharedPath() {
    return join(this.root, "shared.json");
  }

  settingsPath() {
    return join(this.root, "settings.json");
  }

  sessionPath(sessionId) {
    return join(this.root, "sessions", `${String(sessionId).replace(/[^a-zA-Z0-9._-]/g, "_")}.json`);
  }

  async readState(path, files) {
    const raw = files ? await files.observe(path) : await readIfPresent(path);
    if (raw === null) return { flows: [] };
    const state = JSON.parse(raw);
    return { ...state, flows: Array.isArray(state?.flows) ? state.flows : [] };
  }

  async writeState(path, state) {
    const files = new FileBatch();
    await files.stage(path, JSON.stringify(state, null, 2));
    await files.commit();
  }

  async withLock(path, task) {
    const previous = this.locks.get(path) ?? Promise.resolve();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.locks.set(path, tail);
    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.locks.get(path) === tail) this.locks.delete(path);
    }
  }

  async shared() {
    return this.readState(this.sharedPath());
  }

  async session(sessionId) {
    if (!sessionId) throw new Error("sessionId is required");
    return this.readState(this.sessionPath(sessionId));
  }

  // Store the first saved workflow outside the five-slot ring. Snapshots
  // never enter the live polling path and share the document write batch.
  versionPath(scope, flow, revision) {
    const key = createHash("sha256").update(JSON.stringify([scope, flow.id, flow.createdAt])).digest("hex");
    const slot = revision === flow.originalRevision ? "original" : `recent-${revision % HISTORY_LIMIT}`;
    return join(this.root, "versions", key, `${slot}.json`);
  }

  async stageHistory(files, scope, previous, saved, inherited) {
    const write = (snapshot) => files.stage(this.versionPath(scope, snapshot, snapshot.revision), JSON.stringify(snapshot));
    if (inherited && !previous && inherited.flow.originalRevision != null) {
      // Fork a bounded history, never borrow a different Session's paths.
      const source = inherited.flow;
      saved.revision = flowRevision(source);
      saved.originalRevision = source.originalRevision;
      if (saved.revision === saved.originalRevision) {
        await write(saved);
      } else {
        const snapshots = await this.snapshots(inherited.scope, source);
        for (const snapshot of snapshots) {
          await write({ ...snapshot, docRoot: saved.docRoot, sessionId: scope, createdAt: saved.createdAt });
        }
      }
    } else if (!previous || previous.originalRevision == null) {
      // On upgrade, the earliest recoverable copy can already be at rN.
      saved.originalRevision = flowRevision(previous ?? saved);
      await write(previous ? {
        ...previous, createdAt: saved.createdAt, revision: saved.originalRevision, originalRevision: saved.originalRevision
      } : saved);
    } else {
      saved.originalRevision = previous.originalRevision;
      if (flowRevision(previous) !== saved.originalRevision) await write(previous);
    }
    return saved;
  }

  async version(scope, flow, revision) {
    const current = flowRevision(flow);
    if (!Number.isInteger(revision) || revision < 0 || revision >= current) return null;
    if (revision !== flow.originalRevision && revision < current - HISTORY_LIMIT) return null;
    const text = await readIfPresent(this.versionPath(scope, flow, revision));
    if (!text) return null;
    const saved = JSON.parse(text);
    return saved.id === flow.id && saved.createdAt === flow.createdAt && flowRevision(saved) === revision ? saved : null;
  }

  async snapshots(scope, flow) {
    const revisions = new Set();
    const current = flowRevision(flow);
    for (let revision = current - 1; revision >= Math.max(flow.originalRevision ?? 0, current - HISTORY_LIMIT); revision--) {
      revisions.add(revision);
    }
    if (flow.originalRevision < current) revisions.add(flow.originalRevision);
    return (await Promise.all([...revisions].map((revision) => this.version(scope, flow, revision)))).filter(Boolean);
  }

  async versions(scope, flow) {
    return (await this.snapshots(scope, flow)).map((saved) => ({
      revision: saved.revision, name: saved.name, updatedAt: saved.updatedAt, nodeCount: saved.nodes.length,
      source: saved.revisionSource, original: saved.revision === flow.originalRevision
    }));
  }

  async updatePath(path, mutator) {
    return this.withLock(path, async () => {
      const files = new FileBatch();
      const state = await this.readState(path, files);
      const next = await mutator(state, files);
      await files.stage(path, JSON.stringify(next, null, 2));
      await files.commit();
      return next;
    });
  }

  async updateShared(mutator) {
    return this.updatePath(this.sharedPath(), mutator);
  }

  async updateSession(sessionId, mutator) {
    if (!sessionId) throw new Error("sessionId is required");
    return this.updatePath(this.sessionPath(sessionId), mutator);
  }

  /** 全局插件设置（目前仅有常驻 skill：resident: boolean | null）。 */
  async readSettings() {
    try {
      const value = JSON.parse(await readFile(this.settingsPath(), "utf8"));
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (error) {
      if (error.code === "ENOENT") return {};
      if (error instanceof SyntaxError) {
        console.warn(`[deepseek-flow] settings.json is not valid JSON; using default settings: ${error.message}`);
        return {};
      }
      throw error;
    }
  }

  async updateSettings(mutator) {
    const path = this.settingsPath();
    return this.withLock(path, async () => {
      const settings = await this.readSettings();
      const next = await mutator(settings);
      await this.writeState(path, next);
      return next;
    });
  }

  async listFlow(sessionId, id) {
    const owned = sessionId ? (await this.session(sessionId)).flows : [];
    return owned.find((flow) => flow.id === id) ?? (await this.shared()).flows.find((flow) => flow.id === id) ?? null;
  }

  /**
   * 跨 Session 的历史工作流清单（共享模板去重）。数据源是磁盘上的
   * sessions/*.json + shared.json 本身，不依赖任何进程内状态，因此重启
   * dsh web（甚至重启电脑）后 Studio 的下拉菜单依然完整，不会为空。
   */
  async allFlows(preferredSessionId) {
    const shared = (await this.shared()).flows;
    const entries = [];
    let sessionFiles = [];
    try {
      sessionFiles = await readdir(join(this.root, "sessions"));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      sessionFiles = [];
    }
    for (const file of sessionFiles) {
      if (!file.endsWith(".json")) continue;
      // 单文件容错：某个 session 文件损坏（进程中断/半写/被误改）只跳过它，
      // 不拖垮整个历史列表——否则一个坏文件会让重启后的下拉菜单变空。
      try {
        const state = await this.readState(join(this.root, "sessions", file));
        for (const flow of state.flows) {
          entries.push({ flow, sessionId: flow.sessionId ?? file.slice(0, -".json".length) });
        }
      } catch (error) {
        console.error(`[deepseek-flow] skip unreadable session file ${file}: ${error?.message ?? error}`);
      }
    }
    const seen = new Set();
    const flows = [];
    const append = (flow, scope) => {
      if (!flow?.id || seen.has(flow.id)) return;
      seen.add(flow.id);
      flows.push(scope === "shared" ? { flow, sessionId: null } : { flow, sessionId: scope });
    };
    // Copies keep the workflow ID. Prefer the local copy when listing or
    // activating in a Session. New Sessions follow the most recent RSI
    // rewrite or rollback, then fall back to the original workspace.
    const rank = (entry) => entry.sessionId === preferredSessionId ? 0 : 1;
    entries.sort((a, b) => rank(a) - rank(b)
      || String(b.flow.publishedAt ?? "").localeCompare(String(a.flow.publishedAt ?? ""))
      || String(a.flow.createdAt ?? "").localeCompare(String(b.flow.createdAt ?? "")));
    for (const entry of entries) append(entry.flow, entry.sessionId);
    for (const flow of shared) append(flow, "shared");
    return flows;
  }
}
