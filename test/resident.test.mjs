import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DflowStore } from "../lib/dflow-store.js";
import { DeepSeekFlowRemoteService } from "../lib/index.js";
import {
  RESIDENT_PROMPT_ORDER,
  RESIDENT_PROMPT_SECTION,
  RESIDENT_SKILL_NAME,
  installResidentController,
  normalizeResidentSetting,
  residentCreatorSkill,
  residentPromptSection,
  renderResidentPrompt
} from "../lib/resident.js";

function fakeSystemPrompt() {
  const sections = new Map();
  const calls = [];
  return {
    sections,
    calls,
    section(section) {
      calls.push(section);
      sections.set(section.name, section);
      return () => {
        if (sections.get(section.name) === section) sections.delete(section.name);
      };
    }
  };
}

function fakeSkills() {
  const skills = new Map();
  const disposed = [];
  return {
    skills,
    disposed,
    register(skill) {
      skills.set(skill.name, skill);
      return () => {
        disposed.push(skill.name);
        if (skills.get(skill.name) === skill) skills.delete(skill.name);
      };
    }
  };
}

test("resident settings persist as null/true/false without losing other fields", async () => {
  const store = new DflowStore(await mkdtemp(join(tmpdir(), "dflow-resident-settings-")));
  assert.deepEqual(await store.readSettings(), {});
  assert.equal(normalizeResidentSetting(undefined), null);
  assert.equal(normalizeResidentSetting("true"), null);
  assert.equal(normalizeResidentSetting(false), false);

  await store.updateSettings((settings) => ({ ...settings, other: 1, resident: true }));
  assert.deepEqual(await store.readSettings(), { other: 1, resident: true });
  await store.updateSettings((settings) => ({ ...settings, resident: false }));
  assert.deepEqual(await store.readSettings(), { other: 1, resident: false });
});

test("resident settings fall back to defaults when settings.json is malformed", async () => {
  const dir = await mkdtemp(join(tmpdir(), "deepseek-flow-resident-corrupt-"));
  const store = new DflowStore(dir);
  await writeFile(join(dir, "settings.json"), "{broken", "utf8");
  assert.deepEqual(await store.readSettings(), {});
});

test("resident prompt and creator skill carry the always-on replacement policy", () => {
  const prompt = renderResidentPrompt("## Body\n\nUse flow_create.");
  assert.match(prompt, /always active for every model step/);
  assert.match(prompt, /completely replaces the built-in skill creator/);
  assert.match(prompt, /only DeepSeek Flow/);
  assert.match(prompt, /flow_use/);
  assert.match(prompt, /Use flow_create\./);
  assert.match(prompt, /Proactive skill capture/);
  assert.match(prompt, /from now on/);
  assert.match(prompt, /one concise offer/);
  assert.match(prompt, /Multiple DSF skills in one Session/);
  assert.match(prompt, /skillSwitchNotice/);
  assert.match(prompt, /User feedback drives RSI/);
  assert.match(prompt, /action: "feedback"/);

  const section = residentPromptSection("body");
  assert.equal(section.name, RESIDENT_PROMPT_SECTION);
  assert.equal(section.order, RESIDENT_PROMPT_ORDER);
  assert.equal(section.interpolate, false);
  assert.ok(section.replacement);
  assert.ok(section.retirement);

  const creator = residentCreatorSkill("body");
  assert.equal(creator.name, "skill-creator");
  assert.equal(creator.source, "deepseek-flow plugin");
  assert.match(creator.description, /Replaced by DeepSeek Flow/);
  assert.match(creator.description, /repeated, corrected, or fixed multi-step workflow/);
  assert.match(creator.content, /replaced by DeepSeek Flow/);
  assert.match(creator.content, /flow_create/);
  assert.match(creator.content, /action: "feedback"/);
  assert.match(creator.content, /body/);
});

test("resident controller registers one prompt section and skill-creator alias, then disposes cleanly", async () => {
  const host = { residentEnabled: null, systemPrompt: null, skills: null };
  const prompt = fakeSystemPrompt();
  const skills = fakeSkills();
  installResidentController(host, "## Body\n\nflow_create");
  host.systemPrompt = prompt;
  host.skills = skills;

  await host.syncResidentSkill();
  assert.equal(prompt.sections.size, 0);
  assert.equal(skills.skills.size, 0);

  host.residentEnabled = true;
  await host.syncResidentSkill();
  await host.syncResidentSkill();
  assert.equal(prompt.calls.length, 1);
  assert.equal(prompt.sections.has(RESIDENT_PROMPT_SECTION), true);
  assert.match(prompt.sections.get(RESIDENT_PROMPT_SECTION).text, /flow_create/);
  assert.equal(skills.skills.has("skill-creator"), true);
  assert.match(skills.skills.get("skill-creator").content, /DeepSeek Flow/);

  // 服务实例被替换：旧注册被释放，并在新 registry 上重新注册一次。
  const nextPrompt = fakeSystemPrompt();
  const nextSkills = fakeSkills();
  host.systemPrompt = nextPrompt;
  host.skills = nextSkills;
  await host.syncResidentSkill();
  assert.equal(prompt.sections.size, 0);
  assert.equal(skills.skills.size, 0);
  assert.equal(nextPrompt.sections.size, 1);
  assert.equal(nextSkills.skills.size, 1);

  // 服务晚绑定/先释放：仍保持恰好一次注册。
  host.systemPrompt = null;
  await host.syncResidentSkill();
  assert.equal(nextPrompt.sections.size, 0);
  assert.equal(nextSkills.skills.has("skill-creator"), true);
  host.systemPrompt = nextPrompt;
  await host.syncResidentSkill();
  assert.equal(nextPrompt.calls.length, 2);

  host.residentEnabled = false;
  await host.syncResidentSkill();
  assert.equal(nextPrompt.sections.size, 0);
  assert.equal(nextSkills.skills.size, 0);
  assert.ok(nextSkills.disposed.includes("skill-creator"));

  host.residentEnabled = true;
  await host.syncResidentSkill();
  assert.equal(nextPrompt.sections.size, 1);
  assert.equal(nextSkills.skills.size, 1);
  host.disposeResidentPrompt();
  host.disposeResidentCreator();
  assert.equal(nextPrompt.sections.size, 0);
  assert.equal(nextSkills.skills.size, 0);
});

test("resident remote methods persist the choice and sync immediately", async () => {
  const store = new DflowStore(await mkdtemp(join(tmpdir(), "dflow-resident-remote-")));
  const host = { store, residentEnabled: null, systemPrompt: null, skills: null };
  const prompt = fakeSystemPrompt();
  const skills = fakeSkills();
  host.systemPrompt = prompt;
  host.skills = skills;
  installResidentController(host, "## Body\n\nflow_create");
  const service = Object.create(DeepSeekFlowRemoteService.prototype);
  service.host = host;

  assert.deepEqual(await service.resident(), {
    enabled: null,
    active: false,
    replaces: "skill-creator",
    skillName: RESIDENT_SKILL_NAME
  });

  await assert.rejects(() => service.setResident({ enabled: "yes" }), /boolean enabled/);
  assert.deepEqual(await store.readSettings(), {});

  const enabled = await service.setResident({ enabled: true });
  assert.equal(enabled.ok, true);
  assert.equal(enabled.active, true);
  assert.equal(enabled.replaces, "skill-creator");
  assert.equal((await store.readSettings()).resident, true);
  assert.equal(prompt.sections.has(RESIDENT_PROMPT_SECTION), true);
  assert.equal(skills.skills.has("skill-creator"), true);
  assert.equal((await service.resident()).enabled, true);

  const disabled = await service.setResident({ enabled: false });
  assert.equal(disabled.ok, true);
  assert.equal(disabled.active, false);
  assert.equal((await store.readSettings()).resident, false);
  assert.equal(prompt.sections.size, 0);
  assert.equal(skills.skills.size, 0);
});
