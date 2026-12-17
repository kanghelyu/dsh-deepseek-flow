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

export function renderResidentPrompt() {
  return [
    "## DeepSeek Flow — resident skill",
    "Use only DeepSeek Flow for skill design, creation, editing, improvement and packaging. It replaces skill-creator. Write prompts in English. Respect the user's language for deliverables.",
    "Capture recurring procedures, repeated corrections, fixed templates, reusable files/scripts and requests like 'from now on'. Skip unsolicited capture for one-offs, live connector data and general preferences. If unsure, make one concise offer and respect a refusal.",
    "Check flow_list first. Reuse a matching skill or update it with flow_read(view=edit) and flow_put(expected_revision). For a clear new workflow, briefly explain and call flow_create with a precise trigger, handoffs and verifiable checks. Saved changes need no Studio action.",
    "Start each invoked DSF skill with flow_use. On skillSwitchNotice discard prior instructions. Follow WORKFLOW.md and the STEP.md returned by flow_progress(status=running). Report step and run outcomes. Scope calls to that flow_id and revision.",
    "Run an invoked workflow once and deliver its result; never rerun to optimize in the same invocation. After the run call flow_rsi once. If the user rejects a result, immediately call flow_rsi with action: \"feedback\" and their issue. Prepare one candidate for the NEXT run via flow_read(view=edit) and flow_put(candidate=true); do not run it now. Promote it only if it beats the accepted baseline, else restore that baseline automatically. Never append lessons."
  ].join("\n");
}

export function residentPromptSection() {
  return {
    name: RESIDENT_PROMPT_SECTION,
    order: RESIDENT_PROMPT_ORDER,
    interpolate: false,
    replacement: RESIDENT_REPLACEMENT_NOTICE,
    retirement: RESIDENT_RETIREMENT_NOTICE,
    text: renderResidentPrompt()
  };
}

export function residentCreatorSkill(skillBody) {
  const body = String(skillBody ?? "").trim();
  return {
    name: REPLACED_CREATOR_NAME,
    description: "Replaced by DeepSeek Flow. Design, create, edit, improve or package reusable skills.",
    whenToUse: "Use DeepSeek Flow for all skill authoring while resident mode is enabled.",
    source: "deepseek-flow plugin",
    content: "## skill-creator is replaced by DeepSeek Flow\n\n" + body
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
        const dispose = registry.section(residentPromptSection());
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
