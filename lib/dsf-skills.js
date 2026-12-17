// DeepSeek Flow Skills (DSF-*)
// Every workflow created by DeepSeek Flow is also exposed as a real DSH skill.
// The display name is `DSF-<Name>`; DSH skill registry names must be lowercase
// kebab-case, so the technical skill name is `dsf-<slug>`.

import { join } from "node:path";
import { orderedNodeIds } from "./document-workflow.js";

export const DSF_DISPLAY_PREFIX = "DSF-";
export const DSF_SKILL_PREFIX = "dsf-";
const SKILL_NAME_PATTERN = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const trimSlug = (name, length = 64) => name.slice(0, length).replace(/-+$/, "");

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
  return trimSlug(`${DSF_SKILL_PREFIX}${explicit || derived}`);
}

export function uniqueDsfSkillName(desired, taken) {
  let name = desired;
  if (!SKILL_NAME_PATTERN.test(name) || !name.startsWith(DSF_SKILL_PREFIX)) {
    name = `${DSF_SKILL_PREFIX}flow`;
  }
  if (!taken.has(name)) return name;
  const suffix = shortHash(`${name}:${taken.size}`);
  const candidateWith = (tail) => `${trimSlug(name, 63 - tail.length)}-${tail}`;
  let candidate = candidateWith(suffix);
  let index = 2;
  while (taken.has(candidate)) candidate = candidateWith(`${suffix}-${index++}`);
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

function inline(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

export function dsfSkillDescription(flow, identity) {
  const trigger = inline(flow.description ?? "") || "Use for requests matching this workflow.";
  const suffix = " Invoke /" + identity.skillName + ".";
  const summary = inline(identity.displayName) + " — " + trigger;
  const room = 400 - suffix.length;
  return (summary.length <= room ? summary : summary.slice(0, room - 1).trimEnd() + "…") + suffix;
}

function usage(identity) {
  return `Use when the user requests ${inline(identity.displayName)} or invokes /${identity.skillName}.`;
}

export function renderDsfSkillBody(flow, identity) {
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const cell = (value) => inline(value).replaceAll("|", "\\|").replaceAll("`", "&#96;");
  const rows = orderedNodeIds(flow).map((id) => {
    const node = nodeById.get(id);
    const doc = String(flow.docs?.[id] ?? "").replaceAll("\\", "/");
    return `| \`${cell(id)}\` | ${cell(node?.data?.label ?? id)} | ${cell(node?.kind ?? "agent")} | \`${cell(doc)}\` |`;
  });
  return [
    `# ${inline(identity.displayName)}`,
    "",
    `First call \`flow_use({"skill": "${identity.skillName}"})\`. On \`skillSwitchNotice\` discard prior instructions. Use the returned ${cell(flow.workflowDoc ?? "WORKFLOW.md")}, graph and paths for this Session.`,
    "",
    "| ID | Step | Kind | Markdown document |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    "## DeepSeek Flow interface",
    "Use `revision` as `expected_revision`. Pass `id` as `flow_id` for progress and RSI. For each reached step call `flow_progress(step_id, status=running)` and follow only its returned `step.content` (STEP.md). Use `flow_evaluate(id, values)` for gates. Report done/failed/skipped, then completed/failed/cancelled without step_id.",
    "Run this workflow once to completion and deliver the result; do not rerun it to optimize inside one invocation. After the run, score with one `flow_rsi` call (loss, passed, evidence in note). On rejection send `action: \"feedback\"` with the user's issue. If `flow_rsi` returns `nextCall`, prepare one candidate for the NEXT run via `flow_read(view=edit)` and `flow_put(candidate=true)`; do not execute that candidate now. The candidate is promoted only when its next run beats the accepted baseline, otherwise the baseline is restored automatically. Never append lessons. No Studio action is needed."
  ].join("\n");
}

export function renderDsfSkillFile(flow, identity) {
  return [
    "---",
    `name: ${identity.skillName}`,
    `description: ${quoteYaml(dsfSkillDescription(flow, identity))}`,
    `whenToUse: ${quoteYaml(usage(identity))}`,
    "---",
    "",
    renderDsfSkillBody(flow, identity),
    ""
  ].join("\n");
}

export function dsfSkillDescriptor(flow, identity) {
  const description = dsfSkillDescription(flow, identity);
  const whenToUse = usage(identity);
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
