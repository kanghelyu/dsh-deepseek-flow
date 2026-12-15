import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import {
  buildDsfSkillCatalog,
  dsfSkillDescription,
  dsfSkillSlug,
  ensureDsfDisplayName,
  normalizeDsfSlug
} from "../lib/dsf-skills.js";
import { DeepSeekFlowRemoteService, installDsfSkillSync, registerTools } from "../lib/index.js";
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
    agentCtx: null,
    assistResultTtlMs: null,
    assistantTimeoutMs: 10_000
  };
}

function registeredTools(host) {
  const tools = new Map();
  registerTools({ tools: { register: (tool) => tools.set(tool.name, tool) } }, host);
  return tools;
}

function execFor(sessionId) {
  return { agent: { id: sessionId } };
}

test("DSF naming forces a DSF- display name and a lowercase dsf- technical id", () => {
  assert.equal(ensureDsfDisplayName("Video Creator"), "DSF-Video Creator");
  assert.equal(ensureDsfDisplayName("dsf-video creator"), "DSF-video creator");
  assert.equal(ensureDsfDisplayName(""), "DSF-Untitled");
  assert.equal(normalizeDsfSlug("DSF-Video Creator"), "video-creator");
  assert.equal(normalizeDsfSlug("dsf-video_creator"), "video-creator");
  assert.equal(dsfSkillSlug("Video Creator", "flow-abc"), "dsf-video-creator");
  assert.match(dsfSkillSlug("会议记录整理", "flow-abc"), /^dsf-flow-[a-z0-9]+$/);

  const catalog = buildDsfSkillCatalog([
    { id: "flow-b", name: "Video Creator" },
    { id: "flow-a", name: "Video Creator" },
    { id: "flow-c", name: "DSF-Video Creator", skillName: "dsf-video-creator" }
  ]);
  assert.equal(catalog.get("flow-c").skillName, "dsf-video-creator");
  assert.equal(catalog.get("flow-a").displayName, "DSF-Video Creator");
  assert.notEqual(catalog.get("flow-a").skillName, "dsf-video-creator");
  assert.notEqual(catalog.get("flow-a").skillName, catalog.get("flow-b").skillName);
  assert.match(catalog.get("flow-a").skillName, /^dsf-video-creator-/);
});

test("DSF skill descriptions keep the trigger suffix within the catalog description budget", () => {
  const identity = { displayName: "DSF-Long Notes", skillName: "dsf-long-notes" };
  const description = dsfSkillDescription({ language: "en", description: "x".repeat(500) }, identity);
  assert.ok(description.length <= 400);
  assert.match(description, /^DSF-Long Notes — /);
  assert.match(description, /wants a repeatable version of this workflow\.$/);

  const zh = dsfSkillDescription({ language: "zh", description: "长".repeat(500) }, identity);
  assert.ok(zh.length <= 400);
  assert.match(zh, /希望复用重复流程时使用。$/);
});

test("flow_create produces a DSF skill, SKILL.md mapping, and DSF fields in list/read", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-create-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const exec = execFor("session-web");

  const created = await tools.get("flow_create").execute({
    name: "Video Creator",
    description: "Plan, record, and publish a short product video.",
    skill_slug: "video-creator",
    language: "en"
  }, exec);
  assert.equal(created.name, "DSF-Video Creator");
  assert.equal(created.skillDisplayName, "DSF-Video Creator");
  assert.equal(created.skillName, "dsf-video-creator");
  assert.ok(created.skillPath.endsWith("SKILL.md"));

  const skill = await readFile(created.skillPath, "utf8");
  assert.match(skill, /^---\nname: dsf-video-creator\n/m);
  assert.match(skill, /description: "DSF-Video Creator — Plan, record, and publish a short product video\. Use when the user asks for this task, invokes dsf-video-creator or DSF-Video Creator, or wants a repeatable version of this workflow\."/);
  assert.match(skill, /flow_use\(\{"skill": "dsf-video-creator"\}\)/);
  assert.match(skill, /DeepSeek Flow interface/);
  assert.match(skill, /\| # \| Step \| Kind \| Markdown document \|/);
  assert.match(skill, /## Multiple DSF skills in one Session/);
  assert.match(skill, /skillSwitchNotice/);
  assert.match(skill, /action: "feedback"/);

  const read = await tools.get("flow_read").execute({ id: created.id }, exec);
  assert.equal(read.skillName, "dsf-video-creator");
  assert.equal(read.skillDisplayName, "DSF-Video Creator");
  assert.equal(read.skillPath, created.skillPath);
  const docRoot = dirname(created.workflow);
  for (const step of read.steps) {
    const relativePath = relative(docRoot, step.path).replaceAll("\\", "/");
    assert.ok(skill.includes(relativePath), `SKILL.md should map ${relativePath}`);
  }
  assert.match(skill, /WORKFLOW\.md/);

  const listed = await tools.get("flow_list").execute({}, exec);
  assert.equal(listed.flows.find((flow) => flow.id === created.id).skillName, "dsf-video-creator");
  assert.equal(listed.flows.find((flow) => flow.id === created.id).skillDisplayName, "DSF-Video Creator");
  assert.equal(listed.activeFlowNotice, undefined);

  const second = await tools.get("flow_create").execute({
    name: "Video Creator",
    description: "Another video workflow.",
    language: "en"
  }, exec);
  assert.equal(second.skillDisplayName, "DSF-Video Creator");
  assert.notEqual(second.skillName, "dsf-video-creator");
  assert.match(second.skillName, /^dsf-video-creator-/);
});

test("flow_use resolves a DSF skill, imports it, activates it, and lets flow_progress report on it", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-use-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const ownerExec = execFor("session-owner");
  const otherExec = execFor("session-other");

  const created = await tools.get("flow_create").execute({
    name: "Release Notes",
    description: "Turn merged changes into release notes.",
    skill_slug: "release-notes",
    language: "en"
  }, ownerExec);

  const used = await tools.get("flow_use").execute({ skill: "DSF-Release Notes" }, otherExec);
  assert.equal(used.ok, true);
  assert.equal(used.activeFlowId, created.id);
  assert.equal(used.previousFlowId, null);
  assert.equal(used.switched, false);
  assert.equal(used.skillSwitchNotice, undefined);
  assert.equal(used.skillName, "dsf-release-notes");
  assert.equal(used.imported, true);
  assert.equal((await host.store.session("session-other")).activeFlowId, created.id);
  assert.ok(await host.store.listFlow("session-other", created.id));
  assert.ok(used.steps.length > 0);
  assert.equal((await tools.get("flow_list").execute({}, otherExec)).activeFlowNotice, undefined);

  const byTechnical = await tools.get("flow_use").execute({ skill: "dsf-release-notes" }, otherExec);
  assert.equal(byTechnical.activeFlowId, created.id);

  const step = used.steps.find((entry) => entry.kind === "agent");
  assert.ok(step);
  const progress = await tools.get("flow_progress").execute({
    step_id: step.id,
    status: "running",
    note: "working"
  }, otherExec);
  assert.equal(progress.ok, true);
  const run = await host.uiState.getFlowRun("session-other", created.id);
  assert.equal(run.steps[step.id].status, "running");
});

test("DSF runtime registrations stay in sync on create, rename, and delete", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-sync-"));
  const host = createHost(root);
  const registered = new Map();
  const disposed = [];
  installDsfSkillSync(host);
  host.skills = {
    register(skill) {
      registered.set(skill.name, skill);
      return () => {
        disposed.push(skill.name);
        if (registered.get(skill.name) === skill) registered.delete(skill.name);
      };
    }
  };
  const tools = registeredTools(host);
  const exec = execFor("session-web");

  const created = await tools.get("flow_create").execute({
    name: "Research Brief",
    description: "Produce a bounded research brief.",
    skill_slug: "research-brief",
    language: "en"
  }, exec);
  assert.equal(registered.get("dsf-research-brief")?.metadata?.flowId, created.id);
  assert.match(registered.get("dsf-research-brief").content, /flow_use/);

  const stored = await host.store.listFlow("session-web", created.id);
  const renamed = {
    ...stored,
    name: "Research Memo",
    skillSlug: "research-memo",
    revision: stored.revision
  };
  const put = await tools.get("flow_put").execute({ flow: JSON.stringify(renamed) }, exec);
  assert.equal(put.ok, true);
  assert.equal(put.skillName, "dsf-research-memo");
  assert.ok(disposed.includes("dsf-research-brief"));
  assert.equal(registered.has("dsf-research-brief"), false);
  assert.equal(registered.get("dsf-research-memo")?.metadata?.flowId, created.id);
  assert.match(registered.get("dsf-research-memo").content, /DSF-Research Memo/);

  await tools.get("flow_delete").execute({ id: created.id }, exec);
  assert.ok(disposed.includes("dsf-research-memo"));
  assert.equal(registered.has("dsf-research-memo"), false);
});

test("DSF sync backfills SKILL.md for legacy flows and registers their DSF identity", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-legacy-"));
  const host = createHost(root);
  const registered = new Map();
  installDsfSkillSync(host);
  host.skills = {
    register(skill) {
      registered.set(skill.name, skill);
      return () => {
        if (registered.get(skill.name) === skill) registered.delete(skill.name);
      };
    }
  };
  const tools = registeredTools(host);
  const exec = execFor("session-web");

  const created = await tools.get("flow_create").execute({
    name: "Legacy Notes",
    description: "Legacy flow saved before DSF naming existed.",
    language: "en"
  }, exec);
  await host.store.updateSession("session-web", (state) => ({
    ...state,
    flows: state.flows.map((flow) => flow.id === created.id
      ? { ...flow, name: "Legacy Notes", skillName: undefined, skillSlug: undefined }
      : flow)
  }));
  await rm(created.skillPath);
  await host.syncDsfSkills();

  const skill = await readFile(created.skillPath, "utf8");
  assert.match(skill, /^---\nname: dsf-legacy-notes\n/m);
  assert.match(skill, /description: "DSF-Legacy Notes — Legacy flow saved before DSF naming existed\. Use when the user asks for this task, invokes dsf-legacy-notes or DSF-Legacy Notes, or wants a repeatable version of this workflow\."/);
  assert.equal(registered.get("dsf-legacy-notes")?.metadata?.flowId, created.id);
  assert.match(registered.get("dsf-legacy-notes").content, /DSF-Legacy Notes/);
});

test("remote list, history and revisions expose derived DSF identity for legacy flows", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-remote-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const exec = execFor("session-api");

  const created = await tools.get("flow_create").execute({
    name: "Legacy API",
    description: "Flow persisted before DSF identity fields existed.",
    language: "en"
  }, exec);
  await host.store.updateSession("session-api", (state) => ({
    ...state,
    flows: state.flows.map((flow) => flow.id === created.id
      ? { ...flow, name: "Legacy API", skillName: undefined, skillSlug: undefined }
      : flow)
  }));

  const service = Object.create(DeepSeekFlowRemoteService.prototype);
  service.host = host;
  for (const items of [
    await service.list("session-api"),
    await service.allFlows("session-api"),
    await service.revisions("session-api")
  ]) {
    const entry = items.find((flow) => flow.id === created.id);
    assert.equal(entry.skillName, "dsf-legacy-api");
    assert.equal(entry.skillDisplayName, "DSF-Legacy API");
  }
});

test("flow_use switches the Studio graph when a Session moves between two DSF skills", async () => {
  const root = await mkdtemp(join(tmpdir(), "dflow-dsf-switch-"));
  const host = createHost(root);
  const tools = registeredTools(host);
  const exec = execFor("session-multi");

  const notes = await tools.get("flow_create").execute({
    name: "Release Notes",
    description: "Turn merged changes into release notes.",
    skill_slug: "release-notes",
    language: "en"
  }, exec);
  const video = await tools.get("flow_create").execute({
    name: "Video Creator",
    description: "Plan and publish a short video.",
    skill_slug: "video-creator",
    language: "en"
  }, exec);
  assert.equal((await host.store.session("session-multi")).activeFlowId, video.id);

  const switched = await tools.get("flow_use").execute({ skill: "dsf-release-notes" }, exec);
  assert.equal(switched.activeFlowId, notes.id);
  assert.equal(switched.previousFlowId, video.id);
  assert.equal(switched.switched, true);
  assert.match(switched.skillSwitchNotice, /switched the active workflow/);
  assert.match(switched.skillSwitchNotice, /DSF-Release Notes/);
  assert.equal(switched.activeFlowNotice, undefined);
  assert.equal((await tools.get("flow_list").execute({}, exec)).activeFlowNotice, undefined);

  const again = await tools.get("flow_use").execute({ skill: "DSF-Release Notes" }, exec);
  assert.equal(again.activeFlowId, notes.id);
  assert.equal(again.previousFlowId, notes.id);
  assert.equal(again.switched, false);
  assert.equal(again.skillSwitchNotice, undefined);

  const back = await tools.get("flow_use").execute({ skill: "dsf-video-creator" }, exec);
  assert.equal(back.activeFlowId, video.id);
  assert.equal(back.previousFlowId, notes.id);
  assert.equal(back.switched, true);
  assert.match(back.skillSwitchNotice, /DSF-Video Creator/);
  assert.equal((await host.store.session("session-multi")).activeFlowId, video.id);
});
