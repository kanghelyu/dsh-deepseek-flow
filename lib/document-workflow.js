import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { conditionGateType, gateBranchForEdge, normalizeGateType } from "./condition-gates.js";
import { feedbackEdges, isFeedbackEdge, stableTopologicalOrder } from "./graph-analysis.js";
import { gateRule, logicExecutionContract } from "./logic-semantics.js";
import { normalizeRsiConfig } from "./rsi.js";

const EXECUTABLE_KINDS = new Set(["agent", "mapAgent"]);
const STRUCTURE_START = "<!-- deepseek-flow:structure:start -->";
const STRUCTURE_END = "<!-- deepseek-flow:structure:end -->";

const UI_STRINGS = {
  en: {
    newFlow: "New Flow",
    input: "Input",
    output: "Output",
    step: "Step",
    planLabel: "Route & Scope",
    implementLabel: "Execute",
    trialLabel: "Benchmark",
    qualityLabel: "RSI Improve",
    planPrompt: "Routing gate: read WORKFLOW.md; choose the best route for the goal from the current inputs and emit exactly the inputs and acceptance evidence the next step needs.",
    implementPrompt: "Routing gate: produce the outcome this step declares; choose your own method. Benchmark gate: every hard gate in this step's documents passes with verifiable evidence.",
    trialPrompt: "Routing gate: evaluate the deliverable. Benchmark gate: verify every hard gate with concrete evidence; list each failed gate and its exact evidence.",
    qualityPrompt: "RSI gate: compute this run's loss from the benchmark. On failure fix the root cause and rewrite the whole workflow concisely, never append lessons; on success leave it unchanged until inputs, materials, or environment change.",
    stepPrompt: (label) => `Routing gate: achieve "${label}". Benchmark gate: every hard gate in this step's documents passes with verifiable evidence.`
  },
  zh: {
    newFlow: "新工作流",
    input: "输入",
    output: "输出",
    step: "步骤",
    planLabel: "路由与范围",
    implementLabel: "执行",
    trialLabel: "基准评测",
    qualityLabel: "RSI 改进",
    planPrompt: "路由门：阅读 WORKFLOW.md，基于当前输入为目标选择最佳路线，并准确产出下一步所需的输入与验收证据。",
    implementPrompt: "路由门：达成本步骤声明的结果，方法自定。基准门：本步骤文档中的每一条硬性门槛都有可验证证据地通过。",
    trialPrompt: "路由门：评测产物。基准门：用具体证据核验每条硬性门槛，列出未通过项及其证据。",
    qualityPrompt: "RSI 门：按基准计算本次运行的 loss。不通过则修复根因并全量重写、压短整个工作流，禁止追加经验；通过则保持不变，直到输入、材料或环境变化。",
    stepPrompt: (label) => `路由门：达成「${label}」。基准门：本步骤文档中的每一条硬性门槛都有可验证证据地通过。`
  }
};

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

function defaultStepContent(node, index, language = "zh") {
  const label = String(node.data?.label ?? node.id);
  const t = UI_STRINGS[language === "en" ? "en" : "zh"];
  const fallback = t.stepPrompt(label);
  const body = EXECUTABLE_KINDS.has(node.kind)
    ? String(node.data?.prompt ?? fallback)
    : String(node.data?.instructions ?? fallback);
  return `# ${label}\n\n${body.trim()}`;
}

function nodeContent(node, index, language = "zh") {
  const content = EXECUTABLE_KINDS.has(node.kind) ? node.data?.prompt : node.data?.instructions;
  return typeof content === "string" && content.trim() ? content : defaultStepContent(node, index, language);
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
  const scope = safeSegment(options.scope ?? flow.sessionId ?? "shared", "shared");
  const flowId = safeSegment(flow.id, "workflow");
  const storageRoot = resolve(options.storageRoot ?? process.cwd());
  const docRoot = resolve(flow.docRoot ?? join(storageRoot, "workspaces", scope, flowId));
  const workflowDoc = flow.workflowDoc ?? "WORKFLOW.md";
  resolveInside(docRoot, workflowDoc);
  const rawLanguage = flow.language ?? (flow.locale === "en" ? "en" : options.previousFlow?.language);
  const language = rawLanguage === "en" ? "en" : "zh";
  const rsi = normalizeRsiConfig(flow.rsi ?? options.previousFlow?.rsi);

  const order = orderedNodeIds(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const previousOrder = options.previousFlow ? orderedNodeIds(options.previousFlow) : [];
  const previousNodeById = new Map((options.previousFlow?.nodes ?? []).map((node) => [node.id, node]));
  const previousIndexById = new Map(previousOrder.map((nodeId, index) => [nodeId, index]));
  const nodeIds = new Set(flow.nodes.map((node) => node.id));
  const sourceDocs = {
    ...(options.previousFlow?.docs ?? {}),
    ...(flow.docs ?? {})
  };
  const docs = {};
  const used = new Set();
  order.forEach((nodeId, index) => {
    const existing = nodeIds.has(nodeId) ? sourceDocs[nodeId] : null;
    const generated = existing && (
      isGeneratedStepPath(existing, nodeById.get(nodeId), index)
      || (previousIndexById.has(nodeId)
        && isGeneratedStepPath(existing, previousNodeById.get(nodeId), previousIndexById.get(nodeId)))
    );
    if (existing && !generated) {
      resolveInside(docRoot, existing);
      if (!used.has(existing)) {
        docs[nodeId] = existing;
        used.add(existing);
        return;
      }
    }
    const node = nodeById.get(nodeId);
    const prefix = String(index + 1).padStart(2, "0");
    const base = `${prefix}-${safeSegment(node?.data?.label ?? nodeId, safeSegment(nodeId))}`;
    let candidate = `${base}/STEP.md`;
    let suffix = 2;
    while (used.has(candidate)) candidate = `${base}-${suffix++}/STEP.md`;
    docs[nodeId] = candidate;
    used.add(candidate);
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
  return JSON.stringify({
    id: flow.id,
    name: flow.name,
    description: flow.description,
    language: flow.language === "en" ? "en" : "zh",
    rsi: normalizeRsiConfig(flow.rsi),
    order,
    nodes: order.map((id) => {
      const node = flow.nodes.find((candidate) => candidate.id === id);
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
  const language = flow.language === "en" ? "en" : "zh";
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
    const dependency = parents.length ? `；依赖：${parents.join("、")}` : "；起点";
    const kind = node?.kind === "condition"
      ? `condition:${conditionGateType(node, flow.edges.filter((edge) => edge.source === nodeId && !isFeedbackEdge(edge)))}`
      : node?.kind ?? "agent";
    return `${index + 1}. [${label}](${path}) \`${kind}\`${dependency}`;
  });
  const logic = logicExecutionContract(flow);
  const rsiLines = [
    "",
    "## RSI",
    "",
    language === "en"
      ? `- Benchmark gate: ${rsi.benchmark}`
      : `- 基准门：${rsi.benchmark}`,
    language === "en"
      ? `- Metric: ${rsi.metric}`
      : `- 指标：${rsi.metric}`,
    language === "en"
      ? `- Loss: ${rsi.loss} (target <= ${rsi.target}, lower is better)`
      : `- Loss：${rsi.loss}（目标 ≤ ${rsi.target}，越低越好）`,
    language === "en"
      ? `- Stability: ${rsi.window} consecutive passing evaluations on the same revision`
      : `- 稳定性：同一版本连续 ${rsi.window} 次评估通过`,
    language === "en"
      ? "> Protocol: evaluate every run, record with flow_rsi, then follow its decision: iterate = complete rewrite (never append lessons), confirm = keep and re-evaluate, stabilize = stop until inputs, materials, or environment change."
      : "> 协议：每次运行后评估并用 flow_rsi 记录，按决策执行：iterate = 全量重写（禁止追加经验）；confirm = 保持并复评；stabilize = 停止改动，直到输入、材料或环境变化。"
  ];
  const feedback = feedbackEdges(flow.edges);
  const feedbackLines = feedback.length === 0
    ? []
    : [
        "",
        "## 有界反馈循环",
        "",
        "> 反馈箭头表示由当前 Session 控制的有限重试，不会由 DeepSeekFlow 自动执行，也不参与单次布尔门求值。每轮执行前检查退出条件，达到上限后转入失败/人工处理。",
        "",
        ...feedback.map((edge) => {
          const source = nodeById.get(edge.source)?.data?.label ?? edge.source;
          const target = nodeById.get(edge.target)?.data?.label ?? edge.target;
          return `- **${source} -> ${target}**：最多 ${edge.feedback.maxIterations} 次；退出条件：${edge.feedback.exitCondition}`;
        })
      ];
  const logicLines = logic.conditions.length === 0
    ? []
    : [
        "",
        "## 逻辑门执行契约",
        "",
        "> 条件框不是装饰标签：入边提供操作数，谓词先将上游结果转换为布尔值，再按标准真值表计算。",
        "",
        ...logic.conditions.map((condition) => {
          const inputs = condition.inputs
            .map((input) => `${input.sourceLabel} [${input.predicate}]`)
            .join("、") || "未连接";
          const output = condition.gateType === "ifElse"
            ? "结果为真走“是”，结果为假走“否”"
            : "结果沿全部门输出箭头传播；真值激活普通步骤，假值仍可输入下游逻辑门";
          return `- **${condition.label}** · \`${condition.gateType}\` · \`${condition.formula}\`；输入：${inputs}；输出：${output}`;
        }),
        ...(logic.issues.length === 0
          ? []
          : ["", ...logic.issues.map((issue) => `- ⚠ ${issue}`)])
      ];
  return [
    STRUCTURE_START,
    "## 工作流信息",
    "",
    `- ID：\`${flow.id}\``,
    `- 版本：\`${flow.version ?? 1}\``,
    `- 步骤数：${order.length}`,
    ...rsiLines,
    "",
    "## 执行顺序",
    "",
    ...steps,
    ...feedbackLines,
    ...logicLines,
    STRUCTURE_END
  ].join("\n");
}

export function renderWorkflowDocument(flow) {
  const description = String(flow.description ?? "").trim();
  const language = flow.language === "en" ? "en" : "zh";
  const zh = language === "zh";
  return [
    `# ${flow.name ?? flow.id}`,
    "",
    description || (zh ? "这是由 DeepSeekFlow 管理的文档驱动工作流。" : "A document-driven workflow managed by DeepSeekFlow."),
    "",
    zh
      ? "> 先读本入口，再只读当前节点需要的 `STEP.md`；具体方法由执行者自定。"
      : "> Read this entry first, then only the `STEP.md` the current node needs; choose your own method.",
    "",
    renderWorkflowStructure(flow),
    "",
    zh ? "## 路由门" : "## Routing gate",
    "",
    zh
      ? "1. 严格按“执行顺序”和连线进入下一步；可并行的分支以流程图连线为准。"
      : "1. Follow the execution order and edges; parallel branches are defined by the graph edges.",
    zh
      ? "2. 每个节点只做它声明的最小必要范围，产物保存在该步骤工作区。"
      : "2. Each node does only its declared minimum scope; save artifacts in that step's workspace.",
    zh
      ? "3. 遇到条件框时按“逻辑门执行契约”取上游结果、应用谓词并计算真值；不得把 AND/OR/XOR 当成纯文字标签。"
      : "3. Condition nodes apply predicates and truth tables from the Logic gate contract; never treat AND/OR/XOR as plain labels.",
    "",
    zh ? "## 基准门" : "## Benchmark gate",
    "",
    zh
      ? "1. 每条硬性门槛都必须有可验证证据；未通过就回到对应节点，不得宣称完成。"
      : "1. Every hard gate needs verifiable evidence; on a failed gate go back to the node and do not claim completion.",
    zh
      ? "2. 每次运行后按 RSI 的 benchmark/loss 评估；由当前 Session 调用 flow_rsi 记录结果并执行其决策。"
      : "2. After each run evaluate against the RSI benchmark/loss; the current Session calls flow_rsi to record the result and follow its decision.",
    zh
      ? "3. RSI 不通过时全量重写，不追加经验、不堆叠提示；通过或稳定后保持简洁，直到输入、材料或环境变化。"
      : "3. When RSI fails, rewrite the whole workflow concisely; never append lessons or bloat. When passing or stable, keep it lean until inputs, materials, or environment change.",
    ""
  ].join("\n");
}

function refreshWorkflowStructure(content, flow) {
  const start = content.indexOf(STRUCTURE_START);
  const end = content.indexOf(STRUCTURE_END);
  if (start < 0 || end < start) return content;
  return `${content.slice(0, start)}${renderWorkflowStructure(flow)}${content.slice(end + STRUCTURE_END.length)}`;
}

async function readIfPresent(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function hasNodeContent(node) {
  return EXECUTABLE_KINDS.has(node.kind)
    ? typeof node.data?.prompt === "string"
    : typeof node.data?.instructions === "string";
}

export async function loadFlowDocuments(flow, options = {}) {
  if (!flow?.docRoot || !flow?.docs) return flow;
  const root = resolve(flow.docRoot);
  const policy = options.policy === "prefer-flow" ? "prefer-flow" : "prefer-disk";
  const fallbackFlow = options.fallbackFlow;
  const workflowCandidates = [
    flow.workflowDoc ?? "WORKFLOW.md",
    fallbackFlow?.workflowDoc
  ].filter((value, index, values) => value && values.indexOf(value) === index);
  let workflowContent = null;
  if (policy === "prefer-disk" || typeof flow.workflowContent !== "string") {
    for (const path of workflowCandidates) {
      workflowContent = await readIfPresent(resolveInside(root, path));
      if (workflowContent !== null) break;
    }
  }
  let nodes = flow.nodes;
  for (const [nodeId, relativePath] of Object.entries(flow.docs)) {
    const currentNode = nodes.find((node) => node.id === nodeId);
    if (policy === "prefer-flow" && currentNode && hasNodeContent(currentNode)) continue;
    const candidates = [
      relativePath,
      fallbackFlow?.docs?.[nodeId]
    ].filter((value, index, values) => value && values.indexOf(value) === index);
    let content = null;
    for (const candidate of candidates) {
      content = await readIfPresent(resolveInside(root, candidate));
      if (content !== null) break;
    }
    if (content === null) continue;
    nodes = nodes.map((node) => node.id === nodeId ? withNodeContent(node, content.trimEnd()) : node);
  }
  return {
    ...flow,
    nodes,
    workflowContent: (workflowContent ?? flow.workflowContent ?? renderWorkflowDocument(flow)).trimEnd()
  };
}

// 内容不变就跳过写盘：自动保存每 650ms 触发一次全量文档重写，
// 没有这一层，编辑一份 N 步工作流会把 N+1 个文件反复磨损 SSD。
async function writeIfChanged(path, content) {
  if ((await readIfPresent(path)) === content) return false;
  await writeFile(path, content, "utf8");
  return true;
}

export async function writeFlowDocuments(flow) {
  if (!flow?.docRoot || !flow?.docs) return flow;
  const root = resolve(flow.docRoot);
  await mkdir(root, { recursive: true });

  // WORKFLOW.md 是整个工作流的入口，因此必须先于分步文件落盘。
  const structureSignature = workflowStructureSignature(flow);
  const currentContent = String(flow.workflowContent ?? "").trimEnd();
  const workflowContent = (currentContent
    ? flow.workflowStructureSignature === structureSignature
      ? currentContent
      : refreshWorkflowStructure(currentContent, flow)
    : renderWorkflowDocument(flow)).trimEnd();
  const workflowPath = resolveInside(root, flow.workflowDoc ?? "WORKFLOW.md");
  await mkdir(dirname(workflowPath), { recursive: true });
  await writeIfChanged(workflowPath, `${workflowContent}\n`);

  const order = orderedNodeIds(flow);
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  for (const [index, nodeId] of order.entries()) {
    const node = nodeById.get(nodeId);
    const path = resolveInside(root, flow.docs[nodeId]);
    await mkdir(dirname(path), { recursive: true });
    await writeIfChanged(path, `${nodeContent(node, index, flow.language).trimEnd()}\n`);
  }
  return { ...flow, workflowContent, workflowStructureSignature: structureSignature };
}

export function defaultWorkflowSteps(language = "zh") {
  const t = UI_STRINGS[language === "en" ? "en" : "zh"];
  return [
    { label: t.planLabel, prompt: t.planPrompt },
    { label: t.implementLabel, prompt: t.implementPrompt },
    { label: t.trialLabel, prompt: t.trialPrompt },
    { label: t.qualityLabel, prompt: t.qualityPrompt }
  ];
}

export function createScaffoldFlow(request = {}) {
  const now = new Date().toISOString();
  const language = request.language === "en" || request.locale === "en" ? "en" : "zh";
  const t = UI_STRINGS[language];
  const id = String(request.id ?? `flow-${Date.now().toString(36)}`);
  const rawSteps = Array.isArray(request.steps) && request.steps.length ? request.steps : defaultWorkflowSteps(language);
  const usedIds = new Set(["input", "output"]);
  const rsi = normalizeRsiConfig(request.rsi);
  const steps = rawSteps.map((value, index) => {
    const step = typeof value === "string"
      ? { label: value, prompt: t.stepPrompt(value) }
      : value ?? {};
    const requestedId = String(step.id ?? `step-${String(index + 1).padStart(2, "0")}`).trim();
    if (!requestedId) throw new Error(`Step ${index + 1} requires a non-empty id`);
    if (usedIds.has(requestedId)) throw new Error(`Duplicate or reserved step id: ${requestedId}`);
    usedIds.add(requestedId);
    const kind = step.kind ?? "agent";
    const label = step.label ?? `${t.step} ${index + 1}`;
    const content = step.prompt ?? step.instructions ?? t.stepPrompt(label);
    return {
      id: requestedId,
      kind,
      label,
      content,
      data: step.data ?? {},
      position: step.position
    };
  });
  let nodes = [
    { id: "input", kind: "input", data: { label: t.input } },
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
    { id: "output", kind: "output", data: { label: t.output } }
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

  const analysis = stableTopologicalOrder(nodes, edges);
  const depth = analysis.depth;
  const rows = new Map();
  nodes = nodes.map((node, index) => {
    if (node.position && Number.isFinite(Number(node.position.x)) && Number.isFinite(Number(node.position.y))) return node;
    const column = depth.get(node.id) ?? index;
    const row = rows.get(column) ?? 0;
    rows.set(column, row + 1);
    return { ...node, position: { x: 40 + column * 245, y: 80 + row * 160 } };
  });
  return {
    id,
    version: 1,
    name: String(request.name ?? t.newFlow),
    description: String(request.description ?? ""),
    language,
    rsi,
    ...(request.docRoot ? { docRoot: request.docRoot } : {}),
    nodes,
    edges,
    inputs: ["input"],
    outputs: ["output"],
    createdAt: now,
    updatedAt: now
  };
}

export const documentWorkflowInternals = { isGeneratedStepPath, resolveInside, safeSegment, writeIfChanged };
