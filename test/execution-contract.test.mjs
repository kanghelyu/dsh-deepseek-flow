import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { FileBatch } from "../lib/file-batch.js";
import { DeepSeekFlowRemoteService, installDsfSkillSync, registerTools } from "../lib/index.js";
import { UiStateStore } from "../lib/ui-state.js";
import { renderResidentPrompt, residentCreatorSkill } from "../lib/resident.js";
import { flowSkillSource } from "../src/client/skill-menu.js";
import { liveProgress } from "../src/client/graph-model.js";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "dflow-contract-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const host = { root, store: new DflowStore(root), uiState: new UiStateStore(root), agentKnownActiveFlows: new Map() };
  const registry = new Map();
  installDsfSkillSync(host);
  host.skills = { register(skill) {
    registry.set(skill.name, skill);
    return () => registry.delete(skill.name);
  } };
  const studio = Object.assign(Object.create(DeepSeekFlowRemoteService.prototype), { host });
  const tools = new Map();
  registerTools({ tools: { register: (tool) => tools.set(tool.name, tool) } }, host);
  const call = (name, args = {}, id = "a") => tools.get(name).execute(args, { agent: { id } });
  return { call, host, tools, studio, registry, root };
}

const choice = {
  name: "Check delivery",
  steps: [
    { id: "route", kind: "condition", data: { gateType: "ifElse" } },
    { id: "yes", data: { label: "Ship", prompt: "ACCEPT_ONLY" } },
    { id: "no", label: "Correct", prompt: "REJECT_ONLY" }
  ],
  connections: [
    { source: "input", target: "route" },
    { source: "route", target: "yes", branch: "true" },
    { source: "route", target: "no", branch: "false" },
    { source: "no", target: "route", feedback: { maxIterations: 3, exitCondition: "checks pass" } },
    { source: "no", target: "output" },
    { source: "yes", target: "output" }
  ]
};

test("all plugin-authored instructions stay English across presentation locales", async (t) => {
  const { call, tools, registry } = await fixture(t);
  const skill = await readFile(new URL("../skills/deepseek-flow/SKILL.md", import.meta.url), "utf8");
  const prompts = [skill, renderResidentPrompt(), residentCreatorSkill(skill), ...tools.values()];
  for (const language of ["zh", "en"]) {
    const created = await call("flow_create", { language });
    prompts.push(registry.get(created.skillName));
    for (const path of [created.skillPath, created.workflow, ...created.stepFiles]) prompts.push(await readFile(path, "utf8"));
    const branched = await call("flow_create", { ...choice, language });
    prompts.push(await readFile(branched.workflow, "utf8"));
  }
  for (const prompt of prompts) assert.doesNotMatch(JSON.stringify(prompt), /\p{Script=Han}/u);
  assert.match(skill, /flow_list.*first/);
  assert.match(skill, /flow_progress.*step\.content/);
});

test("activation routes without leaking branch bodies, running fetches the live STEP.md", async (t) => {
  const { call, studio } = await fixture(t);
  const created = await call("flow_create", choice);
  const activated = await call("flow_use", { skill: created.skillName });
  const id = created.id;
  assert.doesNotMatch(JSON.stringify(activated), /ACCEPT_ONLY|REJECT_ONLY/);
  assert.doesNotMatch(await readFile(created.skillPath, "utf8"), /ACCEPT_ONLY|REJECT_ONLY/);
  assert.deepEqual((await call("flow_evaluate", { id, values: { input: true } })).activeTargets, ["yes"]);
  const read = await call("flow_read", { id, step_id: "yes" });
  assert.equal(read.step.content, "ACCEPT_ONLY");
  assert.doesNotMatch(JSON.stringify(read), /REJECT_ONLY/);
  assert.equal(await studio.runState("a", id), null);
  await writeFile(read.step.path, "Updated from disk\n");
  const started = await call("flow_progress", { flow_id: id, step_id: "yes", status: "running", expected_revision: 1 });
  assert.equal(started.step.content, "Updated from disk");
  assert.doesNotMatch(JSON.stringify(started), /REJECT_ONLY/);
  await rm(activated.steps.find((step) => step.id === "no").path);
  await assert.rejects(call("flow_progress", { step_id: "no", status: "running" }), /Missing or empty STEP/);
  assert.equal((await studio.runState("a", id)).currentStepId, "yes");
  assert.equal((await call("flow_use", { flow_id: id })).switched, false);
  await assert.rejects(call("flow_use", { flow_id: id }, "b"), /Missing or empty STEP/);
});

test("a missing workflow cannot replace an active skill and fuzzy matches never run", async (t) => {
  const { call } = await fixture(t);
  const a = await call("flow_create", { name: "Release notes" });
  const b = await call("flow_create", { name: "Other" });
  await assert.rejects(call("flow_use", { skill: "Release" }), /not found/);
  await rm(a.workflow);
  await assert.rejects(call("flow_use", { flow_id: a.id }), /Missing or empty WORKFLOW/);
  assert.equal((await call("flow_list")).activeFlowId, b.id);
});

test("parallel progress stays on an active sibling and never counts an unreported step", async (t) => {
  const { call, studio } = await fixture(t);
  const { id } = await call("flow_create", { name: "Parallel", steps: [{ id: "a" }, { id: "b" }],
    connections: ["a", "b"].flatMap((step) => [{ source: "input", target: step }, { source: step, target: "output" }]) });
  await Promise.all(["a", "b"].map((step_id) => call("flow_progress", { step_id, status: "running" })));
  await call("flow_progress", { step_id: "b", status: "done" });
  const { run, activeFlowId } = await studio.liveState("a", id);
  assert.equal(run.currentStepId, "a");
  assert.equal(activeFlowId, id);
  assert.equal(liveProgress((await studio.get("a", id)).nodes, run).resolved, 1);
  assert.equal((await studio.liveState("b", id)).run, null);
});

test("a Studio switch cannot silently redirect implicit progress or feedback", async (t) => {
  const { call, studio } = await fixture(t);
  const a = await call("flow_create", { name: "A" });
  const b = await call("flow_create", { name: "B" });
  await studio.activate({ sessionId: "a", flowId: a.id });
  await assert.rejects(call("flow_progress", { step_id: "input", status: "running" }), /switched.*Studio/);
  await assert.rejects(call("flow_progress", { step_id: "input", status: "running" }), /switched.*Studio/);
  assert.match((await call("flow_list")).activeFlowNotice, /switched.*Studio/);
  assert.equal((await call("flow_list")).activeFlowNotice, undefined);
  assert.equal(await studio.runState("a", a.id), null);
  await studio.activate({ sessionId: "a", flowId: b.id });
  await assert.rejects(call("flow_rsi", { action: "feedback", feedback: "Incorrect" }), /switched.*Studio/);
  assert.equal((await studio.liveState("a", b.id)).rsi.evaluations, 0);
  const edit = await call("flow_read", { id: a.id, view: "edit" });
  await call("flow_put", { flow: edit.flow, expected_revision: edit.revision });
  assert.equal((await call("flow_list")).activeFlowNotice, undefined);
});

test("an edit round trip preserves topology, refreshes discovery and rejects stale reports", async (t) => {
  const { call, studio, registry } = await fixture(t);
  const { id } = await call("flow_create", choice);
  const { flow, revision } = await call("flow_read", { id, view: "edit" });
  const old = await call("flow_progress", { step_id: "yes", status: "running" });
  flow.description = "Use for deliveries with a deadline.";
  flow.nodes.find((node) => node.id === "yes").data.prompt = "Confirm before dispatch.";
  const saved = await call("flow_put", { flow, expected_revision: revision });
  assert.match(registry.get(saved.skillName).description, /deadline/);
  assert.match((await call("flow_use", { flow_id: id })).workflowContent, /Use for deliveries with a deadline/);
  assert.equal(saved.revision, revision + 1);
  assert.deepEqual((await call("flow_read", { id, view: "edit" })).flow.edges, flow.edges);
  assert.equal((await studio.liveState("a", id)).run, null);
  await assert.rejects(call("flow_progress", { step_id: "yes", status: "done", expected_revision: 1 }), /revision changed/);
  await assert.rejects(call("flow_rsi", { passed: true, loss: 0, expected_revision: 1 }), /revision changed/);
  await assert.rejects(call("flow_evaluate", { id, values: { input: true }, expected_revision: 1 }), /revision changed/);
  const fresh = await call("flow_progress", { step_id: "yes", status: "running" });
  assert.notEqual(fresh.run.runId, old.run.runId);
  assert.equal(fresh.step.content, "Confirm before dispatch.");
});

test("discovery includes importable skills without sharing the original documents", async (t) => {
  const { call, host } = await fixture(t);
  const { id, skillName } = await call("flow_create", choice);
  const listing = await call("flow_list", {}, "b");
  assert.deepEqual(listing.flows, []);
  assert.equal(listing.availableSkills[0].skillName, skillName);
  assert.doesNotMatch(JSON.stringify(listing), /REJECT_ONLY|docRoot/);
  const copied = await call("flow_use", { skill: skillName }, "b");
  assert.equal(copied.imported, true);
  assert.notEqual((await host.store.listFlow("a", id)).docRoot, (await host.store.listFlow("b", id)).docRoot);
  const { flow } = await call("flow_read", { id, view: "edit" });
  await call("flow_put", { flow, shared: true });
  const template = (await host.store.shared()).flows[0];
  assert.notEqual(template.docRoot, flow.docRoot);
  const imported = await call("flow_use", { flow_id: id }, "c");
  assert.equal(imported.imported, true);
  assert.notEqual((await host.store.listFlow("c", id)).docRoot, template.docRoot);
});

test("RSI runs once, prepares one candidate, promotes a winner, and rolls back a loser", async (t) => {
  const { call, host, studio, root } = await fixture(t);
  const { id } = await call("flow_create", choice);
  const baseline = await call("flow_rsi", { passed: false, loss: 0.6, note: "Initial run" });
  assert.equal(baseline.decision, "recorded");
  assert.equal(baseline.revision, 1);
  assert.deepEqual(baseline.nextCall, { tool: "flow_read", arguments: { id, view: "edit", expected_revision: 1 } });
  const { flow } = await call("flow_read", { id, view: "edit" });
  flow.workflowContent = "# Candidate two\n\nRequire a deadline.";
  flow.nodes.find((node) => node.id === "yes").data.prompt = "Check the exact deadline.";
  const saved = await call("flow_put", { flow, expected_revision: 1, candidate: true });
  assert.equal(saved.candidate, true);
  assert.equal(saved.revision, 2);
  assert.equal(saved.revisionSource, "rsi");
  assert.equal(saved.nextCall, undefined);
  host.uiState = new UiStateStore(root);
  let live = await studio.liveState("a", id);
  assert.equal(live.rsi.current, "candidate");
  assert.deepEqual(live.rsi.candidate, { revision: 2, baseRevision: 1 });
  assert.equal(live.rsi.accepted.revision, 1);

  const promoted = await call("flow_rsi", { passed: true, loss: 0.2, note: "Checks passed" });
  assert.equal(promoted.decision, "promoted");
  assert.equal(promoted.promoted, true);
  assert.equal(promoted.rolledBack, false);
  assert.equal(promoted.revision, 2);
  assert.equal(promoted.accepted.revision, 2);
  assert.equal(promoted.candidate, null);
  assert.equal(promoted.nextCall.arguments.expected_revision, 2);

  const next = await call("flow_read", { id, view: "edit" });
  next.flow.workflowContent = "# Candidate three\n\nShorter.";
  const third = await call("flow_put", { flow: next.flow, expected_revision: 2, candidate: true });
  assert.equal(third.revision, 3);
  const rejected = await call("flow_rsi", { passed: true, loss: 0.5, note: "Worse" });
  assert.equal(rejected.decision, "rollback");
  assert.equal(rejected.rolledBack, true);
  assert.equal(rejected.revision, 4);
  assert.equal(rejected.evaluatedRevision, 3);
  assert.equal(rejected.accepted.revision, 4);
  const restored = await call("flow_read", { id, view: "edit" });
  assert.match(restored.flow.workflowContent, /Candidate two/);
  assert.equal(restored.flow.revision, 4);
  assert.equal(restored.flow.revisionSource, "rollback");
  live = await studio.liveState("a", id);
  assert.equal(live.rsi.current, "accepted");
  assert.equal(live.rsi.accepted.revision, 4);
  assert.equal(live.rsi.candidate, null);

  const feedback = await call("flow_put", {
    flow: { ...restored.flow, workflowContent: "# Candidate five" },
    expected_revision: 4,
    candidate: true
  });
  assert.equal(feedback.revision, 5);
  const failed = await call("flow_rsi", { action: "feedback", feedback: "Missed the date", loss: 0 });
  assert.equal(failed.decision, "rollback");
  assert.equal(failed.evaluatedRevision, 5);
  assert.equal(failed.revision, 6);
  assert.match(failed.next, /user's feedback/);
  const feedbackLive = await studio.liveState("a", id);
  assert.equal(feedbackLive.rsi.latest.feedback, "Missed the date");
  assert.equal(feedbackLive.rsi.latest.source, "user_feedback");
  assert.equal(feedbackLive.rsi.accepted.revision, 6);
});

test("version previews survive restart, restore as a new revision and remain scoped", async (t) => {
  const { call, studio, root, host } = await fixture(t);
  const { id } = await call("flow_create", { name: "History", steps: ["Work"] });
  const request = { sessionId: "a", flowId: id };
  const { flow } = await call("flow_read", { id, view: "edit" });
  const original = flow.workflowContent;
  flow.workflowContent = "# Revision two";
  await call("flow_put", { flow });
  host.store = new DflowStore(root);
  assert.deepEqual((await studio.versions(request)).map((item) => item.revision), [1]);
  assert.equal((await studio.versions({ ...request, revision: 1 })).workflowContent, original);
  await assert.rejects(studio.versions({ ...request, sessionId: "b" }), /saved Session/);
  await assert.rejects(studio.versions({ ...request, revision: 1, restore: true, expectedRevision: 1 }), /revision changed/);
  const restored = await studio.versions({ ...request, revision: 1, restore: true, expectedRevision: 2 });
  assert.equal(restored.revision, 3);
  assert.equal(restored.workflowContent, original);
  assert.equal((await studio.versions({ ...request, revision: 2 })).workflowContent, "# Revision two");
  for (let i = 0; i < 20; ++i) await studio.put({ ...await studio.get("a", id), workflowContent: `# Edit ${i}` }, "a");
  const history = await studio.versions(request);
  assert.deepEqual(history.map((item) => item.revision), [22, 21, 20, 19, 18, 1]);
  assert.equal(history.at(-1).original, true);
  await assert.rejects(studio.versions({ ...request, revision: 2 }), /no longer available/);
  const pinned = host.store.versionPath("a", restored, 1);
  const bytes = await readFile(pinned, "utf8");
  assert.equal((await readdir(dirname(pinned))).length, 6);
  const r24 = await studio.versions({ ...request, revision: 1, restore: true, expectedRevision: 23 });
  assert.equal(r24.revision, 24);
  assert.equal(r24.workflowContent, original);
  assert.equal(r24.revisionSource, "restore");
  assert.deepEqual((await studio.versions(request)).map((item) => item.revision), [23, 22, 21, 20, 19, 1]);
  const undo = await studio.versions({ ...request, revision: 23, restore: true, expectedRevision: 24 });
  assert.equal(undo.workflowContent, "# Edit 19");
  assert.equal(undo.docRoot, restored.docRoot);
  assert.equal(await readFile(pinned, "utf8"), bytes);
  assert.equal((await readdir(dirname(pinned))).length, 6);
});

test("upgrading a workflow without snapshots pins the earliest recoverable revision", async (t) => {
  const { call, studio, host } = await fixture(t);
  const { id } = await call("flow_create", choice);
  await host.store.updateSession("a", (state) => {
    const flow = state.flows[0];
    delete flow.originalRevision;
    delete flow.createdAt;
    delete flow.revisionSource;
    flow.revision = 9;
    return state;
  });
  for (let i = 0; i < 8; ++i) await studio.put({ ...await studio.get("a", id), description: `Update ${i}` }, "a");
  const request = { sessionId: "a", flowId: id };
  const history = await studio.versions(request);
  assert.deepEqual(history.map((item) => item.revision), [16, 15, 14, 13, 12, 9]);
  assert.equal(history.at(-1).original, true);
  assert.equal((await studio.versions({ ...request, revision: 9, restore: true, expectedRevision: 17 })).description, "");
});

test("new Sessions inherit the latest RSI candidate or restore and remain independent", async (t) => {
  const { call, studio, host } = await fixture(t);
  const { id, skillName } = await call("flow_create", choice);
  const original = await call("flow_use", { skill: skillName }, "b");
  const fail = await call("flow_rsi", { passed: true, loss: 0.4 }, "b");
  assert.equal(fail.decision, "recorded");
  const { flow } = await call(fail.nextCall.tool, fail.nextCall.arguments, "b");
  flow.workflowContent = "# Rewrite in Session B";
  const saved = await call("flow_put", { flow, expected_revision: 1, candidate: true }, "b");
  assert.equal(saved.candidate, true);
  assert.equal(saved.revisionSource, "rsi");
  const latest = await call("flow_use", { skill: skillName }, "c");
  assert.equal(latest.revision, 2);
  assert.match(latest.workflowContent, /Rewrite in Session B/);
  assert.equal((await call("flow_use", { skill: skillName }, "a")).workflowContent, original.workflowContent);
  const c = await host.store.listFlow("c", id);
  const request = { sessionId: "c", flowId: id, revision: 1 };
  assert.equal((await studio.versions(request)).docRoot, c.docRoot);
  await studio.versions({ ...request, restore: true, expectedRevision: 2 });
  const reverted = await call("flow_use", { skill: skillName }, "d");
  assert.equal(reverted.revision, 3);
  assert.equal(reverted.workflowContent, original.workflowContent);
  assert.equal((await call("flow_use", { skill: skillName }, "b")).workflowContent, latest.workflowContent);
  const fork = await studio.versions({ sessionId: "d", flowId: id });
  assert.deepEqual(fork.map((item) => [item.revision, item.source]), [[2, "rsi"], [1, "original"]]);
});

test("new Sessions inherit the RSI baseline and candidate, then roll out independently", async (t) => {
  const { call, studio } = await fixture(t);
  const { id, skillName } = await call("flow_create", choice);
  await call("flow_use", { skill: skillName }, "b");
  const baseline = await call("flow_rsi", { passed: true, loss: 0.4, note: "Baseline" }, "b");
  assert.equal(baseline.decision, "recorded");
  const { flow } = await call("flow_read", { id, view: "edit" }, "b");
  flow.workflowContent = "# Candidate in Session B";
  await call("flow_put", { flow, expected_revision: 1, candidate: true }, "b");

  const inherited = await call("flow_use", { skill: skillName }, "c");
  assert.equal(inherited.revision, 2);
  assert.equal(inherited.imported, true);
  assert.equal(inherited.rsiState.evaluations, 1);
  assert.equal(inherited.rsiState.accepted.revision, 1);
  assert.deepEqual(inherited.rsiState.candidate, { revision: 2, baseRevision: 1 });
  assert.equal((await call("flow_use", { skill: skillName }, "b")).rsiState.candidate.revision, 2);

  const promoted = await call("flow_rsi", { passed: true, loss: 0.2, note: "Candidate wins" }, "c");
  assert.equal(promoted.decision, "promoted");
  assert.equal(promoted.revision, 2);
  const c = await studio.liveState("c", id);
  assert.equal(c.rsi.current, "accepted");
  assert.equal(c.rsi.accepted.revision, 2);
  assert.equal(c.rsi.candidate, null);

  const rolledBack = await call("flow_rsi", { passed: true, loss: 0.6, note: "Candidate loses" }, "b");
  assert.equal(rolledBack.decision, "rollback");
  assert.equal(rolledBack.revision, 3);
  const b = await studio.liveState("b", id);
  assert.equal(b.rsi.accepted.revision, 3);
  assert.equal(b.rsi.candidate, null);
  assert.equal((await studio.liveState("c", id)).rsi.accepted.revision, 2);

  const d = await call("flow_use", { skill: skillName }, "d");
  assert.equal(d.revision, 3);
  assert.equal(d.rsiState.evaluations, 2);
  assert.equal(d.rsiState.accepted.revision, 3);
  assert.equal(d.rsiState.candidate, null);
  assert.equal(d.rsiState.current, "accepted");
});

test("saving unrelated edits preserves disk Markdown and conflicting edits fail cleanly", async (t) => {
  const { call, studio } = await fixture(t);
  const { id } = await call("flow_create", choice);
  const current = await studio.get("a", id);
  const path = join(current.docRoot, current.docs.yes);
  await writeFile(path, "Independent edit\n");
  const merged = await studio.put({ ...current, description: "New trigger" }, "a");
  assert.equal(merged.nodes.find((node) => node.id === "yes").data.prompt, "Independent edit");
  await writeFile(path, "Later edit\n");
  merged.nodes.find((node) => node.id === "yes").data.prompt = "Concurrent change";
  await assert.rejects(studio.put(merged, "a"), /changed on disk/);
  assert.equal(await readFile(path, "utf8"), "Later edit\n");
  assert.equal((await studio.get("a", id)).revision, 2);
});

test("a late conflict rolls back earlier replacements while preserving the external edit", async (t) => {
  const { root } = await fixture(t);
  const files = new FileBatch();
  const paths = ["one.md", "two.md", "three.md"].map((name) => join(root, name));
  await writeFile(paths[0], "one");
  await writeFile(paths[2], "three");
  for (const path of paths) await files.stage(path, "replacement");
  await writeFile(paths[2], "external");
  await assert.rejects(files.commit(), /changed while saving/);
  assert.equal(await readFile(paths[0], "utf8"), "one");
  assert.equal(await readFile(paths[2], "utf8"), "external");
  assert.deepEqual((await readdir(root)).sort(), ["one.md", "three.md"]);
});

test("step aliases cannot overwrite WORKFLOW.md or SKILL.md", async (t) => {
  const { call } = await fixture(t);
  const { id, skillPath } = await call("flow_create", choice);
  const { flow } = await call("flow_read", { id, view: "edit" });
  const original = await readFile(skillPath, "utf8");
  for (const path of ["WORKFLOW.md", "./SKILL.md", "sub/../SKILL.md"]) {
    await assert.rejects(call("flow_put", { flow: { ...flow, docs: { ...flow.docs, yes: path } } }), /must not overwrite/);
  }
  assert.equal(await readFile(skillPath, "utf8"), original);
});

test("a fresh read lets Studio and the agent merge external Markdown without force", async (t) => {
  const { call, studio, host } = await fixture(t);
  const { id, workflow } = await call("flow_create", choice);
  const current = await studio.get("a", id);
  const path = join(current.docRoot, current.docs.yes);
  await writeFile(path, "Version from IDE\n");
  const fresh = await studio.get("a", id);
  fresh.nodes.find((node) => node.id === "yes").data.prompt += " with Studio edits";
  await studio.put(fresh, "a");
  assert.equal(await readFile(path, "utf8"), "Version from IDE with Studio edits\n");
  await writeFile(workflow, "# External workflow\n");
  const { flow } = await call("flow_read", { id, view: "edit" });
  flow.workflowContent += "\n\nFrom the agent.";
  await writeFile(workflow, "# External workflow 2\n");
  await assert.rejects(call("flow_put", { flow }), /changed on disk/);
  const latest = await call("flow_read", { id, view: "edit" });
  latest.flow.workflowContent += "\n\nFrom the agent.";
  await call("flow_put", { flow: latest.flow });
  assert.equal(await readFile(workflow, "utf8"), "# External workflow 2\n\nFrom the agent.\n");
  assert.equal((await host.store.listFlow("a", id)).documentBase, undefined);
});

test("file changes between reconciliation and staging survive a failed save", async (t) => {
  const { root } = await fixture(t);
  const file = join(root, "STEP.md");
  const files = new FileBatch();
  await writeFile(file, "initial");
  assert.equal(await files.observe(file), "initial");
  await writeFile(file, "edit");
  await files.stage(file, "conflicting");
  await assert.rejects(files.commit(), /changed while saving/);
  assert.equal(await readFile(file, "utf8"), "edit");
});

test("distinct imported IDs cannot collide after workspace name normalization", async (t) => {
  const { call, studio } = await fixture(t);
  const { id } = await call("flow_create", choice);
  const { flow } = await call("flow_read", { id, view: "edit" });
  const roots = new Set();
  for (const key of ["a-b", "a/b", "A-B", "a-b" + "x".repeat(55), "a-b" + "x".repeat(56)]) {
    const saved = await studio.put({ ...flow, id: key, docRoot: undefined }, "a");
    assert.ok(!roots.has(saved.docRoot));
    roots.add(saved.docRoot);
  }
});

test("a warm slash menu adds only missing DSF skills from the current user catalog", async () => {
  let binding = { ctx: {} };
  const lexicon = new Map([["/", ["deepseek-flow", "dsf-first"]]]);
  let calls = 0;
  const source = flowSkillSource({
    sessions: { binding: () => binding, subagentAddress: (id) => id === "sub" ? "child" : undefined },
    inputTriggers: { sessionOf: () => ({ lexicon: { getSnapshot: () => lexicon } }) },
    remote: { skills: { async list({ sessionId }) {
      calls++;
      assert.equal(sessionId, "main");
      return { ok: true, value: { skills: ["deepseek-flow", "dsf-first", "other", "dsf-second"].map((name) => ({ name, description: name })) } };
    } } }
  });
  const find = (query = "", sessionId = "main", signal = new AbortController().signal) =>
    source.candidates({ sessionId }, { query, signal });
  assert.deepEqual(await find("", "sub"), []);
  assert.deepEqual(await find("dsf", "main", AbortSignal.abort()), []);
  assert.equal(calls, 0);
  const [candidate] = await find("DSF");
  assert.deepEqual(await find(), [{ name: "dsf-second", description: "dsf-second" }]);
  assert.deepEqual(source.onPick({ candidate }), { text: "/dsf-second " });
  assert.deepEqual(await find("first"), []);
  const pending = find();
  binding = { ctx: {} };
  assert.deepEqual(await pending, []);
  lexicon.get("/").push("dsf-second");
  assert.deepEqual(await find("dsf"), []);
});

test("session catalogs prefer the local copy and global discovery keeps the original", async (t) => {
  const { call, studio, host } = await fixture(t);
  const created = await call("flow_create", { name: "Original" }, "z");
  await call("flow_use", { skill: created.skillName }, "a");
  const local = await studio.get("a", created.id);
  await studio.put({ ...local, description: "Session-specific trigger" }, "a");
  assert.equal((await studio.allFlows("a"))[0].ownerSessionId, "a");
  assert.equal((await studio.allFlows("z"))[0].ownerSessionId, "z");
  assert.equal((await host.store.allFlows())[0].sessionId, "z");
  assert.equal((await call("flow_use", { skill: created.skillName }, "a")).description, "Session-specific trigger");
  assert.equal((await call("flow_use", { skill: created.skillName }, "z")).description, "");
});
