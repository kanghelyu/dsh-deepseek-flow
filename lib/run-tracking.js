import { randomUUID } from "node:crypto";

// DeepSeek Flow 实时执行进度（由当前 Session 的 Agent 通过 flow_progress 工具更新）。
// 状态按 session 独立保存在 ui-state/runs-<session>.json；每个 flow 只保留最近一次运行，
// 运行中的所有步骤均可同时处于 running（支持并行/分支工作流）。
// 这是纯数据模型：不执行任何工作流，只把 Agent 已经做完/正在做的步骤投影到画布。
export const RUN_STALE_MS = 30 * 60_000;
export const RUN_HISTORY_CAP = 40;
export const RUN_STEP_STATUSES = ["running", "done", "failed", "skipped"];
export const RUN_TERMINAL_STATUSES = ["completed", "failed", "cancelled"];
export const RUN_NOTE_MAX_LENGTH = 500;

const STEP_STATUS_SET = new Set(RUN_STEP_STATUSES);
const RUN_STATUS_SET = new Set(["running", ...RUN_TERMINAL_STATUSES]);

function timestamp(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function cleanNote(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, RUN_NOTE_MAX_LENGTH) : null;
}

function normalizeStep(raw, stepId) {
  if (!raw || typeof raw !== "object" || !STEP_STATUS_SET.has(raw.status)) return null;
  const updatedAt = timestamp(raw.updatedAt, 0);
  return {
    stepId: typeof raw.stepId === "string" && raw.stepId ? raw.stepId : stepId,
    label: typeof raw.label === "string" && raw.label ? raw.label : stepId,
    status: raw.status,
    note: cleanNote(raw.note),
    startedAt: timestamp(raw.startedAt, updatedAt),
    updatedAt,
    finishedAt: timestamp(raw.finishedAt, 0) || null
  };
}

function normalizeHistoryEntry(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.status !== "string" || !raw.status) return null;
  const at = timestamp(raw.at, 0);
  if (!at) return null;
  return {
    stepId: typeof raw.stepId === "string" && raw.stepId ? raw.stepId : null,
    label: typeof raw.label === "string" ? raw.label : null,
    status: raw.status,
    note: cleanNote(raw.note),
    at
  };
}

/** 把磁盘上可能损坏/旧格式的数据规整成合法 run 状态。 */
export function normalizeRunState(raw) {
  const state = { version: 1, runs: {} };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return state;
  const runs = raw.runs && typeof raw.runs === "object" && !Array.isArray(raw.runs) ? raw.runs : {};
  for (const [flowId, rawRun] of Object.entries(runs)) {
    if (!flowId || !rawRun || typeof rawRun !== "object" || Array.isArray(rawRun)) continue;
    if (!RUN_STATUS_SET.has(rawRun.status)) continue;
    const steps = {};
    if (rawRun.steps && typeof rawRun.steps === "object" && !Array.isArray(rawRun.steps)) {
      for (const [stepId, rawStep] of Object.entries(rawRun.steps)) {
        const step = normalizeStep(rawStep, stepId);
        if (step) steps[stepId] = step;
      }
    }
    const history = Array.isArray(rawRun.history)
      ? rawRun.history.map(normalizeHistoryEntry).filter(Boolean).slice(-RUN_HISTORY_CAP)
      : [];
    const startedAt = timestamp(rawRun.startedAt, timestamp(rawRun.updatedAt, 0));
    const updatedAt = timestamp(rawRun.updatedAt, startedAt);
    state.runs[flowId] = {
      runId: typeof rawRun.runId === "string" && rawRun.runId ? rawRun.runId : flowId,
      revision: Number.isInteger(rawRun.revision) ? rawRun.revision : null,
      status: rawRun.status,
      currentStepId: typeof rawRun.currentStepId === "string" && rawRun.currentStepId ? rawRun.currentStepId : null,
      currentStepLabel: typeof rawRun.currentStepLabel === "string" && rawRun.currentStepLabel ? rawRun.currentStepLabel : null,
      startedAt,
      updatedAt,
      finishedAt: timestamp(rawRun.finishedAt, 0) || null,
      note: cleanNote(rawRun.note),
      steps,
      history
    };
  }
  return state;
}

export function getRun(state, flowId) {
  if (!state || !flowId) return null;
  return state.runs?.[flowId] ?? null;
}

export function isStaleRun(run, now = Date.now()) {
  if (!run || run.status !== "running") return false;
  return now - (run.updatedAt || run.startedAt || 0) > RUN_STALE_MS;
}

/** 长时间没有进度更新的 running 运行视为中断（例如主 Session 崩溃/被关闭）。 */
export function expireRun(run, now = Date.now()) {
  if (!run) return run;
  const steps = {};
  for (const [stepId, step] of Object.entries(run.steps ?? {})) {
    steps[stepId] = step.status === "running"
      ? { ...step, status: "skipped", updatedAt: now, finishedAt: now }
      : step;
  }
  const note = "Progress updates stopped; the run is no longer considered active.";
  const history = [...(run.history ?? []), { stepId: null, label: null, status: "cancelled", note, at: now }].slice(-RUN_HISTORY_CAP);
  return {
    ...run,
    status: "cancelled",
    currentStepId: null,
    currentStepLabel: null,
    steps,
    history,
    note,
    updatedAt: now,
    finishedAt: now
  };
}

function pushHistory(run, entry) {
  run.history = [...(run.history ?? []), entry].slice(-RUN_HISTORY_CAP);
}

function createRun(revision, now) {
  return {
    runId: randomUUID(),
    revision: revision ?? null,
    status: "running",
    currentStepId: null,
    currentStepLabel: null,
    startedAt: now,
    updatedAt: now,
    finishedAt: null,
    note: null,
    steps: {},
    history: []
  };
}

/**
 * 更新一个步骤的状态。
 * - 已有的 running 运行继续推进；上一轮已结束（或不存在）时自动开启新一轮运行。
 * - 传入 stepIds 时，会把已经不存在于当前拓扑里的旧步骤清掉，避免画布幽灵状态。
 */
export function applyStepUpdate(state, flowId, { stepId, label, status, note, now = Date.now(), stepIds, revision }) {
  const normalized = normalizeRunState(state);
  Object.assign(state, normalized);
  let run = state.runs[flowId];
  if (!run || run.status !== "running" || isStaleRun(run, now)
      || (revision != null && run.revision != null && revision !== run.revision)) {
    run = createRun(revision, now);
  }
  if (Array.isArray(stepIds) && stepIds.length > 0) {
    const valid = new Set(stepIds);
    for (const existingId of Object.keys(run.steps)) {
      if (!valid.has(existingId)) delete run.steps[existingId];
    }
  }
  const previous = run.steps[stepId] ?? null;
  const entry = {
    stepId,
    label: label ?? previous?.label ?? stepId,
    status,
    note: cleanNote(note) ?? (status === "running" && previous?.status !== "running" ? null : previous?.note ?? null),
    startedAt: status === "running" && previous?.status !== "running" ? now : (previous?.startedAt ?? now),
    updatedAt: now,
    finishedAt: status === "running" ? null : now
  };
  run.steps[stepId] = entry;
  // Completing one parallel branch must not steal focus from a running sibling.
  const focus = status === "running" ? entry : Object.values(run.steps)
    .filter((step) => step.status === "running")
    .sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? entry;
  run.currentStepId = focus.stepId;
  run.currentStepLabel = focus.label;
  run.note = null;
  run.updatedAt = now;
  run.finishedAt = null;
  pushHistory(run, { stepId, label: entry.label, status, note: entry.note, at: now });
  state.runs[flowId] = run;
  return run;
}

export function resolveStepLabel(node) {
  return String(node?.data?.label ?? node?.label ?? node?.id ?? "");
}

/**
 * 完成整次运行：未收尾的 running 步骤按结果收敛
 * （completed -> done，failed -> failed，cancelled -> skipped）。
 */
export function finishRun(state, flowId, { status, note, revision, now = Date.now() }) {
  const normalized = normalizeRunState(state);
  Object.assign(state, normalized);
  let run = state.runs[flowId];
  if (run && revision != null && run.revision != null && revision !== run.revision) {
    throw new Error("The workflow changed during this run. Start the new revision before finishing it.");
  }
  if (!run) run = createRun(revision, now);
  if (run.status !== "running") {
    // 重复提交终态：幂等更新说明，不把已结束的运行重新打开。
    run.note = cleanNote(note) ?? run.note;
    run.updatedAt = now;
    state.runs[flowId] = run;
    return run;
  }
  const remainingStatus = status === "completed" ? "done" : status === "failed" ? "failed" : "skipped";
  for (const step of Object.values(run.steps)) {
    if (step.status === "running") {
      step.status = remainingStatus;
      step.updatedAt = now;
      step.finishedAt = now;
    }
  }
  run.status = status;
  run.note = cleanNote(note);
  run.updatedAt = now;
  run.finishedAt = now;
  pushHistory(run, { stepId: null, label: null, status, note: run.note, at: now });
  state.runs[flowId] = run;
  return run;
}

export function resetRun(state, flowId) {
  const normalized = normalizeRunState(state);
  Object.assign(state, normalized);
  const existed = Object.hasOwn(state.runs, flowId);
  delete state.runs[flowId];
  return { cleared: existed };
}

/** 给 Agent 工具返回的紧凑运行摘要（画布/远程拿到的是完整 run）。 */
export function publicRun(run) {
  if (!run) return null;
  return {
    runId: run.runId,
    revision: run.revision,
    status: run.status,
    currentStepId: run.currentStepId,
    currentStepLabel: run.currentStepLabel,
    startedAt: run.startedAt,
    updatedAt: run.updatedAt,
    finishedAt: run.finishedAt,
    note: run.note,
    steps: Object.values(run.steps ?? {}).map((step) => ({
      stepId: step.stepId,
      label: step.label,
      status: step.status,
      note: step.note,
      updatedAt: step.updatedAt
    }))
  };
}
