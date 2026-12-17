import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { registerTools } from "../lib/index.js";
import {
  RSI_DEFAULTS,
  completeRsiRollback,
  getRsiEvaluations,
  inheritRsiFlowState,
  markRsiCandidate,
  normalizeRsiConfig,
  normalizeRsiState,
  recordRsiEvaluation,
  resetRsiRollout,
  resetRsiState,
  rsiDecisionInstruction,
  summarizeRsi
} from "../lib/rsi.js";
import { UiStateStore } from "../lib/ui-state.js";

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
    assistantTimeoutMs: 10_000
  };
}

function registeredTools(host) {
  const tools = new Map();
  registerTools({ tools: { register: (tool) => tools.set(tool.name, tool) } }, host);
  return tools;
}

const exec = { agent: { id: "session-rsi" } };

test("RSI config normalizes defaults and drops the retired window field", () => {
  assert.deepEqual(normalizeRsiConfig(null), RSI_DEFAULTS);
  assert.deepEqual(normalizeRsiConfig([]), RSI_DEFAULTS);
  assert.deepEqual(normalizeRsiConfig({
    benchmark: "  Tests pass  ",
    metric: " pass rate ",
    loss: " 1 - pass rate ",
    target: "0.25",
    window: 3
  }), {
    benchmark: "Tests pass",
    metric: "pass rate",
    loss: "1 - pass rate",
    target: 0.25
  });
  assert.equal(normalizeRsiConfig({ benchmark: "x".repeat(900) }).benchmark.length, 500);
  assert.equal(normalizeRsiConfig({ target: -1 }).target, 0);
});

test("RSI records a baseline, marks candidates, and promotes only a strictly better run", () => {
  const state = normalizeRsiState(null);
  const config = { benchmark: "Tests pass", metric: "pass rate", loss: "1 - pass rate", target: 0.2 };
  const record = (revision, passed, loss, now, extra = {}) => recordRsiEvaluation(state, {
    flowId: "flow-1",
    revision,
    passed,
    loss,
    note: `run ${now}`,
    now,
    config,
    ...extra
  });

  const first = record(1, false, 0.8, 100);
  assert.equal(first.decision, "recorded");
  assert.equal(first.summary.evaluations, 1);
  assert.deepEqual(first.summary.accepted, { revision: 1, loss: 0.8, passed: false, at: 100 });
  assert.equal(first.summary.candidate, null);
  assert.equal(first.summary.current, "accepted");

  assert.deepEqual(markRsiCandidate(state, "flow-1", 2, 1), { revision: 2, baseRevision: 1 });
  const promoted = record(2, false, 0.6, 200);
  assert.equal(promoted.decision, "promoted");
  assert.deepEqual(promoted.summary.accepted, { revision: 2, loss: 0.6, passed: false, at: 200 });
  assert.equal(promoted.summary.candidate, null);

  markRsiCandidate(state, "flow-1", 3, 2);
  const passing = record(3, true, 0.5, 300);
  assert.equal(passing.decision, "promoted", "passing when the baseline failed wins even with a lower-priority loss");
  assert.equal(passing.summary.accepted.passed, true);

  markRsiCandidate(state, "flow-1", 4, 3);
  const worse = record(4, true, 0.7, 400);
  assert.equal(worse.decision, "rollback");
  assert.deepEqual(worse.rollback, {
    evaluatedRevision: 4,
    toRevision: 3,
    accepted: { revision: 3, loss: 0.5, passed: true, at: 300 }
  });
  assert.equal(worse.summary.candidate, null);
  completeRsiRollback(state, "flow-1", 5);
  const afterRollback = summarizeRsi(state, "flow-1", config, 5);
  assert.equal(afterRollback.current, "accepted");
  assert.deepEqual(afterRollback.accepted, { revision: 5, loss: 0.5, passed: true, at: 300 });

  markRsiCandidate(state, "flow-1", 6, 5);
  const tie = record(6, true, 0.5, 600);
  assert.equal(tie.decision, "rollback", "equal candidates keep the accepted baseline");
  completeRsiRollback(state, "flow-1", 7);

  markRsiCandidate(state, "flow-1", 8, 7);
  const better = record(8, true, 0.4, 800);
  assert.equal(better.decision, "promoted");
  assert.equal(better.summary.accepted.revision, 8);
});

test("RSI user feedback is a failed evaluation and forces rollback for a tested candidate", () => {
  const state = normalizeRsiState(null);
  const config = { target: 0.2 };
  const base = recordRsiEvaluation(state, {
    flowId: "flow-1", revision: 1, passed: true, loss: 0.2, now: 1, config
  });
  assert.equal(base.decision, "recorded");
  markRsiCandidate(state, "flow-1", 2, 1);
  const rejected = recordRsiEvaluation(state, {
    flowId: "flow-1", revision: 2, passed: true, loss: 0.1,
    feedback: "The report missed the top risks.", source: "user_feedback", now: 2, config
  });
  assert.equal(rejected.decision, "rollback");
  assert.equal(rejected.entry.passed, false);
  assert.equal(rejected.entry.source, "user_feedback");
  assert.equal(rejected.entry.feedback, "The report missed the top risks.");
  assert.equal(rejected.entry.loss, 0.1);
  assert.match(rsiDecisionInstruction("rollback", config, { source: "user_feedback" }), /user's feedback/);
  assert.match(rsiDecisionInstruction("rollback", config, { source: "user_feedback" }), /directly address/);

  // Feedback without an explicit loss defaults to 1 and note falls back to the feedback text.
  const defaulted = recordRsiEvaluation(state, {
    flowId: "flow-1", revision: 3, feedback: "Not usable yet.", source: "user_feedback", now: 3, config
  });
  assert.equal(defaulted.entry.loss, 1);
  assert.equal(defaulted.entry.note, "Not usable yet.");
  assert.equal(defaulted.decision, "recorded");
});

test("RSI candidate marking validates its baseline and reset preserves audit evaluations", () => {
  const state = normalizeRsiState(null);
  assert.throws(() => markRsiCandidate(state, "flow-1", 2, 1), /recorded baseline/);
  const config = { target: 0 };
  recordRsiEvaluation(state, { flowId: "flow-1", revision: 1, passed: true, loss: 0, now: 1, config });
  assert.throws(() => markRsiCandidate(state, "flow-1", 2, 9), /does not match/);
  markRsiCandidate(state, "flow-1", 2, 1);
  assert.throws(() => markRsiCandidate(state, "flow-1", 3, 1), /still awaiting its run/);
  assert.deepEqual(resetRsiRollout(state, "flow-1"), { cleared: true });
  assert.equal(state.flows["flow-1"].accepted, null);
  assert.equal(state.flows["flow-1"].candidate, null);
  assert.equal(state.flows["flow-1"].evaluations.length, 1);
  assert.deepEqual(resetRsiRollout(state, "flow-1"), { cleared: false });
  assert.deepEqual(resetRsiState(state, "flow-1"), { cleared: true });
  assert.deepEqual(resetRsiState(state, "flow-1"), { cleared: false });
});

test("RSI history is capped and malformed persisted entries are discarded", () => {
  const state = normalizeRsiState(null);
  for (let index = 0; index < 60; index += 1) {
    recordRsiEvaluation(state, {
      flowId: "flow-1",
      revision: 1,
      passed: index % 2 === 0,
      loss: index / 100,
      now: index,
      config: { target: 0 }
    });
  }
  assert.equal(getRsiEvaluations(state, "flow-1").length, 50);
  assert.equal(getRsiEvaluations(state, "flow-1")[0].at, 10);
  assert.equal(getRsiEvaluations(state, "missing").length, 0);

  const raw = {
    version: 1,
    flows: {
      keep: {
        accepted: { revision: 2, loss: 0.4, passed: true, at: 3 },
        candidate: { revision: 3, baseRevision: 2 },
        evaluations: [
          { at: 1, revision: 1, loss: 0.4, passed: true, note: "good" },
          { at: 2, revision: 1, loss: -1, passed: true },
          { at: 3, revision: 1, loss: "bad", passed: true },
          null
        ]
      },
      legacy: { evaluations: [{ at: 4, revision: 1, loss: 0, passed: true }] },
      drop: { evaluations: [{ loss: -2 }] }
    }
  };
  const normalized = normalizeRsiState(raw);
  assert.equal(normalized.version, 2);
  assert.equal(normalized.flows.keep.evaluations.length, 1);
  assert.deepEqual(normalized.flows.keep.accepted, { revision: 2, loss: 0.4, passed: true, at: 3 });
  assert.deepEqual(normalized.flows.keep.candidate, { revision: 3, baseRevision: 2 });
  assert.equal(normalized.flows.drop, undefined);
  assert.equal(normalized.flows.legacy.evaluations.length, 1);
  assert.equal(normalized.flows.legacy.accepted, null);
  assert.equal(normalized.flows.legacy.candidate, null);
});

test("RSI inheritance copies one flow's baseline and candidate independently", () => {
  const source = normalizeRsiState(null);
  recordRsiEvaluation(source, {
    flowId: "flow-1",
    revision: 1,
    passed: true,
    loss: 0.4,
    now: 1
  });
  markRsiCandidate(source, "flow-1", 2, 1);
  const target = normalizeRsiState(null);
  const inherited = inheritRsiFlowState(target, "flow-1", source);
  assert.deepEqual(inherited, source.flows["flow-1"]);
  assert.notEqual(inherited.evaluations, source.flows["flow-1"].evaluations);
  assert.equal(getRsiEvaluations(target, "flow-1").length, 1);
  recordRsiEvaluation(target, {
    flowId: "flow-1",
    revision: 2,
    passed: true,
    loss: 0.2,
    now: 2
  });
  assert.equal(target.flows["flow-1"].accepted.revision, 2);
  assert.equal(target.flows["flow-1"].candidate, null);
  assert.equal(source.flows["flow-1"].accepted.revision, 1);
  assert.deepEqual(source.flows["flow-1"].candidate, { revision: 2, baseRevision: 1 });
  assert.equal(inheritRsiFlowState(target, "missing", source), null);
  assert.equal(target.flows.missing, undefined);
});

test("RSI next-run instructions never rerun or append lessons", () => {
  const config = { target: 0.2 };
  for (const decision of ["recorded", "promoted", "rollback"]) {
    const text = rsiDecisionInstruction(decision, config);
    assert.match(text, /Do not execute the workflow again in this invocation/);
    assert.match(text, /flow_put\(flow, expected_revision, candidate=true\)/);
    assert.match(text, /Never append lessons/);
    assert.match(text, /shorter and clearer/);
  }
  assert.match(rsiDecisionInstruction("promoted", config), /beat the accepted baseline/);
  assert.match(rsiDecisionInstruction("rollback", config), /restored automatically/);
  assert.match(rsiDecisionInstruction("reset", config), /history cleared/);
});

test("ui-state RSI history persists across reopen and rejects a missing session", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-rsi-"));
  const store = new UiStateStore(root);
  const outcome = await store.updateRsiState("s1", (state) => recordRsiEvaluation(state, {
    flowId: "flow-1",
    revision: 2,
    passed: true,
    loss: 0,
    note: "  good run  ",
    now: 123,
    config: { target: 0 }
  }));
  assert.equal(outcome.decision, "recorded");
  assert.equal(outcome.entry.note, "good run");

  const reopened = new UiStateStore(root);
  const persisted = await reopened.getRsiState("s1");
  assert.equal(persisted.flows["flow-1"].evaluations.length, 1);
  assert.equal(persisted.flows["flow-1"].evaluations[0].loss, 0);
  assert.deepEqual(persisted.flows["flow-1"].accepted, { revision: 2, loss: 0, passed: true, at: 123 });
  const summary = summarizeRsi(persisted, "flow-1", { target: 0 }, 2);
  assert.equal(summary.recent.length, 1);
  assert.equal(summary.accepted.passed, true);
  await assert.rejects(() => reopened.updateRsiState("", () => {}), /requires sessionId/);
});

test("flow_rsi promotes a better candidate and rolls back a worse candidate automatically", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-rsi-tool-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const created = await tools.get("flow_create").execute({
    name: "RSI flow",
    steps: JSON.stringify([{ id: "work", label: "Work", kind: "agent" }]),
    connections: JSON.stringify([{ source: "input", target: "work" }, { source: "work", target: "output" }]),
    rsi: {
      benchmark: "Tests pass",
      metric: "pass rate",
      loss: "1 - pass rate",
      target: 0.1,
      window: 2
    }
  }, exec);
  assert.equal(created.rsi.benchmark, "Tests pass");
  assert.equal(created.rsi.window, undefined);
  assert.equal(created.language, "zh");

  const readBefore = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(readBefore.rsi.benchmark, "Tests pass");
  assert.equal(readBefore.rsiState.evaluations, 0);
  assert.equal(readBefore.rsiState.accepted, null);
  assert.equal(readBefore.rsiState.candidate, null);

  await assert.rejects(
    () => tools.get("flow_rsi").execute({ loss: 0.2 }, exec),
    /requires boolean passed/
  );
  await assert.rejects(
    () => tools.get("flow_rsi").execute({ passed: true, loss: -1 }, exec),
    /requires numeric loss >= 0/
  );
  await assert.rejects(
    () => tools.get("flow_rsi").execute({ action: "bogus", passed: true, loss: 0 }, exec),
    /record, feedback or reset/
  );

  const baseline = await tools.get("flow_rsi").execute({ passed: false, loss: 0.6, note: "failed gates" }, exec);
  assert.equal(baseline.decision, "recorded");
  assert.equal(baseline.revision, 1);
  assert.deepEqual(baseline.accepted, { revision: 1, loss: 0.6, passed: false, at: baseline.evaluation.at });
  assert.equal(baseline.candidate, null);
  assert.equal(baseline.nextCall.arguments.expected_revision, 1);
  assert.match(baseline.next, /candidate=true/);

  await assert.rejects(
    () => tools.get("flow_put").execute({ flow: null, candidate: true }, exec),
    /flow must be a JSON object/
  );

  const firstEdit = await tools.get("flow_read").execute({ id: created.id, view: "edit" }, exec);
  firstEdit.flow.workflowContent = "# Candidate two\n\nRequire a deadline.";
  const candidate = await tools.get("flow_put").execute({
    flow: firstEdit.flow,
    expected_revision: firstEdit.revision,
    candidate: true
  }, exec);
  assert.equal(candidate.candidate, true);
  assert.equal(candidate.revision, 2);
  assert.equal(candidate.revisionSource, "rsi");
  assert.equal(candidate.nextCall, undefined);

  const readCandidate = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(readCandidate.revision, 2);
  assert.deepEqual(readCandidate.rsiState.candidate, { revision: 2, baseRevision: 1 });
  assert.equal(readCandidate.rsiState.current, "candidate");
  assert.equal(readCandidate.rsiState.accepted.revision, 1);

  const secondEdit = await tools.get("flow_read").execute({ id: created.id, view: "edit" }, exec);
  await assert.rejects(
    () => tools.get("flow_put").execute({ flow: secondEdit.flow, expected_revision: secondEdit.revision, candidate: true }, exec),
    /still awaiting its run/
  );

  const promoted = await tools.get("flow_rsi").execute({ passed: true, loss: 0.2, note: "passed" }, exec);
  assert.equal(promoted.decision, "promoted");
  assert.equal(promoted.promoted, true);
  assert.equal(promoted.rolledBack, false);
  assert.equal(promoted.revision, 2);
  assert.equal(promoted.summary.current, "accepted");
  assert.deepEqual(promoted.accepted, { revision: 2, loss: 0.2, passed: true, at: promoted.evaluation.at });
  assert.equal(promoted.candidate, null);
  assert.equal(promoted.nextCall.arguments.expected_revision, 2);

  const thirdEdit = await tools.get("flow_read").execute({ id: created.id, view: "edit" }, exec);
  thirdEdit.flow.workflowContent = "# Candidate three\n\nRequire a date.";
  const candidateThree = await tools.get("flow_put").execute({
    flow: thirdEdit.flow,
    expected_revision: thirdEdit.revision,
    candidate: true
  }, exec);
  assert.equal(candidateThree.revision, 3);

  const rolledBack = await tools.get("flow_rsi").execute({ passed: true, loss: 0.4, note: "worse" }, exec);
  assert.equal(rolledBack.decision, "rollback");
  assert.equal(rolledBack.rolledBack, true);
  assert.equal(rolledBack.promoted, false);
  assert.equal(rolledBack.revision, 4);
  assert.equal(rolledBack.evaluatedRevision, 3);
  assert.equal(rolledBack.rollback.toRevision, 2);
  assert.deepEqual(rolledBack.accepted, { revision: 4, loss: 0.2, passed: true, at: promoted.accepted.at });
  assert.equal(rolledBack.candidate, null);
  assert.equal(rolledBack.summary.current, "accepted");
  assert.equal(rolledBack.nextCall.arguments.expected_revision, 4);

  const restored = await tools.get("flow_read").execute({ id: created.id, view: "edit" }, exec);
  assert.equal(restored.revision, 4);
  assert.equal(restored.flow.workflowContent, "# Candidate two\n\nRequire a deadline.");
  const versions = await host.store.versions(exec.agent.id, restored.flow);
  assert.deepEqual(versions.map((item) => item.revision), [3, 2, 1]);
  assert.equal(versions.find((item) => item.revision === 4), undefined);

  await assert.rejects(
    () => tools.get("flow_rsi").execute({ action: "feedback", loss: 0 }, exec),
    /requires non-empty feedback/
  );
  await assert.rejects(
    () => tools.get("flow_rsi").execute({ action: "feedback", feedback: "bad", loss: -1 }, exec),
    /feedback loss must be numeric >= 0/
  );

  const fifthEdit = await tools.get("flow_read").execute({ id: created.id, view: "edit" }, exec);
  fifthEdit.flow.workflowContent = "# Candidate five\n\nUse fewer words.";
  await tools.get("flow_put").execute({
    flow: fifthEdit.flow,
    expected_revision: fifthEdit.revision,
    candidate: true
  }, exec);
  const feedback = await tools.get("flow_rsi").execute({
    action: "feedback",
    feedback: "The action list missed the owner column.",
    loss: 0,
    note: "user rejected the result"
  }, exec);
  assert.equal(feedback.decision, "rollback");
  assert.equal(feedback.action, "feedback");
  assert.equal(feedback.evaluation.passed, false);
  assert.equal(feedback.evaluation.source, "user_feedback");
  assert.equal(feedback.evaluation.feedback, "The action list missed the owner column.");
  assert.equal(feedback.evaluation.loss, 0);
  assert.match(feedback.next, /user's feedback/);
  assert.equal(feedback.revision, 6);

  const reset = await tools.get("flow_rsi").execute({ action: "reset" }, exec);
  assert.equal(reset.cleared, true);
  assert.equal(reset.decision, "reset");
  assert.equal((await tools.get("flow_read").execute({ id: created.id }, exec)).rsiState.evaluations, 0);
});
