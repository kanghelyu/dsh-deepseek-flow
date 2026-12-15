const RSI_HISTORY_CAP = 50;
const RSI_NOTE_MAX = 400;
const RSI_BENCHMARK_MAX = 500;
const RSI_TEXT_MAX = 160;

export const RSI_DEFAULTS = Object.freeze({
  benchmark: "Every hard gate in the workflow documents passes with verifiable evidence.",
  metric: "benchmark pass rate",
  loss: "1 - pass rate (lower is better)",
  target: 0,
  window: 2
});

function shortText(value, fallback, maxLength) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function finiteNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function normalizeRsiConfig(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const target = finiteNumber(source.target);
  const windowValue = finiteNumber(source.window);
  const window = Number.isInteger(windowValue) && windowValue >= 1 && windowValue <= 50
    ? windowValue
    : RSI_DEFAULTS.window;
  return {
    benchmark: shortText(source.benchmark, RSI_DEFAULTS.benchmark, RSI_BENCHMARK_MAX),
    metric: shortText(source.metric, RSI_DEFAULTS.metric, RSI_TEXT_MAX),
    loss: shortText(source.loss, RSI_DEFAULTS.loss, RSI_TEXT_MAX),
    target: target !== null && target >= 0 ? target : RSI_DEFAULTS.target,
    window
  };
}

function cleanNote(note) {
  if (typeof note !== "string") return null;
  const trimmed = note.trim();
  return trimmed ? trimmed.slice(0, RSI_NOTE_MAX) : null;
}

function normalizeEvaluation(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const loss = finiteNumber(raw.loss);
  if (loss === null || loss < 0) return null;
  const revisionValue = finiteNumber(raw.revision);
  const revision = revisionValue !== null && revisionValue >= 0 ? Math.floor(revisionValue) : 0;
  const atValue = finiteNumber(raw.at);
  const at = atValue !== null && atValue >= 0 ? Math.floor(atValue) : 0;
  const feedback = cleanNote(raw.feedback);
  const isFeedback = raw.source === "user_feedback" || feedback !== null;
  const normalized = {
    at,
    revision,
    loss,
    passed: isFeedback ? false : raw.passed === true,
    note: cleanNote(raw.note)
  };
  if (isFeedback) {
    normalized.source = "user_feedback";
    if (feedback !== null) normalized.feedback = feedback;
  }
  return normalized;
}

export function normalizeRsiState(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const flowsSource = source.flows && typeof source.flows === "object" && !Array.isArray(source.flows)
    ? source.flows
    : {};
  const flows = {};
  for (const [flowId, flowState] of Object.entries(flowsSource)) {
    if (!flowId || !flowState || typeof flowState !== "object" || Array.isArray(flowState)) continue;
    const evaluations = Array.isArray(flowState.evaluations)
      ? flowState.evaluations.map(normalizeEvaluation).filter(Boolean).slice(-RSI_HISTORY_CAP)
      : [];
    if (evaluations.length) flows[flowId] = { evaluations };
  }
  return { version: 1, flows };
}

export function getRsiEvaluations(state, flowId) {
  const normalized = normalizeRsiState(state);
  return normalized.flows[flowId]?.evaluations ?? [];
}

export function summarizeRsi(state, flowId, config, revision) {
  const normalizedConfig = normalizeRsiConfig(config);
  const evaluations = getRsiEvaluations(state, flowId);
  const latest = evaluations.length ? evaluations[evaluations.length - 1] : null;
  const bestLoss = evaluations.length ? Math.min(...evaluations.map((entry) => entry.loss)) : null;
  let streak = 0;
  for (let index = evaluations.length - 1; index >= 0; index -= 1) {
    const entry = evaluations[index];
    if (!entry.passed || entry.loss > normalizedConfig.target) break;
    if (entry.revision !== revision) break;
    streak += 1;
  }
  return {
    evaluations: evaluations.length,
    latest,
    bestLoss,
    streak,
    stable: streak >= normalizedConfig.window,
    revision,
    ...normalizedConfig,
    recent: evaluations.slice(-5)
  };
}

export function recordRsiEvaluation(state, { flowId, revision, passed, loss, note, feedback, source, now, config }) {
  Object.assign(state, normalizeRsiState(state));
  const normalizedRevisionValue = finiteNumber(revision);
  const normalizedRevision = normalizedRevisionValue !== null && normalizedRevisionValue >= 0
    ? Math.floor(normalizedRevisionValue)
    : 0;
  const cleanFeedback = cleanNote(feedback);
  const isFeedback = source === "user_feedback" || cleanFeedback !== null;
  const normalizedLossInput = finiteNumber(loss);
  const normalizedLoss = normalizedLossInput !== null && normalizedLossInput >= 0
    ? normalizedLossInput
    : (isFeedback ? 1 : normalizedLossInput);
  const entry = {
    at: Number.isFinite(now) ? now : Date.now(),
    revision: normalizedRevision,
    loss: normalizedLoss,
    passed: isFeedback ? false : passed === true,
    note: cleanNote(note) ?? cleanFeedback
  };
  if (isFeedback) {
    entry.source = "user_feedback";
    if (cleanFeedback !== null) entry.feedback = cleanFeedback;
  }
  if (normalizedLoss === null || normalizedLoss < 0) throw new Error("RSI evaluations require a finite nonnegative loss");
  const current = state.flows[flowId]?.evaluations ?? [];
  const evaluations = [...current, entry].slice(-RSI_HISTORY_CAP);
  state.flows[flowId] = { evaluations };
  const normalizedConfig = normalizeRsiConfig(config);
  const summary = summarizeRsi(state, flowId, normalizedConfig, normalizedRevision);
  let decision = "iterate";
  if (!isFeedback && entry.passed && entry.loss <= normalizedConfig.target) {
    decision = summary.streak >= normalizedConfig.window ? "stabilize" : "confirm";
  }
  return { entry, summary, decision, config: normalizedConfig };
}

export function resetRsiState(state, flowId) {
  Object.assign(state, normalizeRsiState(state));
  const cleared = Object.hasOwn(state.flows, flowId);
  if (cleared) delete state.flows[flowId];
  return { cleared };
}

export function rsiDecisionInstruction(decision, config, options = {}) {
  const normalizedConfig = normalizeRsiConfig(config);
  if (decision === "iterate") {
    const feedbackNote = options?.source === "user_feedback"
      ? " The user's feedback is a failed benchmark evaluation: directly address what the user rejected before re-running."
      : "";
    return "Read the editable workflow via flow_read(view=edit). Rewrite the complete workflow now with flow_put (full flow object, expected_revision): tighten the whole routing gate and benchmark gate and update every affected document. Never append lessons or grow the prompt; make it shorter and clearer. flow_put saves and activates the revision automatically. Reload it with flow_use, re-run the benchmark and call flow_rsi again. Never ask the user to save or apply an RSI rewrite." + feedbackNote;
  }
  if (decision === "confirm") {
    return `The benchmark is met but not yet stable (${normalizedConfig.window} consecutive passing evaluations on the same revision). Keep the documents unchanged, re-run the evaluation, and record the result with flow_rsi.`;
  }
  if (decision === "stabilize") {
    return `RSI is stable (${normalizedConfig.window} consecutive passing evaluations on this revision). Stop changing the workflow. When inputs, materials, or the environment change, evaluate again and call flow_rsi; any failure or revision change restarts the loop.`;
  }
  if (decision === "reset") return "RSI history cleared. The next benchmark evaluation starts a new loop.";
  return "Record a benchmark evaluation with flow_rsi to get a decision.";
}
