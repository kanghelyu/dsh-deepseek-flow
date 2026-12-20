import { createHash, randomUUID } from "node:crypto";
import { FileBatch, readIfPresent } from "./file-batch.js";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { conditionGateType, gateBranchForEdge, normalizeGateType } from "./condition-gates.js";
import { feedbackEdges, isFeedbackEdge, placeFlowNodes, stableTopologicalOrder } from "./graph-analysis.js";
import { gateRule, logicExecutionContract } from "./logic-semantics.js";
import { stepPrompt } from "./step-prompts.js";
import { normalizeRsiConfig } from "./rsi.js";

const EXECUTABLE_KINDS = new Set(["agent", "mapAgent"]);
const STRUCTURE_START = "<!-- deepseek-flow:structure:start -->";
const STRUCTURE_END = "<!-- deepseek-flow:structure:end -->";

// Presentation locale never changes the language of generated instructions.
const DEFAULT_STEPS = [
  ["Route & scope", "Routing gate: identify the requested result, inputs and constraints. Benchmark gate: hand off a testable acceptance checklist and flag missing inputs."],
  ["Execute", "Routing gate: produce the requested deliverable within scope. Benchmark gate: provide the artifact and evidence for each acceptance check."],
  ["Benchmark", "Routing gate: check the deliverable against the agreed criteria. Benchmark gate: record each result and its evidence. Count missing evidence as a failure."],
  ["RSI review", "Routing gate: compute the configured loss for this single run. Benchmark gate: deliver the run's result without rerunning; hand off the score, failures and evidence for one flow_rsi evaluation, then prepare exactly one next-run candidate."]
];

function safeSegment(value, fallback = "step") {
  const normalized = String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return normalized || fallback;
}

function digest(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 24);
}

function workspaceSegment(value, fallback) {
  const segment = safeSegment(value, fallback);
  if (value === segment && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(segment)) return segment;
  return `${segment}-${digest(String(value))}`;
}

function portablePath(value) {
  return String(value).split(sep).join("/");
}

function resolveInside(root, relativePath) {
  if (typeof relativePath !== "string" || relativePath.trim() === "" || isAbsolute(relativePath)) {
    throw new Error("Document paths must be non-empty paths relative to docRoot");
  }
  const base = resolve(root);
  const target = resolve(base, relativePath);
  const offset = relative(base, target);
  if (offset === "" || offset === ".." || offset.startsWith(`..${sep}`) || isAbsolute(offset)) {
    throw new Error(`Document path escapes docRoot: ${relativePath}`);
  }
  return target;
}

export function orderedNodeIds(flow) {
  const nodes = Array.isArray(flow?.nodes) ? flow.nodes : [];
  const edges = Array.isArray(flow?.edges) ? flow.edges : [];
  const priority = new Map(nodes.map((node, index) => {
    const explicitOrder = Number(node.data?.order);
    const x = Number(node.position?.x);
    const y = Number(node.position?.y);
    return [node.id, {
      explicitOrder: Number.isFinite(explicitOrder) ? explicitOrder : Number.POSITIVE_INFINITY,
      x: Number.isFinite(x) ? x : Number.POSITIVE_INFINITY,
      y: Number.isFinite(y) ? y : Number.POSITIVE_INFINITY,
      index
    }];
  }));
  const comparePriority = (leftId, rightId) => {
    const left = priority.get(leftId);
    const right = priority.get(rightId);
    return left.explicitOrder - right.explicitOrder
      || left.x - right.x
      || left.y - right.y
      || left.index - right.index;
  };
  const analysis = stableTopologicalOrder(nodes, edges, comparePriority);
  return analysis.complete ? analysis.order : nodes.map((node) => node.id);
}

function isGeneratedStepPath(path, node, index) {
  const portable = String(path ?? "").replaceAll("\\", "/");
  const parts = portable.split("/");
  if (parts.length !== 2 || parts[1] !== "STEP.md") return false;
  const prefix = String(index + 1).padStart(2, "0");
  const base = `${prefix}-${safeSegment(node?.data?.label ?? node?.id, safeSegment(node?.id))}`;
  return parts[0] === base
    || (parts[0].startsWith(`${base}-`) && /^\d+$/.test(parts[0].slice(base.length + 1)));
}

function nodeContent(node) {
  const content = EXECUTABLE_KINDS.has(node.kind) ? node.data?.prompt : node.data?.instructions;
  if (typeof content === "string" && content.trim()) return content;
  const label = node.data?.label ?? node.id;
  return `# ${label}\n\n${stepPrompt(label, node.kind)}`;
}

function withNodeContent(node, content) {
  return {
    ...node,
    data: {
      ...node.data,
      ...(EXECUTABLE_KINDS.has(node.kind) ? { prompt: content } : { instructions: content })
    }
  };
}

export function normalizeDocumentFlow(flow, options = {}) {
  if (!flow || typeof flow !== "object") return flow;
  const scope = workspaceSegment(options.scope ?? flow.sessionId ?? "shared", "shared");
  const flowId = workspaceSegment(flow.id, "workflow");
  const storageRoot = resolve(options.storageRoot ?? process.cwd());
  const docRoot = resolve(flow.docRoot ?? options.previousFlow?.docRoot ?? join(storageRoot, "workspaces", scope, flowId));
  const workflowDoc = flow.workflowDoc ?? "WORKFLOW.md";
  const workflowPath = resolveInside(docRoot, workflowDoc).toLowerCase();
  const skillPath = join(docRoot, "SKILL.md").toLowerCase();
  const rawLanguage = flow.language ?? (flow.locale === "en" ? "en" : options.previousFlow?.language);
  const language = rawLanguage === "en" ? "en" : "zh";
  const rsi = normalizeRsiConfig(flow.rsi ?? options.previousFlow?.rsi);

  const order = orderedNodeIds(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const previousOrder = options.previousFlow ? orderedNodeIds(options.previousFlow) : [];
  const previousNodeById = new Map((options.previousFlow?.nodes ?? []).map((node) => [node.id, node]));
  const previousIndexById = new Map(previousOrder.map((nodeId, index) => [nodeId, index]));
  const sourceDocs = {
    ...(options.previousFlow?.docs ?? {}),
    ...(flow.docs ?? {})
  };
  const docs = {};
  const used = new Set();
  if (workflowPath === skillPath) {
    throw new Error("WORKFLOW.md and SKILL.md must be separate documents");
  }
  // Reserve the generated files and compare normalized absolute destinations.
  // FileBatch treats destinations case-insensitively on Windows, so a
  // portable package must never regenerate a STEP path that only differs in
  // case from a preserved document or from WORKFLOW.md/SKILL.md.
  used.add(workflowPath);
  used.add(skillPath);
  order.forEach((nodeId, index) => {
    if (nodeId === "__proto__") throw new Error("Reserved node ID: __proto__");
    const existing = Object.hasOwn(sourceDocs, nodeId) ? sourceDocs[nodeId] : null;
    const generated = existing && (
      isGeneratedStepPath(existing, nodeById.get(nodeId), index)
      || (previousIndexById.has(nodeId)
        && isGeneratedStepPath(existing, previousNodeById.get(nodeId), previousIndexById.get(nodeId)))
    );
    if (existing && !generated) {
      const key = resolveInside(docRoot, existing).toLowerCase();
      if (key === workflowPath || key === skillPath) {
        throw new Error(`Step ${nodeId} must not overwrite the workflow or skill document`);
      }
      if (!used.has(key)) {
        docs[nodeId] = existing;
        used.add(key);
        return;
      }
    }
    const node = nodeById.get(nodeId);
    const prefix = String(index + 1).padStart(2, "0");
    const base = `${prefix}-${safeSegment(node?.data?.label ?? nodeId, safeSegment(nodeId))}`;
    let candidate = `${base}/STEP.md`;
    let suffix = 2;
    while (used.has(resolveInside(docRoot, candidate).toLowerCase())) candidate = `${base}-${suffix++}/STEP.md`;
    docs[nodeId] = candidate;
    used.add(resolveInside(docRoot, candidate).toLowerCase());
  });

  return {
    ...flow,
    docRoot,
    workflowDoc,
    language,
    rsi,
    docs,
    nodes: flow.nodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        ...(node.kind === "condition"
          ? { gateType: conditionGateType(node, flow.edges.filter((edge) => edge.source === node.id && !isFeedbackEdge(edge))) }
          : {}),
        workspace: dirname(docs[node.id]) === "." ? "" : dirname(docs[node.id])
      }
    }))
  };
}

function workflowStructureSignature(flow) {
  const order = orderedNodeIds(flow);
  const nodes = new Map(flow.nodes.map((node) => [node.id, node]));
  return JSON.stringify({
    id: flow.id,
    name: flow.name,
    description: flow.description,
    language: flow.language === "en" ? "en" : "zh",
    rsi: normalizeRsiConfig(flow.rsi),
    order,
    nodes: order.map((id) => {
      const node = nodes.get(id);
      return [
        id,
        node?.kind,
        node?.data?.label,
        node?.kind === "condition" ? conditionGateType(node, flow.edges.filter((edge) => edge.source === id && !isFeedbackEdge(edge))) : null,
        node?.kind === "condition" ? node?.data?.predicate ?? "truthy" : null,
        node?.kind === "condition" ? node?.data?.inputPredicates ?? null : null,
        flow.docs?.[id]
      ];
    }),
    edges: flow.edges.map((edge) => [
      edge.source,
      edge.target,
      gateBranchForEdge(edge) ?? null,
      edge.feedback?.maxIterations ?? null,
      edge.feedback?.exitCondition ?? null
    ])
  });
}

function renderWorkflowStructure(flow) {
  const order = orderedNodeIds(flow);
  const rsi = normalizeRsiConfig(flow.rsi);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const workflowDir = dirname(flow.workflowDoc ?? "WORKFLOW.md");
  const steps = order.map((nodeId, index) => {
    const node = nodeById.get(nodeId);
    const label = String(node?.data?.label ?? nodeId);
    const path = portablePath(relative(workflowDir, flow.docs[nodeId]));
    const parents = flow.edges
      .filter((edge) => edge.target === nodeId && !isFeedbackEdge(edge))
      .map((edge) => nodeById.get(edge.source)?.data?.label ?? edge.source);
    const dependency = parents.length ? ` · from ${parents.join(", ")}` : " · start";
    const kind = node?.kind === "condition"
      ? `condition:${conditionGateType(node, flow.edges.filter((edge) => edge.source === nodeId && !isFeedbackEdge(edge)))}`
      : node?.kind ?? "agent";
    return `${index + 1}. [${label}](${path}) \`${nodeId}\` (${kind})${dependency}`;
  });
  const logic = logicExecutionContract(flow);
  const rsiLines = [
    "",
    "## RSI",
    "",
    `- Benchmark gate: ${rsi.benchmark}`,
    `- Metric: ${rsi.metric}`,
    `- Loss: ${rsi.loss.replace(/ \(lower is better\)$/, "")} (target <= ${rsi.target}, lower is better)`,
    "- Cadence: run the active workflow once per invocation and deliver its result. After `flow_rsi`, prepare exactly one candidate for the NEXT run with `flow_put(candidate=true)`; never loop RSI inside one run.",
    "- Rollout: a candidate becomes the accepted baseline only when its next run beats the accepted result; otherwise the accepted baseline is restored automatically."
  ];
  const feedback = feedbackEdges(flow.edges);
  const feedbackLines = feedback.length === 0
    ? []
    : [
        "",
        "## Bounded feedback loops",
        "",
        "> The Session checks the exit condition before each retry. Stop and report failure at the limit. Feedback edges are excluded from single-pass gate evaluation.",
        "",
        ...feedback.map((edge) => {
          const source = nodeById.get(edge.source)?.data?.label ?? edge.source;
          const target = nodeById.get(edge.target)?.data?.label ?? edge.target;
          return `- **${source} -> ${target}** · up to ${edge.feedback.maxIterations} retries · exit when ${edge.feedback.exitCondition}`;
        })
      ];
  const logicLines = logic.conditions.length === 0
    ? []
    : [
        "",
        "## Logic gate contract",
        "",
        "> Each incoming edge supplies an operand. Apply the predicates before evaluating the truth table.",
        "",
        ...logic.conditions.map((condition) => {
          const inputs = condition.inputs
            .map((input) => `${input.sourceLabel} [${input.predicate}]`)
            .join(", ") || "unconnected";
          const output = condition.gateType === "ifElse"
            ? condition.output.branches.map(({ result, target }) => `${result} -> ${target}`).join(", ")
            : "broadcast to all gates, activate ordinary steps only on true";
          return `- **${condition.label}** · \`${condition.gateType}\` · \`${condition.formula}\` · inputs: ${inputs} · output: ${output}`;
        }),
        ...(logic.issues.length === 0
          ? []
          : ["", ...logic.issues.map((issue) => `- ⚠ ${issue}`)])
      ];
  return [
    STRUCTURE_START,
    "## Workflow",
    "",
    `- ID: \`${flow.id}\``,
    `- Format version: \`${flow.version ?? 1}\``,
    `- Nodes: ${order.length}`,
    ...rsiLines,
    "",
    "## Execution order",
    "",
    ...steps,
    ...feedbackLines,
    ...logicLines,
    STRUCTURE_END
  ].join("\n");
}

function workflowHeading(flow) {
  const description = String(flow.description ?? "").trim() || "A Markdown workflow managed by DeepSeek Flow.";
  return `# ${flow.name ?? flow.id}\n\n${description}\n\n## Routing gate`;
}

export function renderWorkflowDocument(flow) {
  return [
    workflowHeading(flow),
    "",
    "Follow the graph in this Session. Read only the current STEP.md returned by flow_progress(status=running). Report done, failed or skipped for each step. Use flow_evaluate for gates. Never treat AND/OR/XOR as labels.",
    "",
    renderWorkflowStructure(flow),
    "",
    "## Benchmark gate",
    "",
    "Run the active workflow once per invocation and deliver its result; never rerun to optimize inside the same invocation. Require evidence for every hard check. Report the run outcome without a step ID, then call flow_rsi once with loss, passed and evidence. If flow_rsi returns nextCall, prepare exactly one candidate for the NEXT run via flow_read(view=edit) and flow_put(candidate=true, expected_revision); never append lessons and never execute that candidate now. A tested candidate is promoted only if it beats the accepted baseline; otherwise the accepted baseline is restored automatically.",
    ""
  ].join("\n");
}

function refreshWorkflowStructure(content, flow) {
  const start = content.indexOf(STRUCTURE_START);
  const end = content.indexOf(STRUCTURE_END);
  if (start < 0 || end < start) return content;
  return `${content.slice(0, start)}${renderWorkflowStructure(flow)}${content.slice(end + STRUCTURE_END.length)}`;
}

// Reconcile independent disk edits against the last saved snapshot. Never
// overwrite a newer STEP.md just because a different node was edited in Studio.
function reconcile(path, incoming, baseline, disk, observed) {
  if (disk === null || baseline == null) return incoming;
  const saved = baseline.trimEnd();
  const latest = disk.trimEnd();
  const edited = incoming?.trimEnd();
  if (edited === latest || (observed ? digest(latest) === observed : latest === saved)) return incoming;
  if (observed ? digest(edited) === observed : edited === saved) return disk;
  throw new Error(`Document changed on disk: ${path}. Reload and merge the edits before saving.`);
}

function hasNodeContent(node) {
  return EXECUTABLE_KINDS.has(node.kind)
    ? typeof node.data?.prompt === "string"
    : typeof node.data?.instructions === "string";
}

export async function readStepDocument(flow, stepId) {
  const node = flow.nodes.find((item) => item.id === stepId);
  if (!node || !Object.hasOwn(flow.docs, stepId)) {
    throw new Error(`Step ${stepId} was not found in flow ${flow.id}`);
  }
  const path = resolveInside(flow.docRoot, flow.docs[stepId]);
  const content = await readIfPresent(path);
  if (!content?.trim()) throw new Error(`Missing or empty STEP.md for ${stepId}: ${path}. Restore the document before running this step.`);
  return { id: stepId, kind: node.kind, label: node.data?.label ?? stepId, path, content: content.trimEnd() };
}

export async function loadFlowDocuments(flow, options = {}) {
  if (!flow?.docRoot || !flow?.docs) return flow;
  const root = resolve(flow.docRoot);
  const policy = options.policy === "prefer-flow" ? "prefer-flow" : "prefer-disk";
  const fallbackFlow = options.fallbackFlow;
  const read = (path) => options.files ? options.files.observe(path) : readIfPresent(path);
  // Carry hashes only for files changed outside Studio since its last save.
  // This lets a fresh read serve as a merge base without duplicating prompts.
  const { documentBase, ...cleanFlow } = flow;
  const external = {};
  const workflowCandidates = [
    flow.workflowDoc ?? "WORKFLOW.md",
    fallbackFlow?.workflowDoc
  ].filter((value, index, values) => value && values.indexOf(value) === index);
  let workflowContent = null;
  if (policy === "prefer-disk" || typeof flow.workflowContent !== "string") {
    for (const path of workflowCandidates) {
      workflowContent = await read(resolveInside(root, path));
      if (workflowContent !== null) break;
    }
  }
  if (options.checkDisk && workflowContent === null && fallbackFlow.workflowDoc === flow.workflowDoc) {
    const path = resolveInside(root, flow.workflowDoc);
    workflowContent = reconcile(path, flow.workflowContent, fallbackFlow.workflowContent, await read(path), documentBase?.workflow);
  }
  // prefer-disk is authoritative for entry activation and uploads: a deleted or
  // empty WORKFLOW.md must not be hidden by the flow record's last mirror.
  // prefer-flow deliberately reads the entry document from the record instead.
  const entryContent = policy === "prefer-flow" ? (workflowContent ?? flow.workflowContent) : workflowContent;
  if ((options.entryOnly || options.requireDocuments) && !entryContent?.trim()) {
    throw new Error("Missing or empty WORKFLOW.md. Restore the entry document before running.");
  }
  if (options.trackEdits && workflowContent !== null && workflowContent.trimEnd() !== flow.workflowContent?.trimEnd()) {
    external.workflow = digest(workflowContent.trimEnd());
  }
  if (fallbackFlow && policy === "prefer-flow") {
    // Refresh only the exact generated header. A custom title, introduction
    // or hand-written master document belongs to the author.
    const heading = workflowHeading(fallbackFlow);
    const content = workflowContent ?? flow.workflowContent;
    if (content?.startsWith(heading)) workflowContent = workflowHeading(flow) + content.slice(heading.length);
  }
  const byId = new Map(flow.nodes.map((node) => [node.id, node]));
  const previous = new Map((fallbackFlow?.nodes ?? []).map((node) => [node.id, node]));
  for (const [nodeId, relativePath] of Object.entries(options.entryOnly ? {} : flow.docs)) {
    const currentNode = byId.get(nodeId);
    if (policy === "prefer-flow" && currentNode && hasNodeContent(currentNode)) {
      if (options.checkDisk && previous.has(nodeId) && fallbackFlow.docs?.[nodeId]) {
        const path = resolveInside(root, fallbackFlow.docs[nodeId]);
        const content = reconcile(path, nodeContent(currentNode), nodeContent(previous.get(nodeId)), await read(path), Object.hasOwn(documentBase?.steps ?? {}, nodeId) ? documentBase.steps[nodeId] : undefined);
        byId.set(nodeId, withNodeContent(currentNode, content.trimEnd()));
      }
      continue;
    }
    const candidates = [
      relativePath,
      fallbackFlow?.docs?.[nodeId]
    ].filter((value, index, values) => value && values.indexOf(value) === index);
    let content = null;
    for (const candidate of candidates) {
      content = await read(resolveInside(root, candidate));
      if (content !== null) break;
    }
    if (options.requireDocuments && !content?.trim()) throw new Error(`Missing or empty STEP.md for ${nodeId}`);
    if (content === null) continue;
    if (options.trackEdits && content.trimEnd() !== nodeContent(currentNode).trimEnd()) {
      (external.steps ??= {})[nodeId] = digest(content.trimEnd());
    }
    byId.set(nodeId, withNodeContent(currentNode, content.trimEnd()));
  }
  return {
    ...cleanFlow,
    ...(Object.keys(external).length ? { documentBase: external } : {}),
    nodes: flow.nodes.map(({ id }) => byId.get(id)),
    workflowContent: (workflowContent ?? flow.workflowContent ?? renderWorkflowDocument(flow)).trimEnd()
  };
}

// 内容不变就跳过写盘：自动保存每 650ms 触发一次全量文档重写，
// 没有这一层，编辑一份 N 步工作流会把 N+1 个文件反复磨损 SSD。
async function writeIfChanged(path, content, batch) {
  const files = batch ?? new FileBatch();
  const changed = await files.stage(path, content);
  if (!batch) await files.commit();
  return changed;
}

export async function writeFlowDocuments(flow, batch) {
  if (!flow?.docRoot || !flow?.docs) return flow;
  const files = batch ?? new FileBatch();
  const root = resolve(flow.docRoot);
  const structureSignature = workflowStructureSignature(flow);
  const currentContent = String(flow.workflowContent ?? "").trimEnd();
  const workflowContent = (currentContent
    ? flow.workflowStructureSignature === structureSignature
      ? currentContent
      : refreshWorkflowStructure(currentContent, flow)
    : renderWorkflowDocument(flow)).trimEnd();
  const workflowPath = resolveInside(root, flow.workflowDoc ?? "WORKFLOW.md");
  await writeIfChanged(workflowPath, `${workflowContent}\n`, files);

  const order = orderedNodeIds(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  for (const nodeId of order) {
    const node = nodeById.get(nodeId);
    const path = resolveInside(root, flow.docs[nodeId]);
    const content = nodeContent(node).trimEnd();
    await writeIfChanged(path, `${content}\n`, files);
    nodeById.set(nodeId, withNodeContent(node, content));
  }
  if (!batch) await files.commit();
  const nodes = flow.nodes.map(({ id }) => nodeById.get(id));
  return { ...flow, nodes, workflowContent, workflowStructureSignature: structureSignature };
}

export function defaultWorkflowSteps() {
  return DEFAULT_STEPS.map(([label, prompt]) => ({ label, prompt }));
}

export function createScaffoldFlow(request = {}) {
  const now = new Date().toISOString();
  const language = request.language === "en" || request.locale === "en" ? "en" : "zh";
  const id = String(request.id ?? `flow-${randomUUID()}`);
  const rawSteps = Array.isArray(request.steps) && request.steps.length ? request.steps : defaultWorkflowSteps();
  const usedIds = new Set(["input", "output"]);
  const rsi = normalizeRsiConfig(request.rsi);
  const steps = rawSteps.map((value, index) => {
    const step = typeof value === "string"
      ? { label: value }
      : value ?? {};
    const requestedId = String(step.id ?? `step-${String(index + 1).padStart(2, "0")}`).trim();
    if (!requestedId) throw new Error(`Step ${index + 1} requires a non-empty id`);
    if (usedIds.has(requestedId)) throw new Error(`Duplicate or reserved step id: ${requestedId}`);
    usedIds.add(requestedId);
    const kind = step.kind ?? "agent";
    const label = step.label ?? step.data?.label ?? `Step ${index + 1}`;
    const content = step.prompt ?? step.instructions ?? step.data?.prompt ?? step.data?.instructions ?? stepPrompt(label, kind);
    return {
      id: requestedId,
      kind,
      label,
      content,
      data: step.data ?? {},
      position: step.position
    };
  });
  const nodes = [
    { id: "input", kind: "input", data: { label: "Input" } },
    ...steps.map((step) => ({
      id: step.id,
      kind: step.kind,
      ...(step.position ? { position: step.position } : {}),
      data: {
        ...step.data,
        label: step.label,
        ...(step.kind === "condition"
          ? { gateType: normalizeGateType(step.data?.gateType ?? "ifElse") }
          : {}),
        ...(EXECUTABLE_KINDS.has(step.kind) ? { prompt: step.content } : { instructions: step.content })
      }
    })),
    { id: "output", kind: "output", data: { label: "Output" } }
  ];
  const requestedConnections = Array.isArray(request.connections) ? request.connections : [];
  if (requestedConnections.length === 0) {
    const aggregate = nodes.find((node) => node.kind === "condition"
      && gateRule(node.data?.gateType).minInputs > 1);
    if (aggregate) {
      throw new Error(`Condition ${aggregate.id} (${normalizeGateType(aggregate.data?.gateType)}) requires explicit connections from at least two upstream operands`);
    }
  }
  const edgeInputs = requestedConnections.length > 0
    ? requestedConnections
    : nodes.slice(0, -1).map((node, index) => ({
        source: node.id,
        target: nodes[index + 1].id,
        ...(node.kind === "condition"
          ? { branch: normalizeGateType(node.data?.gateType) === "ifElse" ? "true" : normalizeGateType(node.data?.gateType) }
          : {})
      }));
  const ids = new Set(nodes.map((node) => node.id));
  const edges = edgeInputs.map((connection, index) => {
    const source = String(connection?.source ?? "");
    const target = String(connection?.target ?? "");
    if (!ids.has(source) || !ids.has(target)) {
      throw new Error(`Connection ${index + 1} references an unknown node: ${source || "?"} -> ${target || "?"}`);
    }
    const branch = connection.branch ?? connection.sourceHandle;
    return {
      id: String(connection.id ?? `e-${source}-${target}-${index + 1}`),
      source,
      target,
      ...(branch === undefined || branch === null || branch === "" ? {} : { sourceHandle: branch }),
      ...(connection.feedback === undefined ? {} : { feedback: connection.feedback })
    };
  });

  return {
    id,
    version: 1,
    name: String(request.name ?? "New Flow"),
    description: String(request.description ?? ""),
    language,
    rsi,
    ...(request.docRoot ? { docRoot: request.docRoot } : {}),
    nodes: placeFlowNodes(nodes, edges),
    edges,
    inputs: ["input"],
    outputs: ["output"],
    createdAt: now,
    updatedAt: now
  };
}

export const documentWorkflowInternals = { isGeneratedStepPath, resolveInside, safeSegment, writeIfChanged };
