const RSI_HISTORY_CAP = 50;
const RSI_NOTE_MAX = 400;
const RSI_BENCHMARK_MAX = 500;
const RSI_TEXT_MAX = 160;
export const RSI_STATE_VERSION = 2;

export const RSI_DEFAULTS = Object.freeze({
  benchmark: "Every hard gate in the workflow documents passes with verifiable evidence.",
  metric: "benchmark pass rate",
  loss: "1 - pass rate (lower is better)",
  target: 0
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

function nonNegativeInteger(value) {
  const parsed = finiteNumber(value);
  return parsed !== null && parsed >= 0 ? Math.floor(parsed) : null;
}

export function normalizeRsiConfig(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const target = finiteNumber(source.target);
  return {
    benchmark: shortText(source.benchmark, RSI_DEFAULTS.benchmark, RSI_BENCHMARK_MAX),
    metric: shortText(source.metric, RSI_DEFAULTS.metric, RSI_TEXT_MAX),
    loss: shortText(source.loss, RSI_DEFAULTS.loss, RSI_TEXT_MAX),
    target: target !== null && target >= 0 ? target : RSI_DEFAULTS.target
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
  const revision = nonNegativeInteger(raw.revision) ?? 0;
  const at = nonNegativeInteger(raw.at) ?? 0;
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

function normalizeAccepted(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const revision = nonNegativeInteger(raw.revision);
  const loss = finiteNumber(raw.loss);
  const at = nonNegativeInteger(raw.at) ?? 0;
  if (revision === null || loss === null || loss < 0) return null;
  return { revision, loss, passed: raw.passed === true, at };
}

function normalizeCandidate(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const revision = nonNegativeInteger(raw.revision);
  if (revision === null) return null;
  const baseRevision = nonNegativeInteger(raw.baseRevision);
  if (baseRevision === null) return null;
  return { revision, baseRevision };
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
    const accepted = normalizeAccepted(flowState.accepted);
    const candidate = normalizeCandidate(flowState.candidate);
    if (evaluations.length || accepted || candidate) flows[flowId] = { evaluations, accepted, candidate };
  }
  return { version: RSI_STATE_VERSION, flows };
}

export function getRsiEvaluations(state, flowId) {
  const normalized = normalizeRsiState(state);
  return normalized.flows[flowId]?.evaluations ?? [];
}

export function compareRsiEvaluations(candidate, baseline) {
  if (!baseline) return 1;
  if (candidate.passed !== baseline.passed) return candidate.passed ? 1 : -1;
  if (candidate.loss !== baseline.loss) return candidate.loss < baseline.loss ? 1 : -1;
  return 0;
}

export function summarizeRsi(state, flowId, config, revision) {
  const normalizedConfig = normalizeRsiConfig(config);
  const normalized = normalizeRsiState(state);
  const flowState = normalized.flows[flowId];
  const evaluations = flowState?.evaluations ?? [];
  const latest = evaluations.length ? evaluations[evaluations.length - 1] : null;
  const accepted = flowState?.accepted ?? null;
  const candidate = flowState?.candidate ?? null;
  const bestLoss = evaluations.length ? Math.min(...evaluations.map((entry) => entry.loss)) : null;
  return {
    evaluations: evaluations.length,
    latest,
    bestLoss,
    accepted,
    candidate,
    current: candidate?.revision === revision
      ? "candidate"
      : accepted?.revision === revision ? "accepted" : "unclassified",
    revision,
    ...normalizedConfig,
    recent: evaluations.slice(-5)
  };
}

export function recordRsiEvaluation(state, { flowId, revision, passed, loss, note, feedback, source, now, config }) {
  Object.assign(state, normalizeRsiState(state));
  const normalizedRevision = nonNegativeInteger(revision) ?? 0;
  const cleanFeedback = cleanNote(feedback);
  const isFeedback = source === "user_feedback" || cleanFeedback !== null;
  const lossInput = finiteNumber(loss);
  const normalizedLoss = lossInput !== null && lossInput >= 0 ? lossInput : (isFeedback ? 1 : lossInput);
  if (normalizedLoss === null || normalizedLoss < 0) throw new Error("RSI evaluations require a finite nonnegative loss");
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
  const current = state.flows[flowId] ?? { evaluations: [], accepted: null, candidate: null };
  const evaluations = [...current.evaluations, entry].slice(-RSI_HISTORY_CAP);
  let accepted = current.accepted ? { ...current.accepted } : null;
  let candidate = current.candidate ? { ...current.candidate } : null;
  let decision = "recorded";
  let rollback = null;
  const evaluatesCandidate = candidate !== null && candidate.revision === normalizedRevision;
  if (evaluatesCandidate) {
    if (!accepted) {
      accepted = { revision: entry.revision, loss: entry.loss, passed: entry.passed, at: entry.at };
      candidate = null;
    } else if (entry.source === "user_feedback" || compareRsiEvaluations(entry, accepted) <= 0) {
      decision = "rollback";
      rollback = {
        evaluatedRevision: normalizedRevision,
        toRevision: accepted.revision,
        accepted: { ...accepted }
      };
      candidate = null;
    } else {
      accepted = { revision: entry.revision, loss: entry.loss, passed: entry.passed, at: entry.at };
      candidate = null;
      decision = "promoted";
    }
  } else {
    // A baseline run establishes (or refreshes) the accepted benchmark. Any
    // stale candidate metadata is cleared so only one candidate can be tested.
    accepted = { revision: entry.revision, loss: entry.loss, passed: entry.passed, at: entry.at };
    candidate = null;
  }
  state.flows[flowId] = { evaluations, accepted, candidate };
  const normalizedConfig = normalizeRsiConfig(config);
  const summary = summarizeRsi(state, flowId, normalizedConfig, normalizedRevision);
  return { entry, summary, decision, rollback, config: normalizedConfig };
}

export function markRsiCandidate(state, flowId, revision, baseRevision) {
  Object.assign(state, normalizeRsiState(state));
  const normalizedRevision = nonNegativeInteger(revision);
  const normalizedBase = nonNegativeInteger(baseRevision);
  if (normalizedRevision === null || normalizedBase === null) throw new Error("RSI candidate requires nonnegative revisions");
  const current = state.flows[flowId] ?? { evaluations: [], accepted: null, candidate: null };
  if (!current.accepted) throw new Error("RSI candidate requires a recorded baseline evaluation");
  if (current.accepted.revision !== normalizedBase) {
    throw new Error(`RSI candidate base revision ${normalizedBase} does not match the accepted baseline r${current.accepted.revision}`);
  }
  if (current.candidate) throw new Error(`RSI candidate r${current.candidate.revision} is still awaiting its run`);
  state.flows[flowId] = { ...current, candidate: { revision: normalizedRevision, baseRevision: normalizedBase } };
  return state.flows[flowId].candidate;
}

export function completeRsiRollback(state, flowId, revision) {
  Object.assign(state, normalizeRsiState(state));
  const normalizedRevision = nonNegativeInteger(revision);
  if (normalizedRevision === null) throw new Error("RSI rollback requires a nonnegative revision");
  const current = state.flows[flowId];
  if (!current?.accepted) throw new Error("RSI rollback requires an accepted baseline");
  state.flows[flowId] = {
    ...current,
    accepted: { ...current.accepted, revision: normalizedRevision },
    candidate: null
  };
  return state.flows[flowId].accepted;
}

export function resetRsiRollout(state, flowId) {
  Object.assign(state, normalizeRsiState(state));
  const current = state.flows[flowId];
  if (!current) return { cleared: false };
  if (!current.accepted && !current.candidate) return { cleared: false };
  state.flows[flowId] = { ...current, accepted: null, candidate: null };
  return { cleared: true };
}

export function resetRsiState(state, flowId) {
  Object.assign(state, normalizeRsiState(state));
  const cleared = Object.hasOwn(state.flows, flowId);
  if (cleared) delete state.flows[flowId];
  return { cleared };
}

/**
 * Carry one workflow's RSI rollout state into a newly imported Session copy.
 * The evaluations, accepted baseline and pending candidate all refer to the
 * revision history that stageHistory copies into the new workspace, so keep
 * them together; otherwise a candidate tested in the copy could never be
 * compared with (or rolled back to) the accepted baseline.
 */
export function inheritRsiFlowState(state, flowId, sourceState) {
  Object.assign(state, normalizeRsiState(state));
  const inherited = normalizeRsiState(sourceState).flows[flowId];
  if (!inherited) {
    delete state.flows[flowId];
    return null;
  }
  state.flows[flowId] = inherited;
  return state.flows[flowId];
}

export function rsiDecisionInstruction(decision, config, options = {}) {
  normalizeRsiConfig(config);
  const feedbackNote = options?.source === "user_feedback"
    ? " The user's feedback counted as a failed evaluation: directly address what the user rejected in the next candidate. Do not rerun the workflow now to fix it."
    : "";
  const candidateStep = "Do not execute the workflow again in this invocation: deliver this run's result and finish. Prepare exactly one candidate workflow for the NEXT run: call flow_read(id, view=\"edit\", expected_revision=<current>) and rewrite the complete workflow and affected documents in English with flow_put(flow, expected_revision, candidate=true). Never append lessons or grow the prompt; make the next workflow shorter and clearer. The candidate is saved and activated for the next invocation only; do not run it now.";
  if (decision === "recorded") {
    return "The run is complete and the baseline evaluation is recorded. " + candidateStep + feedbackNote;
  }
  if (decision === "promoted") {
    return "The candidate beat the accepted baseline and is now the accepted revision. " + candidateStep + feedbackNote;
  }
  if (decision === "rollback") {
    return "The candidate did not beat the accepted baseline; the accepted baseline was restored automatically as the current version. " + candidateStep + feedbackNote;
  }
  if (decision === "reset") {
    return "RSI history cleared. The next run becomes the accepted baseline; after delivering that run, record flow_rsi and prepare one candidate for the following run.";
  }
  return "Record a benchmark evaluation with flow_rsi after this single run.";
}
