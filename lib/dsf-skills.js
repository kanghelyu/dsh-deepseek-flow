// DeepSeek Flow Skills (DSF-*)
// Every workflow created by DeepSeek Flow is also exposed as a real DSH skill.
// The display name is `DSF-<Name>`; DSH skill registry names must be lowercase
// kebab-case, so the technical skill name is `dsf-<slug>`.

import { join } from "node:path";
import { orderedNodeIds } from "./document-workflow.js";

export const DSF_DISPLAY_PREFIX = "DSF-";
export const DSF_SKILL_PREFIX = "dsf-";
const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function ensureDsfDisplayName(name) {
  const raw = String(name ?? "").trim();
  if (!raw) return `${DSF_DISPLAY_PREFIX}Untitled`;
  if (/^dsf-/i.test(raw)) {
    const rest = raw.slice(4).trim();
    return `${DSF_DISPLAY_PREFIX}${rest || "Untitled"}`;
  }
  return `${DSF_DISPLAY_PREFIX}${raw}`;
}

function shortHash(value) {
  let hash = 2166136261;
  for (const char of String(value ?? "")) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(36).slice(0, 5).padStart(4, "0");
}

export function normalizeDsfSlug(value) {
  const slug = String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
  if (!slug) return "";
  const withoutPrefix = slug.startsWith(DSF_SKILL_PREFIX) ? slug.slice(DSF_SKILL_PREFIX.length) : slug;
  return withoutPrefix.replace(/^-+|-+$/g, "");
}

export function dsfSkillSlug(name, flowId, requestedSlug) {
  const explicit = normalizeDsfSlug(requestedSlug);
  const display = ensureDsfDisplayName(name).slice(DSF_DISPLAY_PREFIX.length);
  const derived = normalizeDsfSlug(display) || `flow-${shortHash(flowId)}`;
  return `${DSF_SKILL_PREFIX}${explicit || derived}`;
}

export function uniqueDsfSkillName(desired, taken) {
  let name = desired;
  if (!SKILL_NAME_PATTERN.test(name) || !name.startsWith(DSF_SKILL_PREFIX)) {
    name = `${DSF_SKILL_PREFIX}flow`;
  }
  if (!taken.has(name)) return name;
  const suffix = shortHash(`${name}:${taken.size}`);
  let candidate = `${name}-${suffix}`;
  let index = 2;
  while (taken.has(candidate)) candidate = `${name}-${suffix}-${index++}`;
  return candidate;
}

/**
 * Stable DSF identities for a collection of flows. Persisted skillName values
 * win unless invalid or duplicated; missing names derive from DSF- name or slug.
 */
export function buildDsfSkillCatalog(flows) {
  const sorted = [...(flows ?? [])].filter((flow) => flow && typeof flow.id === "string").sort((a, b) => a.id.localeCompare(b.id));
  const taken = new Set();
  const identities = new Map();
  for (const flow of sorted) {
    const displayName = ensureDsfDisplayName(flow.name ?? flow.id);
    const persisted = typeof flow.skillName === "string" && SKILL_NAME_PATTERN.test(flow.skillName) && flow.skillName.startsWith(DSF_SKILL_PREFIX)
      ? flow.skillName
      : "";
    if (persisted && !taken.has(persisted)) {
      identities.set(flow.id, { displayName, skillName: persisted });
      taken.add(persisted);
    }
  }
  for (const flow of sorted) {
    if (identities.has(flow.id)) continue;
    const displayName = ensureDsfDisplayName(flow.name ?? flow.id);
    const skillName = uniqueDsfSkillName(dsfSkillSlug(displayName, flow.id, flow.skillSlug), taken);
    identities.set(flow.id, { displayName, skillName });
    taken.add(skillName);
  }
  return identities;
}

function quoteYaml(value) {
  return JSON.stringify(String(value ?? ""));
}

function relativeDocPath(flow, relativePath) {
  return String(relativePath ?? "").replaceAll("\\", "/");
}

export function dsfSkillDescription(flow, identity) {
  const fallback = flow.language === "en"
    ? `DeepSeek Flow skill ${identity.displayName}`
    : `DeepSeek Flow 技能 ${identity.displayName}`;
  const detail = String(flow.description ?? "").trim() || fallback;
  const trigger = flow.language === "en"
    ? ` Use when the user asks for this task, invokes ${identity.skillName} or ${identity.displayName}, or wants a repeatable version of this workflow.`
    : ` 当用户要做这类任务、调用 ${identity.skillName} 或 ${identity.displayName}，或希望复用重复流程时使用。`;
  const prefix = `${identity.displayName} — `;
  const room = 400 - prefix.length - trigger.length;
  if (room < 12) return `${prefix}${trigger}`.slice(0, 400);
  const body = detail.length > room
    ? `${detail.slice(0, room - 1).trimEnd()}…`
    : detail;
  return `${prefix}${body}${trigger}`;
}

export function renderDsfSkillBody(flow, identity) {
  const en = flow.language === "en";
  const order = orderedNodeIds(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const rows = order.map((nodeId, index) => {
    const node = nodeById.get(nodeId);
    const label = String(node?.data?.label ?? nodeId).replaceAll("|", "\\|");
    const kind = node?.kind ?? "agent";
    const doc = relativeDocPath(flow, flow.docs?.[nodeId] ?? "");
    return `| ${index + 1} | ${label} | \`${kind}\` | \`${doc}\` |`;
  });
  const workflowRel = relativeDocPath(flow, flow.workflowDoc ?? "WORKFLOW.md");
  const root = flow.docRoot ?? "";
  const rsi = flow.rsi ?? {};
  const lines = en
    ? [
        `# ${identity.displayName}`,
        "",
        `This is a DeepSeek Flow Skill (\`${identity.skillName}\`). Its workflow graph, step documents, and live run progress are shown in the DeepSeek Flow window.`,
        "",
        "## First action (required)",
        "Before answering, reading any document, or executing a step, call:",
        "`flow_use({\"skill\": \"" + identity.skillName + "\"})`",
        "This activates the workflow and makes DeepSeek Flow display its graph. Every `flow_progress` call then lights up or flashes the matching node.",
        "",
        "## Multiple DSF skills in one Session",
        "- Every DSF skill the user invokes starts with its own `flow_use`. If another DSF skill was active, `flow_use` switches the Studio graph to this Skill and returns `skillSwitchNotice`; discard the previous workflow's instructions and STEP.md contents, then read this workflow's documents.",
        "- If the user rejects the result or asks for changes because it missed their intent, immediately call `flow_rsi` with `action: \"feedback\"` and the user's feedback; this records a failed evaluation (loss defaults to 1) and forces the iterate / full-rewrite decision.",
        "",
        "## Workflow documents",
        `- Flow ID: \`${flow.id}\``,
        `- Display name: \`${identity.displayName}\``,
        `- Workflow entry: \`${workflowRel}\``,
        `- Resource root: \`${root}\``,
        `- Benchmark gate: ${rsi.benchmark ?? ""}`,
        `- Loss: ${rsi.loss ?? "1 - pass rate"} (target <= ${rsi.target ?? 0}, window ${rsi.window ?? 2})`,
        "",
        "| # | Step | Kind | Markdown document |",
        "| --- | --- | --- | --- |",
        ...rows,
        "",
        "## DeepSeek Flow interface",
        "1. `flow_use` — activate this skill's flow (first action).",
        "2. `flow_read` with the flow ID — read WORKFLOW.md and the step documents.",
        "3. Execute the steps in the current Session by reading each step's own Markdown document. Do not merge step bodies into this SKILL.md or execute from memory.",
        "4. Use `flow_progress(step_id, status=running)` when starting a step and `done|failed|skipped` when it ends; use `flow_progress(status=completed|cancelled|failed)` for the whole run. `status=reset` clears the graph.",
        "5. After the run, score the benchmark gate and call `flow_rsi` with the finite `loss`, boolean `passed`, and a one-line `note`; follow its decision.",
        "6. `flow_evaluate` / `logicContract` governs deterministic Boolean gates.",
        "",
        "DeepSeek Flow does not execute Agent steps itself; this Session executes them and reports progress through the interface above."
      ]
    : [
        `# ${identity.displayName}`,
        "",
        `这是由 DeepSeek Flow 创建的 Skill（\`${identity.skillName}\`）。它的工作流图、每一步的 Markdown 文档以及实时运行进度，都在 DeepSeek Flow 窗口中显示。`,
        "",
        "## 第一步（必须调用）",
        "在回答、读取任何文档或执行任何步骤之前，先调用：",
        "`flow_use({\"skill\": \"" + identity.skillName + "\"})`",
        "它会激活这个工作流，让 DeepSeek Flow 窗口显示对应流程图；随后每次调用 `flow_progress`，对应节点就会闪烁或点亮。",
        "",
        "## 同一 Session 中的使用规则",
        "- 用户每调用一个 DSF Skill，都必须先用自己的名称调用 `flow_use`。如果此前激活的是另一个 DSF Skill，`flow_use` 会把 Studio 流程图切换到本 Skill 并返回 `skillSwitchNotice`；此时丢弃上一个工作流的指令与 STEP.md 内容，重新阅读本工作流的文档。",
        "- 如果用户否定结果，或指出结果遗漏了意图、效果不好，立即调用 `flow_rsi`，传 `action: \"feedback\"` 和用户反馈原文；这会记录一次失败评估（loss 默认 1），并强制进入 iterate / 全量重写决策。",
        "",
        "## 工作流与步骤文档",
        `- 工作流 ID：\`${flow.id}\``,
        `- 展示名称：\`${identity.displayName}\``,
        `- 工作流入口：\`${workflowRel}\``,
        `- 资源根目录：\`${root}\``,
        `- 基准门：${rsi.benchmark ?? ""}`,
        `- 损失：${rsi.loss ?? "1 - pass rate"}（目标 ≤ ${rsi.target ?? 0}，窗口 ${rsi.window ?? 2}）`,
        "",
        "| 顺序 | 步骤 | 类型 | Markdown 文档 |",
        "| --- | --- | --- | --- |",
        ...rows,
        "",
        "## 内置 DeepSeek Flow 接口",
        "1. `flow_use` —— 激活本 Skill 对应的工作流（必须最先调用）。",
        "2. `flow_read`（传入工作流 ID）—— 读取 WORKFLOW.md 和每一步的 STEP 文档。",
        "3. 在当前 Session 中按步骤执行；每一步都以它自己的 Markdown 文档为准，不要把步骤正文合并进本 SKILL.md，也不要凭记忆执行。",
        "4. 步骤开始时调用 `flow_progress(step_id, status=running)`，结束时调用 `done|failed|skipped`；整次运行结束时调用 `flow_progress(status=completed|cancelled|failed)`；`status=reset` 清除图上进度。",
        "5. 跑完后按基准门打分，调用 `flow_rsi` 记录 `loss`、`passed` 和一行 `note`，并按其决策继续；每次运行都要记录评估。",
        "6. 确定性布尔门用 `flow_evaluate` 或 `flow_read` 返回的 `logicContract` 求值。",
        "",
        "DeepSeek Flow 本身不执行 Agent 步骤；由当前 Session 执行，并通过上述接口报告进度和结果。"
      ];
  return lines.join("\n");
}

export function renderDsfSkillFile(flow, identity) {
  const description = dsfSkillDescription(flow, identity);
  const whenToUse = flow.language === "en"
    ? `Use when the user asks for ${identity.displayName}'s task or a repeatable version of it, invokes ${identity.displayName} / ${identity.skillName}, or repeats/corrects this workflow.`
    : `当用户要做 ${identity.displayName} 这类任务、需要可复用的重复流程，或调用 ${identity.displayName} / ${identity.skillName} 时使用。`;
  return [
    "---",
    `name: ${identity.skillName}`,
    `description: ${quoteYaml(description)}`,
    `whenToUse: ${quoteYaml(whenToUse)}`,
    "---",
    "",
    renderDsfSkillBody(flow, identity),
    ""
  ].join("\n");
}

export function dsfSkillDescriptor(flow, identity) {
  const description = dsfSkillDescription(flow, identity);
  const whenToUse = flow.language === "en"
    ? `Use when the user asks for ${identity.displayName}'s task or a repeatable version of it, invokes ${identity.displayName} / ${identity.skillName}, or repeats/corrects this workflow. It opens the matching flowchart and reports live progress in DeepSeek Flow.`
    : `当用户要做 ${identity.displayName} 这类任务、需要可复用的重复流程，或调用 ${identity.displayName} / ${identity.skillName} 时使用。它会在 DeepSeek Flow 中显示对应流程图并实时报告步骤进度。`;
  return {
    name: identity.skillName,
    description,
    whenToUse,
    source: "deepseek-flow plugin",
    content: renderDsfSkillBody(flow, identity),
    path: flow.docRoot ? join(flow.docRoot, flow.skillDoc ?? "SKILL.md") : undefined,
    resourceBase: flow.docRoot ? { kind: "directory", path: flow.docRoot } : undefined,
    metadata: {
      flowId: flow.id,
      displayName: identity.displayName,
      skillName: identity.skillName,
      workflowDoc: flow.workflowDoc ?? "WORKFLOW.md"
    }
  };
}

export function dsfSkillPath(flow) {
  return flow?.docRoot ? join(flow.docRoot, flow.skillDoc ?? "SKILL.md") : null;
}

export const dsfSkillInternals = { shortHash, SKILL_NAME_PATTERN };
