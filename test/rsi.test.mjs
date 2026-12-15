import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { registerTools } from "../lib/index.js";
import {
  RSI_DEFAULTS,
  getRsiEvaluations,
  normalizeRsiConfig,
  normalizeRsiState,
  recordRsiEvaluation,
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

test("RSI config normalizes defaults and rejects malformed values", () => {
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
    target: 0.25,
    window: 3
  });
  assert.equal(normalizeRsiConfig({ benchmark: "x".repeat(900) }).benchmark.length, 500);
  assert.equal(normalizeRsiConfig({ target: -1, window: 0 }).target, 0);
  assert.equal(normalizeRsiConfig({ target: -1, window: 0 }).window, 2);
  assert.equal(normalizeRsiConfig({ window: 99 }).window, 2);
});

test("RSI decisions iterate, confirm, stabilize, and restart on a new revision", () => {
  const state = normalizeRsiState(null);
  const config = { benchmark: "Tests pass", metric: "pass rate", loss: "1 - pass rate", target: 0.2, window: 2 };
  const record = (revision, passed, loss, now) => recordRsiEvaluation(state, {
    flowId: "flow-1",
    revision,
    passed,
    loss,
    note: `run ${now}`,
    now,
    config
  });

  const first = record(1, false, 0.8, 100);
  assert.equal(first.decision, "iterate");
  assert.equal(first.summary.evaluations, 1);
  assert.equal(first.summary.streak, 0);

  const second = record(1, true, 0.2, 200);
  assert.equal(second.decision, "confirm");
  assert.equal(second.summary.streak, 1);
  assert.equal(second.summary.stable, false);

  const third = record(1, true, 0.1, 300);
  assert.equal(third.decision, "stabilize");
  assert.equal(third.summary.streak, 2);
  assert.equal(third.summary.stable, true);
  assert.equal(third.summary.bestLoss, 0.1);
  assert.equal(third.summary.recent.length, 3);

  const revised = record(2, true, 0, 400);
  assert.equal(revised.decision, "confirm");
  assert.equal(revised.summary.streak, 1);
  assert.equal(revised.summary.stable, false);

  const failed = record(2, true, 0.5, 500);
  assert.equal(failed.decision, "iterate");
  assert.equal(failed.summary.streak, 0);
  assert.match(rsiDecisionInstruction("iterate", config), /Rewrite the complete workflow.*flow_put/);
  assert.match(rsiDecisionInstruction("iterate", config), /Never append lessons/);
  assert.match(rsiDecisionInstruction("confirm", config), /Keep the documents unchanged/);
  assert.match(rsiDecisionInstruction("stabilize", config), /Stop changing the workflow/);
  assert.match(rsiDecisionInstruction("iterate", config), /make it shorter and clearer/);
});

test("user feedback is recorded as a failed evaluation and always forces iterate", () => {
  const state = normalizeRsiState(null);
  const config = { target: 0.2, window: 2 };
  const passing = (now) => recordRsiEvaluation(state, {
    flowId: "flow-1", revision: 1, passed: true, loss: 0, now, config
  });
  passing(1);
  const stable = passing(2);
  assert.equal(stable.decision, "stabilize");

  const rejected = recordRsiEvaluation(state, {
    flowId: "flow-1",
    revision: 1,
    passed: true,
    loss: 0,
    note: "looks fine numerically",
    feedback: "The report missed the top risks.",
    source: "user_feedback",
    now: 3,
    config
  });
  assert.equal(rejected.decision, "iterate");
  assert.equal(rejected.entry.passed, false);
  assert.equal(rejected.entry.loss, 0);
  assert.equal(rejected.entry.source, "user_feedback");
  assert.equal(rejected.entry.feedback, "The report missed the top risks.");
  assert.equal(rejected.entry.note, "looks fine numerically");
  assert.equal(rejected.summary.streak, 0);
  assert.equal(rejected.summary.stable, false);
  assert.match(rsiDecisionInstruction("iterate", config, { source: "user_feedback" }), /user's feedback/);
  assert.match(rsiDecisionInstruction("iterate", config, { source: "user_feedback" }), /directly address/);

  // Feedback without an explicit loss defaults to 1 and note falls back to the feedback text.
  const defaulted = recordRsiEvaluation(state, {
    flowId: "flow-1", revision: 1, feedback: "Not usable yet.", source: "user_feedback", now: 4, config
  });
  assert.equal(defaulted.entry.loss, 1);
  assert.equal(defaulted.entry.note, "Not usable yet.");
  assert.equal(defaulted.decision, "iterate");

  const normalized = normalizeRsiState({
    flows: {
      "flow-1": {
        evaluations: [{
          at: 5, revision: 1, loss: 0, passed: true, source: "user_feedback",
          feedback: "Rejected by the user."
        }]
      }
    }
  });
  const entry = normalized.flows["flow-1"].evaluations[0];
  assert.equal(entry.passed, false);
  assert.equal(entry.source, "user_feedback");
  assert.equal(entry.feedback, "Rejected by the user.");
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
      config: { target: 0, window: 2 }
    });
  }
  assert.equal(getRsiEvaluations(state, "flow-1").length, 50);
  assert.equal(getRsiEvaluations(state, "flow-1")[0].at, 10);
  assert.equal(getRsiEvaluations(state, "missing").length, 0);

  const raw = {
    version: 1,
    flows: {
      keep: {
        evaluations: [
          { at: 1, revision: 1, loss: 0.4, passed: true, note: "good" },
          { at: 2, revision: 1, loss: -1, passed: true },
          { at: 3, revision: 1, loss: "bad", passed: true },
          null
        ]
      },
      drop: { evaluations: [{ loss: -2 }] }
    }
  };
  const normalized = normalizeRsiState(raw);
  assert.equal(normalized.flows.keep.evaluations.length, 1);
  assert.equal(normalized.flows.drop, undefined);
  assert.deepEqual(resetRsiState(state, "flow-1"), { cleared: true });
  assert.deepEqual(resetRsiState(state, "flow-1"), { cleared: false });
  assert.equal(summarizeRsi(normalizeRsiState(null), "none", null, 1).latest, null);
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
    config: { target: 0, window: 2 }
  }));
  assert.equal(outcome.decision, "confirm");
  assert.equal(outcome.entry.note, "good run");

  const reopened = new UiStateStore(root);
  const persisted = await reopened.getRsiState("s1");
  assert.equal(persisted.flows["flow-1"].evaluations.length, 1);
  assert.equal(persisted.flows["flow-1"].evaluations[0].loss, 0);
  const summary = summarizeRsi(persisted, "flow-1", { target: 0, window: 2 }, 2);
  assert.equal(summary.streak, 1);
  assert.equal(summary.stable, false);
  await assert.rejects(() => reopened.updateRsiState("", () => {}), /requires sessionId/);
});

test("flow_rsi tool records loss decisions and flow_read exposes RSI state", async () => {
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
  assert.equal(created.rsi.window, 2);
  assert.equal(created.language, "zh");

  const readBefore = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(readBefore.rsi.benchmark, "Tests pass");
  assert.equal(readBefore.rsiState.evaluations, 0);
  assert.equal(readBefore.rsiState.stable, false);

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

  const failed = await tools.get("flow_rsi").execute({ passed: false, loss: 0.6, note: "failed gates" }, exec);
  assert.equal(failed.decision, "iterate");
  assert.equal(failed.action, "record");

  const confirming = await tools.get("flow_rsi").execute({ passed: true, loss: 0.1 }, exec);
  assert.equal(confirming.decision, "confirm");
  assert.equal(confirming.summary.streak, 1);

  const stable = await tools.get("flow_rsi").execute({ passed: true, loss: 0.05, note: "passed" }, exec);
  assert.equal(stable.decision, "stabilize");
  assert.equal(stable.summary.streak, 2);
  assert.equal(stable.summary.stable, true);

  const readAfter = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(readAfter.rsiState.evaluations, 3);
  assert.equal(readAfter.rsiState.stable, true);
  assert.equal(readAfter.rsiState.latest.loss, 0.05);

  await assert.rejects(
    () => tools.get("flow_rsi").execute({ action: "feedback", loss: 0 }, exec),
    /requires non-empty feedback/
  );
  await assert.rejects(
    () => tools.get("flow_rsi").execute({ action: "feedback", feedback: "bad", loss: -1 }, exec),
    /feedback loss must be numeric >= 0/
  );
  const feedback = await tools.get("flow_rsi").execute({
    action: "feedback",
    feedback: "The action list missed the owner column.",
    loss: 0,
    note: "user rejected the result"
  }, exec);
  assert.equal(feedback.decision, "iterate");
  assert.equal(feedback.action, "feedback");
  assert.equal(feedback.evaluation.passed, false);
  assert.equal(feedback.evaluation.source, "user_feedback");
  assert.equal(feedback.evaluation.feedback, "The action list missed the owner column.");
  assert.equal(feedback.evaluation.loss, 0);
  assert.equal(feedback.summary.streak, 0);
  assert.equal(feedback.summary.stable, false);
  assert.match(feedback.next, /user's feedback/);
  const withFeedback = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(withFeedback.rsiState.evaluations, 4);
  assert.equal(withFeedback.rsiState.latest.source, "user_feedback");

  const reset = await tools.get("flow_rsi").execute({ action: "reset" }, exec);
  assert.equal(reset.cleared, true);
  assert.equal(reset.decision, "reset");
  assert.equal((await tools.get("flow_read").execute({ id: created.id }, exec)).rsiState.evaluations, 0);
});
