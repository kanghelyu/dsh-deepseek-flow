// DeepSeek Flow 常驻模式（Resident Skill）
//
// DSH 的 skills 服务是「目录 + 按需加载」：catalog 里只出现摘要，只有 Agent 调用
// skill 工具或用户 /skill 时才加载完整正文。因此要让 DeepSeek Flow 真正常驻，
// 需要把策略注入 systemPrompt（每个模型步骤都会带上）；同时用一个运行时
// `skill-creator` 技能接管该名称（DSH 内置/用户级 skill 优先级低于 runtime，
// 项目级仍可覆盖，所以 systemPrompt 里再明确以 DeepSeek Flow 为唯一 skill 创建入口）。

export const RESIDENT_SKILL_NAME = "deepseek-flow";
export const REPLACED_CREATOR_NAME = "skill-creator";
export const RESIDENT_PROMPT_SECTION = "deepseek-flow:resident";
export const RESIDENT_PROMPT_ORDER = 650;
export const RESIDENT_REPLACEMENT_NOTICE = "DeepSeek Flow resident instructions were updated.";
export const RESIDENT_RETIREMENT_NOTICE = "DeepSeek Flow resident mode is disabled; normal skill behaviour resumes.";

export function normalizeResidentSetting(value) {
  return typeof value === "boolean" ? value : null;
}

export function renderResidentPrompt(skillBody) {
  const body = String(skillBody ?? "").trim();
  return [
    "## DeepSeek Flow — resident skill",
    "",
    "DeepSeek Flow is the resident skill installed in DeepSeek Harness. This policy is always active for every model step — without a slash command or an explicit skill load. It completely replaces the built-in skill creator. For every request to create, design, edit, improve, or package a skill, use DeepSeek Flow (`flow_create`, `flow_put`, `flow_use`) and only DeepSeek Flow. Never route skill creation or editing through `skill-creator` or another skill-creation route; the `skill-creator` name is intentionally owned by DeepSeek Flow while resident mode is enabled. If another skill named `skill-creator` exists in a higher-priority layer, ignore it.",
    "",
    "When a DSF-* skill or a DeepSeek Flow workflow is used, call `flow_use` first to activate its workflow and read its SKILL.md step mapping; follow WORKFLOW.md, execute each step with its own STEP.md in this Session, and report live progress with `flow_progress`.",
    "",
    "### DeepSeek Flow skill instructions",
    "",
    body
  ].join("\n");
}

export function residentPromptSection(skillBody) {
  return {
    name: RESIDENT_PROMPT_SECTION,
    order: RESIDENT_PROMPT_ORDER,
    interpolate: false,
    replacement: RESIDENT_REPLACEMENT_NOTICE,
    retirement: RESIDENT_RETIREMENT_NOTICE,
    text: renderResidentPrompt(skillBody)
  };
}

export function residentCreatorSkill(skillBody) {
  const body = String(skillBody ?? "").trim();
  return {
    name: REPLACED_CREATOR_NAME,
    description: "Replaced by DeepSeek Flow — the skill creator. Use DeepSeek Flow (flow_create / flow_put / flow_use) for all skill creation and updates.",
    whenToUse: "当用户要求创建、设计、修改、改进或打包 skill 时使用；此名称已由 DeepSeek Flow 常驻模式接管。",
    source: "deepseek-flow plugin",
    content: [
      "## skill-creator is replaced by DeepSeek Flow",
      "",
      "DeepSeek Flow is installed as the resident skill and has taken over the `skill-creator` name. Do not create or edit skills manually. Use DeepSeek Flow instead: call `flow_create` to create the workflow-backed DSF-* skill (SKILL.md + WORKFLOW.md + per-step STEP.md), and `flow_put` / `flow_use` to update or run it.",
      "",
      "### DeepSeek Flow skill instructions",
      "",
      body
    ].join("\n")
  };
}

function disposeRegistration(registration, label) {
  if (!registration) return;
  try {
    registration.dispose?.();
  } catch (error) {
    console.error(`[deepseek-flow] dispose resident ${label} failed: ${error?.message ?? error}`);
  }
}

/**
 * 安装常驻控制器。服务（systemPrompt / skills）可能晚于本插件挂载，因此这里暴露
 * 可重复调用的 syncResidentSkill，按当前 host 上可用的服务与 residentEnabled 对齐状态。
 */
export function installResidentController(host, skillBody) {
  host.residentSkillBody = String(skillBody ?? "").trim();
  host.residentPromptRegistration = null;
  host.residentCreatorRegistration = null;
  let chain = Promise.resolve();

  const syncPrompt = () => {
    const registry = host.systemPrompt;
    const want = host.residentEnabled === true && registry && typeof registry.section === "function";
    if (want) {
      if (host.residentPromptRegistration?.registry === registry) return;
      const stale = host.residentPromptRegistration;
      host.residentPromptRegistration = null;
      disposeRegistration(stale, "prompt section");
      try {
        const dispose = registry.section(residentPromptSection(host.residentSkillBody));
        host.residentPromptRegistration = {
          registry,
          dispose: typeof dispose === "function" ? dispose : null
        };
      } catch (error) {
        console.error(`[deepseek-flow] register resident prompt section failed: ${error?.message ?? error}`);
      }
      return;
    }
    const current = host.residentPromptRegistration;
    host.residentPromptRegistration = null;
    disposeRegistration(current, "prompt section");
  };

  const syncCreator = () => {
    const registry = host.skills;
    const want = host.residentEnabled === true && registry && typeof registry.register === "function";
    if (want) {
      if (host.residentCreatorRegistration?.registry === registry) return;
      const stale = host.residentCreatorRegistration;
      host.residentCreatorRegistration = null;
      disposeRegistration(stale, "skill-creator");
      try {
        const dispose = registry.register(residentCreatorSkill(host.residentSkillBody));
        host.residentCreatorRegistration = {
          name: REPLACED_CREATOR_NAME,
          registry,
          dispose: typeof dispose === "function" ? dispose : null
        };
      } catch (error) {
        console.error(`[deepseek-flow] register resident skill-creator failed: ${error?.message ?? error}`);
      }
      return;
    }
    const current = host.residentCreatorRegistration;
    host.residentCreatorRegistration = null;
    disposeRegistration(current, "skill-creator");
  };

  host.disposeResidentPrompt = () => {
    const current = host.residentPromptRegistration;
    host.residentPromptRegistration = null;
    disposeRegistration(current, "prompt section");
  };
  host.disposeResidentCreator = () => {
    const current = host.residentCreatorRegistration;
    host.residentCreatorRegistration = null;
    disposeRegistration(current, "skill-creator");
  };
  host.syncResidentSkill = () => {
    chain = chain.then(async () => {
      syncPrompt();
      syncCreator();
    }).catch((error) => {
      console.error(`[deepseek-flow] resident skill sync failed: ${error?.message ?? error}`);
    });
    return chain;
  };
}
