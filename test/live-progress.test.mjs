import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { registerTools } from "../lib/index.js";
import {
  RUN_STALE_MS,
  applyStepUpdate,
  expireRun,
  finishRun,
  isStaleRun,
  normalizeRunState,
  publicRun,
  resetRun
} from "../lib/run-tracking.js";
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

const exec = { agent: { id: "session-live" } };

test("run state tracks step transitions, trims removed steps, and exposes a compact public shape", () => {
  const state = normalizeRunState(null);
  applyStepUpdate(state, "flow-1", {
    stepId: "check",
    label: "Check",
    status: "running",
    now: 1000,
    stepIds: ["check", "build"]
  });
  applyStepUpdate(state, "flow-1", {
    stepId: "ghost",
    status: "done",
    now: 1100,
    stepIds: ["check", "build"]
  });
  applyStepUpdate(state, "flow-1", {
    stepId: "check",
    label: "Check",
    status: "done",
    now: 1200,
    stepIds: ["check", "build"]
  });
  applyStepUpdate(state, "flow-1", {
    stepId: "build",
    status: "running",
    note: "building",
    now: 1300,
    stepIds: ["check", "build"]
  });

  const run = state.runs["flow-1"];
  assert.equal(run.status, "running");
  assert.equal(run.currentStepId, "build");
  assert.equal(run.currentStepLabel, "build");
  assert.equal(run.steps.check.status, "done");
  assert.equal(run.steps.build.note, "building");
  assert.equal(run.steps.ghost, undefined);
  assert.ok(run.history.length >= 4);

  const publicShape = publicRun(run);
  assert.equal(Array.isArray(publicShape.steps), true);
  assert.equal(publicShape.steps.find((step) => step.stepId === "check").status, "done");

  finishRun(state, "flow-1", { status: "completed", note: "  all done  ", now: 1400 });
  const finished = state.runs["flow-1"];
  assert.equal(finished.status, "completed");
  assert.equal(finished.note, "all done");
  assert.equal(finished.steps.build.status, "done");
  assert.equal(finished.currentStepId, "build");
  // Finishing a terminal run again only updates the note/time; it does not throw or reopen it.
  finishRun(state, "flow-1", { status: "failed", note: "late", now: 1500 });
  assert.equal(state.runs["flow-1"].status, "completed");
  assert.equal(state.runs["flow-1"].note, "late");

  assert.deepEqual(resetRun(state, "flow-1"), { cleared: true });
  assert.equal(state.runs["flow-1"], undefined);
});

test("stale running progress expires to cancelled and closed steps become skipped", () => {
  const state = normalizeRunState(null);
  applyStepUpdate(state, "flow-1", { stepId: "a", status: "running", now: 100 });
  const run = state.runs["flow-1"];
  assert.equal(isStaleRun(run, 100 + RUN_STALE_MS), false);
  assert.equal(isStaleRun(run, 100 + RUN_STALE_MS + 1), true);
  const expired = expireRun(run, 5000);
  assert.equal(expired.status, "cancelled");
  assert.equal(expired.currentStepId, null);
  assert.equal(expired.steps.a.status, "skipped");
  assert.match(expired.note, /no longer considered active/);
});

test("a running visit gets a fresh startedAt even after the bounded history has rolled over", () => {
  const state = normalizeRunState(null);
  const visits = [];
  for (let loop = 0; loop < 30; loop += 1) {
    const startedAt = 1000 + loop * 300;
    applyStepUpdate(state, "flow-loop", { stepId: "draft", label: "Draft", status: "running", now: startedAt });
    const run = state.runs["flow-loop"];
    assert.equal(run.steps.draft.startedAt, startedAt);
    visits.push(run.steps.draft.startedAt);
    // A heartbeat for the same running visit must not move the camera token.
    applyStepUpdate(state, "flow-loop", { stepId: "draft", status: "running", note: "still working", now: startedAt + 100 });
    assert.equal(state.runs["flow-loop"].steps.draft.startedAt, startedAt);
    applyStepUpdate(state, "flow-loop", { stepId: "draft", status: "done", now: startedAt + 200 });
  }
  assert.equal(new Set(visits).size, visits.length);
  assert.ok(state.runs["flow-loop"].history.length <= 40);
});

test("ui-state run methods persist across reopen, clear explicitly, and expire stale runs", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-runs-"));
  const store = new UiStateStore(root);
  await store.updateFlowRun("s1", "flow-1", (state) => {
    applyStepUpdate(state, "flow-1", { stepId: "a", label: "A", status: "running", now: Date.now() });
    return state.runs["flow-1"];
  });
  const reopened = new UiStateStore(root);
  assert.equal((await reopened.getFlowRun("s1", "flow-1")).currentStepId, "a");

  await reopened.updateFlowRun("s1", "flow-1", (state) => {
    state.runs["flow-1"].updatedAt = Date.now() - (RUN_STALE_MS + 1000);
  });
  const expired = await reopened.getFlowRun("s1", "flow-1");
  assert.equal(expired.status, "cancelled");
  assert.equal(expired.steps.a.status, "skipped");
  assert.equal((await reopened.getFlowRun("s1", "flow-1")).status, "cancelled");

  assert.deepEqual(await reopened.clearFlowRun("s1", "flow-1"), { cleared: true });
  assert.equal(await reopened.getFlowRun("s1", "flow-1"), null);
  assert.deepEqual(await reopened.clearFlowRun("s1", "flow-1"), { cleared: false });
  await assert.rejects(() => reopened.updateFlowRun("", "flow-1", () => {}), /requires sessionId/);
  await assert.rejects(() => reopened.updateFlowRun("s1", "", () => {}), /requires flowId/);
});

test("flow_progress tool drives the per-session run projection for the active workflow", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-progress-tool-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const created = await tools.get("flow_create").execute({
    name: "Live flow",
    steps: JSON.stringify([{ id: "work", label: "Work", kind: "agent" }]),
    connections: JSON.stringify([{ source: "input", target: "work" }, { source: "work", target: "output" }])
  }, exec);

  const started = await tools.get("flow_progress").execute({ step_id: "work", status: "running", note: "working" }, exec);
  assert.equal(started.ok, true);
  assert.equal(started.flowId, created.id);
  assert.equal(started.run.currentStepId, "work");
  assert.equal(started.run.steps.find((step) => step.stepId === "work").status, "running");

  const stored = await host.uiState.getFlowRun("session-live", created.id);
  assert.equal(stored.steps.work.status, "running");

  await tools.get("flow_progress").execute({ status: "completed", note: "done" }, exec);
  const finished = await host.uiState.getFlowRun("session-live", created.id);
  assert.equal(finished.status, "completed");
  assert.equal(finished.steps.work.status, "done");

  const reset = await tools.get("flow_progress").execute({ status: "reset" }, exec);
  assert.equal(reset.cleared, true);
  assert.equal(await host.uiState.getFlowRun("session-live", created.id), null);

  await assert.rejects(
    () => tools.get("flow_progress").execute({ step_id: "missing", status: "running" }, exec),
    /was not found in flow/
  );
  await assert.rejects(
    () => tools.get("flow_progress").execute({ status: "running" }, exec),
    /requires step_id/
  );
  await assert.rejects(
    () => tools.get("flow_progress").execute({ step_id: "work", status: "completed" }, exec),
    /ends the whole run/
  );
});
