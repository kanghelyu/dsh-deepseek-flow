/* deepseek-flow client-rev:4a21a8e95d1c */
window.__ModuleLoader__.load({ id: "deepseek-flow", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/entry.js
var entry_exports = {};
__export(entry_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(entry_exports);
var import_react3 = __toESM(require("react"), 1);

// lib/condition-gates.js
var CONDITION_GATE_TYPES = Object.freeze([
  "ifElse",
  "and",
  "or",
  "not",
  "nand",
  "nor",
  "xor",
  "xnor"
]);
var AUTO_FAN_OUT_GATES = /* @__PURE__ */ new Set(["and", "or", "nand", "nor", "xor", "xnor"]);
var GATE_ALIASES = /* @__PURE__ */ new Map([
  ["ifelse", "ifElse"],
  ["if/else", "ifElse"],
  ["if-else", "ifElse"],
  ["branch", "ifElse"],
  ["boolean", "ifElse"],
  ["yesno", "ifElse"],
  ["truefalse", "ifElse"],
  ["\u662F\u5426", "ifElse"],
  ["\u5224\u65AD", "ifElse"],
  ["and", "and"],
  ["all", "and"],
  ["\u4E0E", "and"],
  ["\u4E0E\u95E8", "and"],
  ["or", "or"],
  ["any", "or"],
  ["\u6216", "or"],
  ["\u6216\u95E8", "or"],
  ["not", "not"],
  ["negate", "not"],
  ["\u975E", "not"],
  ["\u975E\u95E8", "not"],
  ["nand", "nand"],
  ["notand", "nand"],
  ["andnot", "nand"],
  ["\u4E0E\u975E", "nand"],
  ["\u4E0E\u975E\u95E8", "nand"],
  ["nor", "nor"],
  ["notor", "nor"],
  ["ornot", "nor"],
  ["\u6216\u975E", "nor"],
  ["\u6216\u975E\u95E8", "nor"],
  ["xor", "xor"],
  ["exclusiveor", "xor"],
  ["\u5F02\u6216", "xor"],
  ["\u5F02\u6216\u95E8", "xor"],
  ["xnor", "xnor"],
  ["equivalence", "xnor"],
  ["exclusiveornot", "xnor"],
  ["\u540C\u6216", "xnor"],
  ["\u540C\u6216\u95E8", "xnor"],
  ["\u5F02\u6216\u975E", "xnor"],
  ["\u5F02\u6216\u975E\u95E8", "xnor"]
]);
var BRANCH_ALIASES = /* @__PURE__ */ new Map([
  ["true", "true"],
  ["yes", "true"],
  ["\u662F", "true"],
  ["false", "false"],
  ["no", "false"],
  ["\u5426", "false"],
  ["and", "and"],
  ["\u4E0E", "and"],
  ["\u4E0E\u95E8", "and"],
  ["or", "or"],
  ["\u6216", "or"],
  ["\u6216\u95E8", "or"],
  ["not", "not"],
  ["\u975E", "not"],
  ["\u975E\u95E8", "not"],
  ["nand", "nand"],
  ["\u4E0E\u975E", "nand"],
  ["\u4E0E\u975E\u95E8", "nand"],
  ["nor", "nor"],
  ["\u6216\u975E", "nor"],
  ["\u6216\u975E\u95E8", "nor"],
  ["xor", "xor"],
  ["\u5F02\u6216", "xor"],
  ["\u5F02\u6216\u95E8", "xor"],
  ["xnor", "xnor"],
  ["\u540C\u6216", "xnor"],
  ["\u540C\u6216\u95E8", "xnor"],
  ["\u5F02\u6216\u975E", "xnor"],
  ["\u5F02\u6216\u975E\u95E8", "xnor"]
]);
function compact(value) {
  return String(value ?? "").trim().replace(/[\s_-]+/g, "").toLowerCase();
}
function normalizeGateType(value, fallback = "ifElse") {
  if (CONDITION_GATE_TYPES.includes(value)) return value;
  return GATE_ALIASES.get(compact(value)) ?? fallback;
}
function gateBranchForEdge(edge) {
  const raw = edge?.sourceHandle ?? edge?.branch ?? edge?.logic;
  if (raw === true) return "true";
  if (raw === false) return "false";
  return BRANCH_ALIASES.get(compact(raw));
}
function conditionGateType(node, outgoingEdges = []) {
  const explicit = node?.data?.gateType ?? node?.gateType;
  if (explicit !== void 0 && explicit !== null && String(explicit).trim()) {
    return normalizeGateType(explicit);
  }
  const branches = new Set(outgoingEdges.map(gateBranchForEdge).filter(Boolean));
  if (branches.size === 1) {
    const [branch] = branches;
    if (branch === "not" || AUTO_FAN_OUT_GATES.has(branch)) return branch;
  }
  return "ifElse";
}
function branchesForGate(gateType) {
  const gate = normalizeGateType(gateType);
  return gate === "ifElse" ? ["true", "false"] : [gate];
}
function availableGateBranches(gateType, outgoingEdges = [], excludeEdgeId = null) {
  const gate = normalizeGateType(gateType);
  const relevant = outgoingEdges.filter((edge) => edge?.id !== excludeEdgeId);
  if (AUTO_FAN_OUT_GATES.has(gate)) return [gate];
  if (gate === "not") return relevant.length === 0 ? ["not"] : [];
  const used = new Set(relevant.map(gateBranchForEdge).filter(Boolean));
  return ["true", "false"].filter((branch) => !used.has(branch));
}
function validateGateBranch(gateType, outgoingEdges, branch, excludeEdgeId = null) {
  const gate = normalizeGateType(gateType);
  const normalizedBranch = gateBranchForEdge({ sourceHandle: branch });
  if (!branchesForGate(gate).includes(normalizedBranch)) {
    return { valid: false, code: "logicMismatch", gateType: gate, branch: normalizedBranch };
  }
  const available = availableGateBranches(gate, outgoingEdges, excludeEdgeId);
  if (!available.includes(normalizedBranch)) {
    return {
      valid: false,
      code: gate === "ifElse" ? "branchUsed" : "gateLimit",
      gateType: gate,
      branch: normalizedBranch
    };
  }
  return { valid: true, code: "ok", gateType: gate, branch: normalizedBranch };
}

// lib/step-prompts.js
function stepPrompt(label, kind) {
  if (kind === "input") return "Routing gate: collect inputs for the selected route. Benchmark gate: identify missing required values before proceeding.";
  if (kind === "output") return "Routing gate: deliver the result in the requested format. Benchmark gate: include verification evidence and disclose unmet checks.";
  if (kind === "condition") return "Routing gate: use flow_evaluate with upstream values. Benchmark gate: follow only the computed branches. Never guess missing operands.";
  if (kind === "merge") return "Routing gate: combine results from reached branches. Benchmark gate: resolve conflicts and report any required input that is missing.";
  return `Routing gate: complete "${label}" using the supplied input and hand off the result. Benchmark gate: verify the result against the workflow's acceptance criteria.`;
}

// lib/graph-analysis.js
function isFeedbackEdge(edge) {
  return Boolean(edge && Object.hasOwn(edge, "feedback"));
}
function normalEdges(edges = []) {
  return edges.filter((edge) => !isFeedbackEdge(edge));
}
function compareById(left, right) {
  return String(left).localeCompare(String(right));
}
function stableTopologicalOrder(nodes = [], edges = [], compare = compareById) {
  const ids = new Set(nodes.map((node) => node?.id).filter(Boolean));
  const executableEdges = normalEdges(edges).filter((edge) => ids.has(edge?.source) && ids.has(edge?.target));
  const incoming = new Map([...ids].map((id) => [id, 0]));
  const outgoing = new Map([...ids].map((id) => [id, []]));
  for (const edge of executableEdges) {
    incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
    outgoing.get(edge.source)?.push(edge.target);
  }
  const queue = [...ids].filter((id) => incoming.get(id) === 0);
  const order = [];
  const depth = new Map(queue.map((id) => [id, 0]));
  while (queue.length > 0) {
    queue.sort(compare);
    const id = queue.shift();
    order.push(id);
    for (const target of outgoing.get(id) ?? []) {
      depth.set(target, Math.max(depth.get(target) ?? 0, (depth.get(id) ?? 0) + 1));
      const nextIncoming = (incoming.get(target) ?? 0) - 1;
      incoming.set(target, nextIncoming);
      if (nextIncoming === 0) queue.push(target);
    }
  }
  const visited = new Set(order);
  const remaining = [...ids].filter((id) => !visited.has(id));
  const levels = Array.from({ length: Math.max(0, ...depth.values()) + 1 }, () => []);
  for (const id of order) levels[depth.get(id)].push(id);
  return {
    order,
    remaining,
    complete: order.length === ids.size,
    depth,
    levels,
    incoming,
    outgoing,
    edges: executableEdges
  };
}
function placeFlowNodes(nodes, edges, { preserve = true, x = 40, y = 80 } = {}) {
  const positioned = (node) => preserve && Number.isFinite(node.position?.x) && Number.isFinite(node.position?.y);
  if (nodes.every(positioned)) return nodes;
  const { depth, levels } = stableTopologicalOrder(nodes, edges);
  const occupied = nodes.filter(positioned).map((node) => node.position);
  const rows = /* @__PURE__ */ new Map();
  return nodes.map((node, index) => {
    if (positioned(node)) return node;
    const column = depth.get(node.id) ?? levels.length + index;
    const left = x + column * 245;
    let row = rows.get(column) ?? 0;
    while (occupied.some((p) => Math.abs(p.x - left) < 220 && Math.abs(p.y - (y + row * 160)) < 130)) row++;
    rows.set(column, row + 1);
    return { ...node, position: { x: left, y: y + row * 160 } };
  });
}

// lib/logic-semantics.js
var LOGIC_PREDICATES = Object.freeze(["truthy", "falsy", "nonEmpty"]);
var GATE_RULES = Object.freeze({
  ifElse: { minInputs: 1, maxInputs: 1, formula: "A", outputMode: "selected-branch" },
  and: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "A \u2227 B \u2227 \u2026", outputMode: "boolean-fan-out" },
  or: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "A \u2228 B \u2228 \u2026", outputMode: "boolean-fan-out" },
  not: { minInputs: 1, maxInputs: 1, formula: "\xACA", outputMode: "boolean-fan-out" },
  nand: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "\xAC(A \u2227 B \u2227 \u2026)", outputMode: "boolean-fan-out" },
  nor: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "\xAC(A \u2228 B \u2228 \u2026)", outputMode: "boolean-fan-out" },
  xor: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "A \u2295 B \u2295 \u2026 (odd parity)", outputMode: "boolean-fan-out" },
  xnor: { minInputs: 2, maxInputs: Number.POSITIVE_INFINITY, formula: "\xAC(A \u2295 B \u2295 \u2026) (even parity)", outputMode: "boolean-fan-out" }
});
function gateRule(gateType) {
  return GATE_RULES[normalizeGateType(gateType)];
}

// lib/topology-model.js
var TOPOLOGY_DATA_KEYS = Object.freeze([
  "label",
  "gateType",
  "predicate",
  "inputPredicates",
  "order"
]);
function definedEntries(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== void 0));
}
function topologyNode(node) {
  return {
    id: String(node?.id ?? ""),
    kind: String(node?.kind ?? node?.data?.kind ?? "agent"),
    data: definedEntries(Object.fromEntries(
      TOPOLOGY_DATA_KEYS.map((key) => [key, node?.data?.[key]])
    ))
  };
}
function topologyEdge(edge) {
  return definedEntries({
    id: String(edge?.id ?? ""),
    source: String(edge?.source ?? ""),
    target: String(edge?.target ?? ""),
    sourceHandle: edge?.sourceHandle ?? edge?.branch,
    targetHandle: edge?.targetHandle,
    label: edge?.autoLogicLabel ? void 0 : edge?.label,
    feedback: edge?.feedback === void 0 ? void 0 : {
      maxIterations: edge.feedback?.maxIterations,
      exitCondition: edge.feedback?.exitCondition
    }
  });
}
function topologyProjection(flow) {
  return {
    id: String(flow?.id ?? ""),
    nodes: (flow?.nodes ?? []).map(topologyNode),
    edges: (flow?.edges ?? []).map(topologyEdge),
    inputs: (flow?.inputs ?? []).map(String),
    outputs: (flow?.outputs ?? []).map(String)
  };
}
function topologySignature(flow) {
  return JSON.stringify(topologyProjection(flow));
}
function topologySyncDecision(baseFlow, draftFlow, remoteFlow) {
  const base = topologySignature(baseFlow);
  const draft = topologySignature(draftFlow);
  const remote = topologySignature(remoteFlow);
  if (remote === base) return "documents-only";
  if (remote === draft) return "already-persisted";
  if (draft === base) return "remote-advanced-clean";
  return "conflict";
}
function indexed(items) {
  return new Map(items.map((item) => [item.id, item]));
}
function changedIds(beforeItems, afterItems) {
  const before = indexed(beforeItems);
  const after = indexed(afterItems);
  const added = afterItems.filter((item) => !before.has(item.id)).map((item) => item.id);
  const removed = beforeItems.filter((item) => !after.has(item.id)).map((item) => item.id);
  const changed = afterItems.filter((item) => before.has(item.id) && JSON.stringify(before.get(item.id)) !== JSON.stringify(item)).map((item) => item.id);
  return { added, removed, changed };
}
function topologyDiff(beforeFlow, afterFlow) {
  const before = topologyProjection(beforeFlow);
  const after = topologyProjection(afterFlow);
  const nodes = changedIds(before.nodes, after.nodes);
  const edges = changedIds(before.edges, after.edges);
  const nodeOrderChanged = JSON.stringify(before.nodes.map((node) => node.id)) !== JSON.stringify(after.nodes.map((node) => node.id));
  const edgeOrderChanged = JSON.stringify(before.edges.map((edge) => edge.id)) !== JSON.stringify(after.edges.map((edge) => edge.id));
  const ioChanged = JSON.stringify([before.inputs, before.outputs]) !== JSON.stringify([after.inputs, after.outputs]);
  const count = nodes.added.length + nodes.removed.length + nodes.changed.length + edges.added.length + edges.removed.length + edges.changed.length + Number(nodeOrderChanged) + Number(edgeOrderChanged) + Number(ioChanged);
  return {
    changed: count > 0,
    count,
    nodes,
    edges,
    nodeOrderChanged,
    edgeOrderChanged,
    ioChanged
  };
}
function documentDataPatch(node) {
  if (!node?.data) return {};
  return withoutTopologyData(node.data);
}
function mergeDocumentEdits(persistedFlow, editorFlow, canvasNodes = []) {
  if (!persistedFlow) return editorFlow;
  const editorNodes = indexed(canvasNodes.map((node) => ({
    ...node,
    kind: node.kind ?? node.data?.kind
  })));
  const docs = { ...persistedFlow.docs ?? {} };
  for (const node of persistedFlow.nodes ?? []) {
    if (!editorNodes.has(node.id)) continue;
    const nextPath = editorFlow?.docs?.[node.id];
    if (typeof nextPath === "string" && nextPath.trim()) docs[node.id] = nextPath;
    else delete docs[node.id];
  }
  return {
    ...persistedFlow,
    workflowDoc: editorFlow?.workflowDoc ?? persistedFlow.workflowDoc,
    workflowContent: editorFlow?.workflowContent ?? persistedFlow.workflowContent,
    docRoot: editorFlow?.docRoot ?? persistedFlow.docRoot,
    docs,
    nodes: (persistedFlow.nodes ?? []).map((node) => {
      const editorNode = editorNodes.get(node.id);
      return editorNode ? { ...node, data: { ...node.data, ...documentDataPatch(editorNode) } } : node;
    })
  };
}
function refreshCanvasDocuments(canvasNodes, latest) {
  const saved = indexed(latest?.nodes ?? []);
  return canvasNodes.map((node) => {
    const current = saved.get(node.id);
    if (!current) return node;
    return {
      ...node,
      data: {
        ...withoutTopologyData(current.data),
        ...topologyNode(node).data,
        kind: node.data.kind,
        docPath: latest.docs?.[node.id] ?? ""
      }
    };
  });
}
function documentsChanged(base, merged) {
  if (base.workflowContent !== merged.workflowContent || base.workflowDoc !== merged.workflowDoc || base.docRoot !== merged.docRoot) return true;
  const nodes = indexed(merged.nodes);
  return base.nodes.some((node) => {
    const other = nodes.get(node.id);
    return base.docs?.[node.id] !== merged.docs?.[node.id] || node.data?.prompt !== other?.data?.prompt || node.data?.instructions !== other?.data?.instructions;
  });
}
function withoutTopologyData(data = {}) {
  const next = { ...data };
  for (const key of [...TOPOLOGY_DATA_KEYS, "kind", "docPath", "language"]) delete next[key];
  return next;
}

// src/client/graph-canvas.js
var import_react = __toESM(require("react"), 1);

// src/client/graph-model.js
function branchDisplayLabel(branch, copy) {
  return copy?.branchLabel?.[branch] ?? String(branch ?? "");
}
function flowToCanvasNodes(flow, positionOverrides) {
  return placeFlowNodes(flow?.nodes ?? [], flow?.edges ?? []).map((node) => ({
    id: node.id,
    type: "flow",
    position: positionOverrides?.[node.id] ?? node.position ?? { x: 120, y: 80 },
    data: {
      ...node.data,
      kind: node.kind,
      ...node.kind === "condition" ? { gateType: conditionGateType(node, (flow?.edges ?? []).filter((edge) => edge.source === node.id && !isFeedbackEdge(edge))) } : {},
      docPath: flow?.docs?.[node.id] ?? ""
    }
  }));
}
function flowToCanvasEdges(edges, copy) {
  return (edges ?? []).map((edge) => {
    const branch = gateBranchForEdge(edge);
    const generatedLabel = !edge.label && branch ? branchDisplayLabel(branch, copy) : null;
    return {
      ...edge,
      type: "workflow",
      ...branch ? { sourceHandle: branch } : {},
      ...edge.label ? { label: edge.label } : {},
      ...generatedLabel ? { label: generatedLabel, autoLogicLabel: true } : {}
    };
  });
}
function portableFlow(flow) {
  if (typeof flow?.id !== "string" || !flow.id.trim() || flow.id === "__proto__" || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges) || flow.nodes.some((node) => typeof node?.id !== "string" || !node.id.trim() || node.id === "__proto__" || typeof node.kind !== "string") || flow.edges.some((edge) => typeof edge?.source !== "string" || typeof edge.target !== "string")) {
    throw new Error("Expected a workflow id, nodes and edges.");
  }
  const {
    docRoot,
    sessionId,
    revision,
    originalRevision,
    revisionSource,
    publishedAt,
    createdAt,
    updatedAt,
    documentBase,
    skillPath,
    skillName,
    skillDisplayName,
    workflowStructureSignature,
    ...portable
  } = flow;
  return portable;
}
function serializeFlow(currentFlow, nodes, edges) {
  const serializedNodes = nodes.map((node) => ({
    id: node.id,
    kind: node.data.kind ?? "agent",
    position: node.position,
    data: Object.fromEntries(Object.entries(node.data).filter(([key]) => key !== "kind" && key !== "docPath" && key !== "language"))
  }));
  return {
    ...currentFlow,
    nodes: serializedNodes,
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      ...!edge.autoLogicLabel && edge.label ? { label: edge.label } : {},
      ...edge.sourceHandle === null || edge.sourceHandle === void 0 ? {} : { sourceHandle: edge.sourceHandle },
      ...edge.targetHandle === null || edge.targetHandle === void 0 ? {} : { targetHandle: edge.targetHandle },
      ...edge.feedback === void 0 ? {} : { feedback: {
        maxIterations: edge.feedback?.maxIterations,
        exitCondition: edge.feedback?.exitCondition
      } }
    })),
    inputs: serializedNodes.filter((node) => node.kind === "input").map((node) => node.id),
    outputs: serializedNodes.filter((node) => node.kind === "output").map((node) => node.id)
  };
}
function connectionProblem(nodes, edges, connection, branch = null) {
  if (!connection?.source || !connection?.target) return { valid: false, code: "invalidConnection" };
  const feedback = connection.feedback !== void 0;
  if (connection.source === connection.target && !feedback) return { valid: false, code: "selfFeedbackRequired" };
  if (edges.some((edge) => edge.source === connection.source && edge.target === connection.target && edge.id !== connection.edgeId)) {
    return { valid: false, code: "duplicateConnection" };
  }
  const sourceNode = nodes.find((node) => node.id === connection.source);
  const targetNode = nodes.find((node) => node.id === connection.target);
  if (!sourceNode || !targetNode) return { valid: false, code: "invalidConnection" };
  if (feedback || sourceNode.data?.kind !== "condition") return { valid: true, code: "ok" };
  const outgoing = edges.filter((edge) => edge.source === connection.source && !isFeedbackEdge(edge));
  const gateType = conditionGateType(sourceNode, outgoing);
  const available = availableGateBranches(gateType, outgoing, connection.edgeId ?? null);
  if (branch === null || branch === void 0) {
    if (available.length > 0) return { valid: true, code: "ok", gateType, available };
    return { valid: false, code: gateType === "ifElse" ? "ifElseFull" : "notFull", gateType, available };
  }
  const result = validateGateBranch(gateType, outgoing, branch, connection.edgeId ?? null);
  return result.valid ? { ...result, available } : result;
}
function connectionProblemMessage(problem, copy) {
  if (!problem || problem.valid) return "";
  if (problem.code === "duplicateConnection") return copy.duplicateConnection;
  if (problem.code === "ifElseFull") return copy.ifElseFull;
  if (problem.code === "gateLimit" || problem.code === "notFull") return copy.notFull;
  if (problem.code === "branchUsed") return copy.branchUsed;
  if (problem.code === "logicMismatch") return copy.gateMismatch;
  if (problem.code === "selfFeedbackRequired") return copy.selfFeedbackRequired;
  return copy.invalidConnection;
}
function graphSnapshot(nodes, edges) {
  return JSON.parse(JSON.stringify({ nodes, edges }));
}
function reconnectFlowEdge(oldEdge, connection, edges) {
  return edges.map((edge) => edge.id === oldEdge.id ? {
    ...edge,
    source: connection.source,
    target: connection.target,
    ...isFeedbackEdge(edge) ? { sourceHandle: null, targetHandle: null } : { sourceHandle: connection.sourceHandle ?? null, targetHandle: connection.targetHandle ?? null }
  } : edge);
}
function layoutNodes(nodes, edges) {
  return placeFlowNodes(nodes, edges, { preserve: false, x: 70, y: 90 });
}
function liveProgress(nodes = [], run, labels = {}) {
  const counts = { done: 0, skipped: 0, failed: 0 };
  for (const node of nodes) {
    const status = run?.steps?.[node.id]?.status;
    if (Object.hasOwn(counts, status)) counts[status]++;
  }
  return {
    total: nodes.length,
    resolved: counts.done + counts.skipped + counts.failed,
    detail: Object.entries(counts).map(([key, count]) => `${labels[key] ?? key} ${count}`).join(" \xB7 ")
  };
}

// src/client/graph-canvas.js
function FlowNode({ data, selected, copy, runStatus }) {
  const kind = data.kind ?? "agent";
  const kindLabel = kind === "condition" ? `${copy.nodeKind[kind]} \xB7 ${copy.gateType[normalizeGateType(data.gateType)]}` : copy.nodeKind[kind] ?? kind;
  const preview = String(data.prompt ?? data.instructions ?? "").replace(/^# [^\n]*\n+/, "").trim();
  const children = [
    import_react.default.createElement("div", { key: "kind", className: "df-node__kind" }, kindLabel),
    import_react.default.createElement("div", { key: "label", className: "df-node__label" }, String(data.label ?? kind)),
    preview ? import_react.default.createElement("div", { key: "prompt", className: "df-node__prompt" }, preview) : null,
    data.docPath ? import_react.default.createElement("div", { key: "file", className: "df-node__file" }, String(data.docPath)) : null,
    runStatus ? import_react.default.createElement("span", { key: "run", className: `df-node__run is-${runStatus}` }, String(copy.liveRunStepStatus?.[runStatus] ?? runStatus)) : null
  ];
  return import_react.default.createElement("div", { className: `df-node df-node--${kind}${selected ? " is-selected" : ""}` }, children);
}
var GRAPH_NODE_WIDTH = 208;
var GRAPH_NODE_HEIGHT = 116;
var GRAPH_MIN_ZOOM = 0.1;
var GRAPH_MAX_ZOOM = 2.5;
function runStepMap(run) {
  const steps = run?.steps;
  if (!steps) return /* @__PURE__ */ new Map();
  if (Array.isArray(steps)) return new Map(steps.filter((step) => step?.stepId).map((step) => [step.stepId, step]));
  if (typeof steps === "object") return new Map(Object.entries(steps));
  return /* @__PURE__ */ new Map();
}
function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}
function connectionTargetAt(clientX, clientY) {
  const element = document.elementFromPoint(clientX, clientY);
  return element?.closest?.("[data-df-connect-target-id]")?.getAttribute("data-df-connect-target-id") ?? null;
}
function feedbackLane(edges, edge) {
  if (!isFeedbackEdge(edge)) return 0;
  return Math.max(0, edges.filter(isFeedbackEdge).indexOf(edge));
}
function graphEdgeGeometry(edge, byId, lane = 0) {
  const source = byId.get(edge.source);
  const target = byId.get(edge.target);
  if (!source || !target) return null;
  const start = { x: source.position.x + GRAPH_NODE_WIDTH, y: source.position.y + GRAPH_NODE_HEIGHT / 2 };
  const end = { x: target.position.x, y: target.position.y + GRAPH_NODE_HEIGHT / 2 };
  if (edge.source === edge.target) {
    const loopX = source.position.x + GRAPH_NODE_WIDTH + 72 + lane * 24;
    const loopY = source.position.y - 58 - lane * 20;
    return {
      start,
      end,
      bounds: { minX: source.position.x, minY: loopY, maxX: loopX, maxY: source.position.y + GRAPH_NODE_HEIGHT },
      label: { x: loopX + 4, y: loopY + 12 },
      path: `M ${start.x} ${start.y} C ${loopX} ${start.y}, ${loopX} ${loopY}, ${source.position.x + GRAPH_NODE_WIDTH / 2} ${loopY} C ${source.position.x - 32} ${loopY}, ${source.position.x - 32} ${end.y}, ${end.x} ${end.y}`
    };
  }
  const reverse = end.x < start.x || isFeedbackEdge(edge);
  const bend = reverse ? Math.max(108, Math.abs(end.x - start.x) * 0.56) + lane * 28 : Math.max(54, Math.abs(end.x - start.x) * 0.46) + lane * 16;
  const lift = reverse ? -72 - lane * 28 : lane * 12;
  return {
    start,
    end,
    bounds: {
      minX: Math.min(start.x, end.x, start.x - (reverse ? bend : 0)),
      minY: Math.min(start.y, end.y, start.y + lift, end.y + lift),
      maxX: Math.max(start.x, end.x, start.x + bend),
      maxY: Math.max(start.y, end.y, start.y + lift, end.y + lift)
    },
    label: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + lift / 2 },
    path: reverse ? `M ${start.x} ${start.y} C ${start.x + bend} ${start.y + lift}, ${end.x - bend} ${end.y + lift}, ${end.x} ${end.y}` : `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`
  };
}
function GraphCanvas({
  nodes,
  edges,
  copy,
  run,
  selectedNode,
  selectedEdge,
  onInit,
  onNodeDragStart,
  onNodeMove,
  onNodeSelect,
  onEdgeSelect,
  onPaneClick,
  onConnect,
  onConnectionRejected,
  isValidConnection,
  fitLabel,
  zoomInLabel,
  zoomOutLabel
}) {
  const rootRef = import_react.default.useRef(null);
  const cleanupRef = import_react.default.useRef(null);
  const viewportRef = import_react.default.useRef({ x: 32, y: 32, zoom: 0.8 });
  const viewportAnimationRef = import_react.default.useRef(null);
  const markerIdRef = import_react.default.useRef(`df-arrow-${Math.random().toString(36).slice(2, 10)}`);
  const [viewport, setViewport] = (0, import_react.useState)({ x: 32, y: 32, zoom: 0.8 });
  const [panning, setPanning] = (0, import_react.useState)(false);
  const [draggingNode, setDraggingNode] = (0, import_react.useState)(null);
  const [liveDrag, setLiveDrag] = (0, import_react.useState)(null);
  const [connectionDraft, setConnectionDraft] = (0, import_react.useState)(null);
  const renderNodes = (0, import_react.useMemo)(() => liveDrag ? nodes.map((node) => node.id === liveDrag.id ? { ...node, position: liveDrag.position } : node) : nodes, [nodes, liveDrag]);
  const runSteps = (0, import_react.useMemo)(() => runStepMap(run), [run]);
  const runIsActive = run?.status === "running";
  const nodesRef = import_react.default.useRef(renderNodes);
  (0, import_react.useEffect)(() => {
    nodesRef.current = renderNodes;
  }, [renderNodes]);
  const byId = (0, import_react.useMemo)(() => new Map(renderNodes.map((node) => [node.id, node])), [renderNodes]);
  const updateViewport = (0, import_react.useCallback)((value) => {
    setViewport((current) => {
      const next = typeof value === "function" ? value(current) : value;
      viewportRef.current = next;
      return next;
    });
  }, []);
  const cancelViewportAnimation = (0, import_react.useCallback)(() => {
    const active = viewportAnimationRef.current;
    if (!active) return;
    cancelAnimationFrame(active.frame);
    viewportAnimationRef.current = null;
  }, []);
  const animateViewport = (0, import_react.useCallback)((target, duration = 0) => {
    cancelViewportAnimation();
    const milliseconds = Math.max(0, Number(duration) || 0);
    if (milliseconds === 0) {
      updateViewport(target);
      return;
    }
    const start = viewportRef.current;
    const startedAt = performance.now();
    const active = { frame: 0 };
    viewportAnimationRef.current = active;
    const tick = (now) => {
      if (viewportAnimationRef.current !== active) return;
      const progress = clamp((now - startedAt) / milliseconds, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      updateViewport({
        x: start.x + (target.x - start.x) * eased,
        y: start.y + (target.y - start.y) * eased,
        zoom: start.zoom + (target.zoom - start.zoom) * eased
      });
      if (progress < 1) active.frame = requestAnimationFrame(tick);
      else viewportAnimationRef.current = null;
    };
    active.frame = requestAnimationFrame(tick);
  }, [cancelViewportAnimation, updateViewport]);
  const stopGesture = (0, import_react.useCallback)(() => {
    cancelViewportAnimation();
    cleanupRef.current?.();
    cleanupRef.current = null;
    setPanning(false);
    setDraggingNode(null);
    setLiveDrag(null);
  }, [cancelViewportAnimation]);
  (0, import_react.useEffect)(() => stopGesture, [stopGesture]);
  const fitView = (0, import_react.useCallback)((options = {}) => {
    const rect = rootRef.current?.getBoundingClientRect();
    const nodes2 = nodesRef.current;
    if (!rect || nodes2.length === 0) return;
    const requestedIds = new Set((options.nodes ?? []).map((node) => typeof node === "string" ? node : node?.id).filter(Boolean));
    const visibleNodes = requestedIds.size > 0 ? nodes2.filter((node) => requestedIds.has(node.id)) : nodes2;
    if (visibleNodes.length === 0) return;
    const selectedNodes = new Map(visibleNodes.map((node) => [node.id, node]));
    const bounds = visibleNodes.map((node) => ({
      minX: node.position.x,
      minY: node.position.y,
      maxX: node.position.x + GRAPH_NODE_WIDTH,
      maxY: node.position.y + GRAPH_NODE_HEIGHT
    }));
    edges.filter((edge) => selectedNodes.has(edge.source) && selectedNodes.has(edge.target)).forEach((edge) => {
      const geometry = graphEdgeGeometry(edge, selectedNodes, feedbackLane(edges, edge));
      if (geometry?.bounds) bounds.push(geometry.bounds);
    });
    const minX = Math.min(...bounds.map((bound) => bound.minX));
    const minY = Math.min(...bounds.map((bound) => bound.minY));
    const maxX = Math.max(...bounds.map((bound) => bound.maxX));
    const maxY = Math.max(...bounds.map((bound) => bound.maxY));
    const paddingRatio = Number(options.padding ?? 0.16);
    const padding = clamp(Math.min(rect.width, rect.height) * paddingRatio, 18, 42);
    const minZoom = Number(options.minZoom ?? GRAPH_MIN_ZOOM);
    const maxZoom = Number(options.maxZoom ?? 1.15);
    const graphWidth = Math.max(1, maxX - minX);
    const graphHeight = Math.max(1, maxY - minY);
    const zoom = clamp(Math.min((rect.width - padding * 2) / graphWidth, (rect.height - padding * 2) / graphHeight), minZoom, maxZoom);
    animateViewport({
      x: (rect.width - graphWidth * zoom) / 2 - minX * zoom,
      y: (rect.height - graphHeight * zoom) / 2 - minY * zoom,
      zoom
    }, options.duration);
  }, [animateViewport, edges]);
  const focusNode = (0, import_react.useCallback)((id, options = {}) => {
    const rect = rootRef.current?.getBoundingClientRect();
    const node = nodesRef.current.find((candidate) => candidate.id === id);
    if (!rect || !node) return;
    const zoom = clamp(Number(options.zoom ?? Math.max(viewportRef.current.zoom, 0.96)), GRAPH_MIN_ZOOM, 1.15);
    animateViewport({
      x: rect.width / 2 - (node.position.x + GRAPH_NODE_WIDTH / 2) * zoom,
      y: rect.height / 2 - (node.position.y + GRAPH_NODE_HEIGHT / 2) * zoom,
      zoom
    }, options.duration ?? 720);
  }, [animateViewport]);
  const screenCenter = (0, import_react.useCallback)(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 160, y: 120 };
    const view = viewportRef.current;
    return {
      x: Math.round((rect.width / 2 - view.x) / view.zoom - GRAPH_NODE_WIDTH / 2),
      y: Math.round((rect.height / 2 - view.y) / view.zoom - GRAPH_NODE_HEIGHT / 2)
    };
  }, []);
  (0, import_react.useEffect)(() => {
    onInit?.({ fitView, focusNode, screenCenter });
  }, [fitView, focusNode, onInit, screenCenter]);
  const screenToWorld = (0, import_react.useCallback)((clientX, clientY) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - viewport.x) / viewport.zoom,
      y: (clientY - rect.top - viewport.y) / viewport.zoom
    };
  }, [viewport]);
  const zoomAtCenter = (0, import_react.useCallback)((factor) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    cancelViewportAnimation();
    updateViewport((current) => {
      const zoom = clamp(current.zoom * factor, GRAPH_MIN_ZOOM, GRAPH_MAX_ZOOM);
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      return {
        x: centerX - (centerX - current.x) * (zoom / current.zoom),
        y: centerY - (centerY - current.y) * (zoom / current.zoom),
        zoom
      };
    });
  }, [cancelViewportAnimation, updateViewport]);
  const beginPan = (0, import_react.useCallback)((event) => {
    if (event.button !== 0 || event.target.closest?.(".df-graph__node,.df-graph__controls")) return;
    event.preventDefault();
    stopGesture();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = viewportRef.current;
    setPanning(true);
    let moved = false;
    const move = (next) => {
      const dx = next.clientX - startX;
      const dy = next.clientY - startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      updateViewport({ x: origin.x + dx, y: origin.y + dy, zoom: origin.zoom });
    };
    const up = () => {
      if (!moved) onPaneClick?.();
      stopGesture();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [onPaneClick, stopGesture, updateViewport]);
  const beginNodeDrag = (0, import_react.useCallback)((node, event) => {
    if (event.button !== 0 || event.target.closest?.(".df-graph__handle")) return;
    event.preventDefault();
    event.stopPropagation();
    stopGesture();
    onNodeSelect?.(node.id);
    onNodeDragStart?.();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = node.position;
    setDraggingNode(node.id);
    setLiveDrag({ id: node.id, position: origin });
    let latest = origin;
    const move = (next) => {
      latest = {
        x: origin.x + (next.clientX - startX) / viewportRef.current.zoom,
        y: origin.y + (next.clientY - startY) / viewportRef.current.zoom
      };
      setLiveDrag({ id: node.id, position: latest });
    };
    const up = () => {
      if (latest !== origin) onNodeMove?.(node.id, latest);
      setLiveDrag(null);
      stopGesture();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [onNodeDragStart, onNodeMove, onNodeSelect, stopGesture]);
  const beginConnection = (0, import_react.useCallback)((source, event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    stopGesture();
    const sourceNode = byId.get(source);
    if (!sourceNode) return;
    const start = { x: sourceNode.position.x + GRAPH_NODE_WIDTH, y: sourceNode.position.y + GRAPH_NODE_HEIGHT / 2 };
    setConnectionDraft({ source, start, end: start, hoverTarget: null });
    const move = (next) => setConnectionDraft((draft) => draft ? {
      ...draft,
      end: screenToWorld(next.clientX, next.clientY),
      hoverTarget: connectionTargetAt(next.clientX, next.clientY)
    } : null);
    const up = (next) => {
      const target = connectionTargetAt(next.clientX, next.clientY);
      const connection = { source, target, sourceHandle: null, targetHandle: null };
      if (target) {
        if (target === source || (isValidConnection?.(connection) ?? true)) onConnect?.(connection);
        else onConnectionRejected?.(connection);
      }
      setConnectionDraft(null);
      stopGesture();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    cleanupRef.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [byId, isValidConnection, onConnect, onConnectionRejected, screenToWorld, stopGesture]);
  (0, import_react.useEffect)(() => {
    const canvas = rootRef.current;
    if (!canvas) return void 0;
    const onCanvasWheel = (event) => {
      event.preventDefault();
      cancelViewportAnimation();
      const deltaY = Number.isFinite(event.deltaY) ? event.deltaY : 0;
      const deltaX = Number.isFinite(event.deltaX) ? event.deltaX : 0;
      const delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
      if (!delta) return;
      const rect = canvas.getBoundingClientRect();
      const cursorX = event.clientX - rect.left;
      const cursorY = event.clientY - rect.top;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
      const factor = Math.exp(-delta * unit * 12e-4);
      updateViewport((current) => {
        const zoom = clamp(current.zoom * factor, GRAPH_MIN_ZOOM, GRAPH_MAX_ZOOM);
        if (zoom === current.zoom) return current;
        return {
          x: cursorX - (cursorX - current.x) * (zoom / current.zoom),
          y: cursorY - (cursorY - current.y) * (zoom / current.zoom),
          zoom
        };
      });
    };
    canvas.addEventListener("wheel", onCanvasWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onCanvasWheel);
  }, [cancelViewportAnimation, updateViewport]);
  const edgeElements = [];
  for (const edge of edges) {
    const geometry = graphEdgeGeometry(edge, byId, feedbackLane(edges, edge));
    if (!geometry) continue;
    const selected = selectedEdge === edge.id;
    const sourceRun = runSteps.get(edge.source)?.status ?? null;
    const targetRun = runSteps.get(edge.target)?.status ?? null;
    const traversed = !isFeedbackEdge(edge) || (run?.history ?? []).some((event, index, history) => event.stepId === edge.target && event.status === "running" && history.slice(0, index).some((prior) => prior.stepId === edge.source && ["done", "failed"].includes(prior.status)));
    const reached = traversed && (sourceRun === "done" || isFeedbackEdge(edge) && sourceRun === "failed");
    const edgeRunActive = runIsActive && reached && targetRun === "running";
    const edgeRunDone = reached && targetRun === "done";
    const edgeRunFailed = reached && targetRun === "failed";
    const edgeRunClass = edgeRunActive ? " is-run-active" : edgeRunFailed ? " is-run-failed" : edgeRunDone ? " is-run-done" : "";
    const displayLabel = isFeedbackEdge(edge) ? `${copy.feedbackEdgeLabel} ${edge.feedback?.maxIterations ?? "?"}` : edge.autoLogicLabel ? branchDisplayLabel(gateBranchForEdge(edge), copy) : edge.label;
    edgeElements.push(
      import_react.default.createElement(
        "g",
        { key: edge.id, className: "df-graph__edge-group", "data-edge-id": edge.id },
        import_react.default.createElement("path", {
          className: `df-graph__edge${isFeedbackEdge(edge) ? " is-feedback" : ""}${selected ? " is-selected" : ""}${edgeRunClass}`,
          d: geometry.path,
          markerEnd: `url(#${markerIdRef.current})`
        }),
        import_react.default.createElement("path", {
          className: "df-graph__edge-hit",
          d: geometry.path,
          onPointerDown: (event) => event.stopPropagation(),
          onClick: (event) => {
            event.stopPropagation();
            onEdgeSelect?.(edge.id);
          }
        }),
        displayLabel ? import_react.default.createElement(
          "g",
          { transform: `translate(${geometry.label.x} ${geometry.label.y})` },
          import_react.default.createElement("rect", { className: "df-graph__label-bg", x: -18, y: -10, width: 36, height: 20, rx: 7 }),
          import_react.default.createElement("text", { className: "df-graph__label", x: 0, y: 1 }, String(displayLabel))
        ) : null
      )
    );
  }
  if (connectionDraft) {
    const bend = Math.max(54, Math.abs(connectionDraft.end.x - connectionDraft.start.x) * 0.46);
    edgeElements.push(import_react.default.createElement("path", {
      key: "connection-draft",
      className: "df-graph__connection",
      d: `M ${connectionDraft.start.x} ${connectionDraft.start.y} C ${connectionDraft.start.x + bend} ${connectionDraft.start.y}, ${connectionDraft.end.x - bend} ${connectionDraft.end.y}, ${connectionDraft.end.x} ${connectionDraft.end.y}`
    }));
  }
  return import_react.default.createElement(
    "div",
    {
      ref: rootRef,
      className: `df-canvas${panning ? " is-panning" : ""}`,
      onPointerDown: beginPan
    },
    import_react.default.createElement(
      "div",
      {
        className: `df-graph__stage${viewport.zoom < 0.72 ? " is-overview" : ""}`,
        style: {
          transform: `translate(${viewport.x}px,${viewport.y}px) scale(${viewport.zoom})`,
          "--df-node-title": `${clamp(12 / viewport.zoom, 14, 32)}px`,
          "--df-node-meta": `${clamp(9 / viewport.zoom, 10, 17)}px`
        }
      },
      import_react.default.createElement(
        "svg",
        { className: "df-graph__edges", width: 1, height: 1, "aria-label": "Workflow arrows" },
        import_react.default.createElement(
          "defs",
          null,
          import_react.default.createElement("marker", {
            id: markerIdRef.current,
            markerWidth: 10,
            markerHeight: 10,
            refX: 9,
            refY: 5,
            orient: "auto",
            markerUnits: "strokeWidth",
            viewBox: "0 0 10 10"
          }, import_react.default.createElement("path", { d: "M 0 0 L 10 5 L 0 10 Z", fill: "var(--df-brand)" }))
        ),
        edgeElements
      ),
      renderNodes.map((node) => {
        const runStatus = runSteps.get(node.id)?.status ?? null;
        return import_react.default.createElement(
          "div",
          {
            key: node.id,
            className: `df-graph__node${draggingNode === node.id ? " is-dragging" : ""}${connectionDraft?.hoverTarget === node.id ? " is-connect-target" : ""}${runStatus ? ` is-run-${runStatus}` : ""}`,
            style: { left: `${node.position.x}px`, top: `${node.position.y}px` },
            "data-node-id": node.id,
            title: String(node.data.label ?? node.id),
            "data-df-connect-target-id": node.id,
            onPointerDown: (event) => beginNodeDrag(node, event),
            onClick: (event) => {
              event.stopPropagation();
              onNodeSelect?.(node.id);
            }
          },
          import_react.default.createElement(FlowNode, { data: node.data, selected: selectedNode === node.id, copy, runStatus }),
          import_react.default.createElement("button", {
            type: "button",
            className: "df-graph__handle df-graph__handle--target",
            "data-df-target-id": node.id,
            "aria-label": `Connect into ${String(node.data.label ?? node.id)}`,
            onPointerDown: (event) => event.stopPropagation()
          }),
          import_react.default.createElement("button", {
            type: "button",
            className: "df-graph__handle df-graph__handle--source",
            "data-df-source-id": node.id,
            "aria-label": `Connect from ${String(node.data.label ?? node.id)}`,
            onPointerDown: (event) => beginConnection(node.id, event)
          })
        );
      })
    ),
    import_react.default.createElement(
      "div",
      { className: "df-graph__controls" },
      import_react.default.createElement("button", { type: "button", title: zoomInLabel, "aria-label": zoomInLabel, onClick: () => zoomAtCenter(1.2) }, "+"),
      import_react.default.createElement("button", { type: "button", title: zoomOutLabel, "aria-label": zoomOutLabel, onClick: () => zoomAtCenter(1 / 1.2) }, "\u2212"),
      import_react.default.createElement("button", { type: "button", title: fitLabel, "aria-label": fitLabel, onClick: () => fitView({}) }, "\u2299")
    )
  );
}

// src/client/i18n.js
function localeLanguage(localeService) {
  try {
    const snapshot = localeService?.getLocale?.();
    const active = String(snapshot?.active ?? "");
    if (active) return active.toLowerCase().startsWith("zh") ? "zh" : "en";
  } catch {
  }
  return browserLanguage();
}
function browserLanguage() {
  try {
    return String(navigator.language ?? "en").toLowerCase().startsWith("zh") ? "zh" : "en";
  } catch {
    return "en";
  }
}
function text(language) {
  return language === "zh" ? {
    view: "DeepSeek Flow",
    studio: "\u6D41\u7A0B\u8BBE\u8BA1",
    editorPanel: "\u7F16\u8F91\u5668",
    versions: "\u7248\u672C\u5386\u53F2",
    noVersions: "\u6682\u65E0\u66F4\u65E9\u7684\u7248\u672C\u3002",
    versionRetention: "\u56FA\u5B9A\u4FDD\u7559\u539F\u521D\u7248\u548C\u6700\u8FD1 5 \u4E2A\u5386\u53F2\u7248\u672C\u3002\u56DE\u9000\u4F1A\u751F\u6210\u65B0\u7684\u5F53\u524D\u7248\u672C\u3002",
    originalVersion: "\u539F\u521D\u7248",
    earliestVersion: "\u6700\u65E9\u53EF\u7528\u7248",
    restoredVersion: "\u56DE\u9000",
    rsiApplied: "\u4E0B\u4E00\u8F6E\u5019\u9009\u5DF2\u4FDD\u5B58\u5E76\u542F\u7528",
    rsiRolledBack: "\u5019\u9009\u672A\u80DC\u8FC7\u57FA\u7EBF\uFF0C\u5DF2\u56DE\u6EDA",
    restoreVersion: "\u6062\u590D\u4E3A\u65B0\u7248\u672C",
    liveRun: "\u5B9E\u65F6\u8FDB\u5EA6",
    liveCount: "\u5DF2\u62A5\u544A\u7ED3\u679C\u7684\u6B65\u9AA4",
    evaluations: "\u6700\u8FD1\u7684\u8BC4\u4F30",
    acceptedScore: "\u5DF2\u91C7\u7528",
    candidateScore: "\u5019\u9009",
    awaitingRun: "\u7B49\u5F85\u4E0B\u4E00\u6B21\u8FD0\u884C",
    rsiIdle: "\u6682\u65E0\u8BC4\u4F30",
    userFeedback: "\u7528\u6237\u53CD\u9988",
    passed: "\u901A\u8FC7",
    failedScore: "\u672A\u901A\u8FC7",
    closeScores: "\u5173\u95ED",
    liveRunIdle: "\u6682\u65E0\u5B9E\u65F6\u8FDB\u5EA6",
    liveRunHint: "\u7B49\u5F85\u5F53\u524D\u4F1A\u8BDD\u4E0A\u62A5\u7B2C\u4E00\u4E2A\u6B65\u9AA4",
    liveRunCurrent: "\u5F53\u524D\u6B65\u9AA4",
    liveRunFocus: "\u5B9A\u4F4D\u5F53\u524D\u6B65\u9AA4",
    liveRunStatus: {
      running: "\u6267\u884C\u4E2D",
      completed: "\u5DF2\u5B8C\u6210",
      failed: "\u5931\u8D25",
      cancelled: "\u5DF2\u53D6\u6D88"
    },
    liveRunStepStatus: {
      running: "\u6267\u884C\u4E2D",
      done: "\u5DF2\u5B8C\u6210",
      failed: "\u5931\u8D25",
      skipped: "\u5DF2\u8DF3\u8FC7"
    },
    ready: "\u5C31\u7EEA",
    saving: "\u4FDD\u5B58\u4E2D\u2026",
    saved: "\u5DF2\u4FDD\u5B58",
    autoSaving: "\u6B63\u5728\u540C\u6B65 Markdown\u2026",
    autoSaved: "Markdown \u5DF2\u5199\u5165",
    shared: "\u5171\u4EAB",
    flowSwitcherTitle: "\u5207\u6362\u5DE5\u4F5C\u6D41",
    flowSwitcherEmpty: "\u6682\u65E0\u5DE5\u4F5C\u6D41",
    flowSwitcherPlaceholder: "\u9009\u62E9\u5DE5\u4F5C\u6D41\u2026",
    flowGroupCurrent: "\u5F53\u524D Session",
    flowGroupShared: "\u5171\u4EAB\u6A21\u677F",
    flowGroupHistory: "\u5176\u4ED6 Session",
    noFlowWithHistory: "\u672C Session \u8FD8\u6CA1\u6709\u5DE5\u4F5C\u6D41",
    emptyFlowHintWithHistory: "\u4ECE\u4E0A\u65B9\u4E0B\u62C9\u83DC\u5355\u9009\u62E9\u4E00\u4E2A\u5386\u53F2\u5DE5\u4F5C\u6D41\uFF0C\u9009\u62E9\u201C\u6587\u4EF6 \u2192 \u5BFC\u5165 JSON\u201D\uFF0C\u6216\u56DE\u5230 Session \u8BA9 Agent \u7528 flow_create \u65B0\u5EFA",
    flowNotFound: "\u672A\u627E\u5230\u8BE5\u5DE5\u4F5C\u6D41",
    fileMenu: "\u6587\u4EF6",
    importLabel: "\u5BFC\u5165 JSON",
    exportLabel: "\u5BFC\u51FA JSON",
    save: "\u4FDD\u5B58",
    topologyApply: "\u5E94\u7528\u4FEE\u6539",
    topologyApplyTitle: "\u5E94\u7528\u8FD9\u6B21\u62D3\u6251\u4FEE\u6539\uFF1F",
    topologyApplyWarning: "\u6D41\u7A0B\u6846\u3001\u903B\u8F91\u95E8\u548C\u7BAD\u5934\u4F1A\u5148\u7ECF\u8FC7\u786E\u5B9A\u6027\u6821\u9A8C\uFF0C\u518D\u4EA4\u7ED9\u5F53\u524D\u4E3B Session \u7ED1\u5B9A\u7684 Agent \u5BA1\u67E5\u5E76\u5728\u5FC5\u8981\u65F6\u91CD\u6784\uFF1B\u5168\u90E8\u901A\u8FC7\u540E\u624D\u539F\u5B50\u4FDD\u5B58\u3002Agent \u4E0D\u4F1A\u6539\u5199\u73B0\u6709 Markdown \u6B63\u6587\uFF0C\u7CFB\u7EDF\u751F\u6210\u7684\u62D3\u6251\u7D22\u5F15\u4F1A\u968F\u7ED3\u6784\u540C\u6B65\u3002",
    topologyApplyConfirm: "\u786E\u8BA4\u5E76\u4EA4\u7ED9\u4E3B Session",
    topologyPending: "\u8BF7\u5148\u4FDD\u5B58\u5DE5\u4F5C\u6D41\uFF08\u62D3\u6251\u4FEE\u6539\u5C1A\u672A\u5E94\u7528\uFF09",
    topologyApplying: "\u4E3B Session \u6821\u9A8C\u91CD\u6784\u4E2D\u2026",
    topologyApplied: "\u62D3\u6251\u4FEE\u6539\u5DF2\u6821\u9A8C\u5E76\u5E94\u7528",
    topologyAppliedWithNewDraft: "\u5DF2\u5E94\u7528\u63D0\u4EA4\u65F6\u7684\u62D3\u6251\uFF1B\u5BA1\u67E5\u671F\u95F4\u4EA7\u751F\u7684\u65B0\u4FEE\u6539\u4ECD\u662F\u5F85\u5E94\u7528\u8349\u7A3F",
    topologyApplyFailed: "\u62D3\u6251\u672A\u5199\u5165\uFF0C\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF1A",
    topologyApplyFirst: "\u8BF7\u5148\u5E94\u7528\u65B0\u5DE5\u4F5C\u6D41\u62D3\u6251\uFF0C\u518D\u4FDD\u5B58\u5176 Markdown",
    topologyNoChanges: "\u6CA1\u6709\u9700\u8981\u5E94\u7528\u7684\u62D3\u6251\u4FEE\u6539",
    topologyAlreadyPersisted: "\u4E3B Session \u5DF2\u4FDD\u5B58\u76F8\u540C\u62D3\u6251\uFF0C\u753B\u5E03\u5DF2\u76F4\u63A5\u540C\u6B65\uFF0C\u65E0\u9700\u518D\u6B21\u5BA1\u6838",
    topologySessionSynced: "\u5DF2\u540C\u6B65\u4E3B Session \u4FDD\u5B58\u7684\u6700\u65B0\u62D3\u6251",
    documentSessionConflict: "\u4F1A\u8BDD\u5DF2\u66F4\u65B0\u6587\u6863\u3002\u5DF2\u4FDD\u7559\u4F60\u7684\u672A\u4FDD\u5B58\u5185\u5BB9\uFF0C\u8BF7\u5148\u590D\u5236\u4FEE\u6539\uFF0C\u91CD\u65B0\u52A0\u8F7D\u540E\u5408\u5E76\u3002",
    topologySessionConflict: "\u4E3B Session \u548C\u753B\u5E03\u90FD\u6709\u65B0\u7684\u62D3\u6251\u4FEE\u6539\uFF1B\u5DF2\u4FDD\u7559\u753B\u5E03\u8349\u7A3F\uFF0C\u8BF7\u5148\u5408\u5E76\u540E\u518D\u5E94\u7528",
    activeFlowFollowed: "\u5DF2\u8DDF\u968F DSF Skill \u5207\u6362\u5230\u5DE5\u4F5C\u6D41",
    activeFlowFollowSkipped: "DSF Skill \u5DF2\u6FC0\u6D3B\u65B0\u5DE5\u4F5C\u6D41\uFF1B\u5F53\u524D\u6709\u672A\u4FDD\u5B58\u4FEE\u6539\uFF0C\u4FDD\u5B58\u6216\u653E\u5F03\u540E\u518D\u5207\u6362",
    residentToggleLabel: "\u5E38\u9A7B Skill",
    residentShort: "\u5E38\u9A7B",
    documentsShort: "\u6587\u6863",
    residentOn: "\u5DF2\u5F00\u542F",
    residentOff: "\u5DF2\u5173\u95ED",
    residentUndecided: "\u672A\u9009\u62E9",
    residentToggleTitle: "\u5E38\u9A7B Skill\uFF1A\u5F00\u542F\u540E DeepSeek Flow \u59CB\u7EC8\u751F\u6548\uFF0C\u5E76\u63A5\u7BA1 skill-creator",
    residentTitle: "\u8981\u628A DeepSeek Flow \u8BBE\u4E3A\u5E38\u9A7B Skill \u5417\uFF1F",
    residentDescription: "\u5E38\u9A7B Skill \u4F1A\u5728\u6BCF\u4E2A\u4F1A\u8BDD\u4E2D\u65E0\u9700\u659C\u6760\u8C03\u7528\u3001\u65E0\u9700\u6309\u9700\u52A0\u8F7D\u5C31\u59CB\u7EC8\u751F\u6548\uFF0C\u5E76\u63A5\u7BA1\u5185\u7F6E\u7684 skill-creator\uFF1A\u4E4B\u540E\u6240\u6709\u521B\u5EFA\u3001\u8BBE\u8BA1\u3001\u4FEE\u6539\u6216\u6253\u5305 skill \u7684\u5DE5\u4F5C\u90FD\u7531 DeepSeek Flow \u5B8C\u6210\u3002\u4E4B\u540E\u53EF\u4EE5\u968F\u65F6\u5728\u5DE5\u5177\u680F\u5F00\u5173\u3002",
    residentEnable: "\u5F00\u542F\u5E38\u9A7B",
    residentDisable: "\u6682\u4E0D\u5F00\u542F",
    residentEnabledMessage: "\u5E38\u9A7B Skill \u5DF2\u5F00\u542F\uFF1ADeepSeek Flow \u5DF2\u63A5\u7BA1 skill-creator",
    residentDisabledMessage: "\u5E38\u9A7B Skill \u5DF2\u5173\u95ED\uFF1A\u6062\u590D\u6B63\u5E38 skill \u6A21\u5F0F",
    hiddenFinalizeApplying: "\u6B63\u5728\u76F4\u63A5\u5B9A\u7A3F\u5916\u90E8\u6587\u4EF6\u4FEE\u6539\u2026",
    hiddenFinalizeApplied: "\u5916\u90E8\u6587\u4EF6\u4FEE\u6539\u5DF2\u76F4\u63A5\u5B9A\u7A3F\uFF0C\u65E0\u9700\u518D\u6B21\u4EA4\u7ED9\u4E3B Session",
    hiddenFinalizeFailed: "\u81EA\u52A8\u5B9A\u7A3F\u672A\u5B8C\u6210\uFF0C\u5DF2\u4FDD\u7559\u666E\u901A\u5E94\u7528\u6D41\u7A0B\uFF1A",
    topologyNodes: "\u6D41\u7A0B\u6846",
    topologyEdges: "\u7BAD\u5934",
    undo: "\u64A4\u9500",
    redo: "\u91CD\u505A",
    tidy: "\u4E00\u952E\u6574\u7406",
    flow: "\u5DE5\u4F5C\u6D41",
    documents: "\u5DE5\u4F5C\u6D41\u6587\u6863",
    workflowDoc: "\u603B\u63A7\u6D41\u7A0B",
    stepDocs: "\u5206\u6B65\u5DE5\u4F5C\u533A",
    openDocument: "\u9009\u62E9\u4E00\u4E2A Markdown \u6587\u4EF6\u8FDB\u884C\u7F16\u8F91",
    markdownContent: "Markdown \u5185\u5BB9",
    docRoot: "\u6587\u6863\u5DE5\u4F5C\u533A",
    filePath: "\u6587\u4EF6",
    documentFirst: "\u6587\u6863\u4F18\u5148",
    documentFirstNote: "\u6309 WORKFLOW.md \u7684\u8DEF\u7531\u8BFB\u53D6\u5F53\u524D\u6B65\u9AA4\u3002",
    collapseDocs: "\u6536\u8D77\u5DE5\u4F5C\u6D41\u6587\u6863",
    expandDocs: "\u5C55\u5F00\u5DE5\u4F5C\u6D41\u6587\u6863",
    resizeDocs: "\u62D6\u52A8\u8C03\u6574\u6587\u6863\u680F\u5BBD\u5EA6\uFF1B\u53CC\u51FB\u6536\u8D77\u6216\u5C55\u5F00",
    collapseEditor: "\u6536\u8D77 Markdown \u7F16\u8F91\u5668",
    expandEditor: "\u5C55\u5F00 Markdown \u7F16\u8F91\u5668",
    resizeEditor: "\u62D6\u52A8\u8C03\u6574\u7F16\u8F91\u5668\u5BBD\u5EA6\uFF1B\u53CC\u51FB\u6536\u8D77\u6216\u5C55\u5F00",
    resizeAssistant: "\u62D6\u52A8\u8C03\u6574\u52A9\u624B\u9AD8\u5EA6\uFF1B\u53CC\u51FB\u6536\u8D77\u6216\u5C55\u5F00",
    fitAll: "\u663E\u793A\u5168\u56FE",
    zoomIn: "\u653E\u5927",
    zoomOut: "\u7F29\u5C0F",
    addNode: "\u6DFB\u52A0\u8282\u70B9",
    connectHint: "\u9009\u4E2D\u8FDE\u7EBF\u53EF\u8BBE\u7F6E\u5206\u652F\u6216\u91CD\u8BD5\u4E0A\u9650\u3002",
    nodeKind: {
      input: "\u8F93\u5165",
      agent: "Agent",
      mapAgent: "Map Agent",
      condition: "\u6761\u4EF6",
      merge: "\u5408\u5E76",
      output: "\u8F93\u51FA"
    },
    properties: "\u8282\u70B9\u5C5E\u6027",
    stage: "\u9636\u6BB5",
    predicate: "\u9ED8\u8BA4\u8F93\u5165\u8C13\u8BCD",
    logicInputs: "\u903B\u8F91\u8F93\u5165\u4E0E\u8C13\u8BCD",
    logicInputsEmpty: "\u5C1A\u672A\u8FDE\u63A5\u8F93\u5165\uFF1B\u7EC4\u5408\u95E8\u81F3\u5C11\u9700\u8981\u4E24\u4E2A\u8F93\u5165\uFF0CIF/ELSE \u4E0E NOT \u9700\u8981\u4E00\u4E2A\u3002",
    logicInputCount: "\u5F53\u524D\u8F93\u5165",
    logicInputUnary: "\u8981\u6C42\u6070\u597D 1 \u4E2A",
    logicInputAggregate: "\u8981\u6C42\u81F3\u5C11 2 \u4E2A",
    gateTypeLabel: "\u903B\u8F91\u95E8\u7C7B\u578B",
    gateType: {
      ifElse: "\u662F / \u5426\uFF08IF / ELSE\uFF09",
      and: "\u4E0E\u95E8\uFF08AND\uFF09",
      or: "\u6216\u95E8\uFF08OR\uFF09",
      not: "\u975E\u95E8\uFF08NOT\uFF09",
      nand: "\u4E0E\u975E\u95E8\uFF08NAND\uFF09",
      nor: "\u6216\u975E\u95E8\uFF08NOR\uFF09",
      xor: "\u5F02\u6216\u95E8\uFF08XOR\uFF09",
      xnor: "\u540C\u6216\u95E8\uFF08XNOR\uFF09"
    },
    gateDescription: {
      ifElse: "\u4E00\u4E2A\u8F93\u5165\uFF1B\u6309\u771F\u503C\u9009\u62E9\u201C\u662F\u201D\u6216\u201C\u5426\u201D\u5206\u652F",
      and: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1B\u5168\u90E8\u4E3A\u771F\u624D\u5411\u76EE\u6807\u4F20\u64AD\u771F\u503C",
      or: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1B\u4EFB\u4E00\u4E3A\u771F\u5373\u5411\u76EE\u6807\u4F20\u64AD\u771F\u503C",
      not: "\u4E00\u4E2A\u8F93\u5165\uFF1B\u53D6\u53CD\u540E\u6CBF\u552F\u4E00\u8F93\u51FA\u4F20\u64AD",
      nand: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1BAND \u7ED3\u679C\u53D6\u53CD\u540E\u4F20\u64AD",
      nor: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1BOR \u7ED3\u679C\u53D6\u53CD\u540E\u4F20\u64AD",
      xor: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1B\u771F\u503C\u4E2A\u6570\u4E3A\u5947\u6570\u65F6\u7ED3\u679C\u4E3A\u771F",
      xnor: "\u81F3\u5C11\u4E24\u4E2A\u8F93\u5165\uFF1B\u771F\u503C\u4E2A\u6570\u4E3A\u5076\u6570\u65F6\u7ED3\u679C\u4E3A\u771F"
    },
    chooseGateTitle: "\u9009\u62E9\u6761\u4EF6\u6846\u7684\u903B\u8F91\u95E8",
    chooseGateIntro: "\u95E8\u4F1A\u8BA1\u7B97\u6240\u6709\u5165\u8FB9\u7684\u5E03\u5C14\u503C\u5E76\u4F20\u64AD\u771F\u5B9E\u7ED3\u679C\uFF0C\u4E0D\u53EA\u662F\u663E\u793A\u7BAD\u5934\u6807\u7B7E\u3002\u521B\u5EFA\u540E\u4ECD\u53EF\u5728\u6CA1\u6709\u51FA\u7EBF\u65F6\u4FEE\u6539\u3002",
    chooseBranchTitle: "\u9009\u62E9\u5224\u65AD\u5206\u652F",
    chooseBranchIntro: "\u201C\u662F\u201D\u548C\u201C\u5426\u201D\u5404\u53EA\u80FD\u8FDE\u63A5\u4E00\u4E2A\u76EE\u6807\u3002",
    connectionWarningTitle: "\u65E0\u6CD5\u521B\u5EFA\u7BAD\u5934",
    branchLabel: {
      true: "\u662F",
      false: "\u5426",
      and: "\u4E0E",
      or: "\u6216",
      not: "\u975E",
      nand: "\u4E0E\u975E",
      nor: "\u6216\u975E",
      xor: "\u5F02\u6216",
      xnor: "\u540C\u6216"
    },
    cancel: "\u53D6\u6D88",
    dismiss: "\u77E5\u9053\u4E86",
    duplicateConnection: "\u8FD9\u4E24\u4E2A\u6D41\u7A0B\u6846\u4E4B\u95F4\u5DF2\u7ECF\u5B58\u5728\u7BAD\u5934\uFF0C\u4E0D\u80FD\u91CD\u590D\u8FDE\u63A5\u3002",
    ifElseFull: "\u8FD9\u4E2A\u662F/\u5426\u6761\u4EF6\u5DF2\u7ECF\u6709\u4E24\u6761\u5206\u652F\uFF0C\u4E0D\u80FD\u518D\u62C9\u51FA\u7B2C\u4E09\u6761\u7BAD\u5934\u3002",
    notFull: "\u975E\u95E8\u53EA\u5141\u8BB8\u4E00\u6761\u51FA\u7EBF\uFF0C\u4E0D\u80FD\u518D\u521B\u5EFA\u7BAD\u5934\u3002",
    branchUsed: "\u8FD9\u4E2A\u5206\u652F\u5DF2\u7ECF\u8FDE\u63A5\u8FC7\u76EE\u6807\uFF1B\u201C\u662F\u201D\u548C\u201C\u5426\u201D\u5404\u53EA\u80FD\u4F7F\u7528\u4E00\u6B21\u3002",
    gateMismatch: "\u7BAD\u5934\u903B\u8F91\u4E0E\u5F53\u524D\u95E8\u7C7B\u578B\u4E0D\u5339\u914D\u3002",
    gateChangeBlocked: "\u8BE5\u6761\u4EF6\u6846\u5DF2\u6709\u51FA\u7EBF\u3002\u8BF7\u5148\u5220\u9664\u8FD9\u4E9B\u7BAD\u5934\uFF0C\u518D\u4FEE\u6539\u903B\u8F91\u95E8\u7C7B\u578B\u3002",
    invalidConnection: "\u8FD9\u6761\u7BAD\u5934\u4E0D\u7B26\u5408\u5F53\u524D\u6761\u4EF6\u95E8\u89C4\u5219\u3002",
    model: "\u6A21\u578B",
    provider: "Provider",
    outputSchema: "\u8F93\u51FA Schema (JSON)",
    none: "\u65E0",
    noFlow: "\u8FD8\u6CA1\u6709\u5DE5\u4F5C\u6D41\uFF1A\u8BF7\u8BA9 Agent \u521B\u5EFA\uFF0C\u6216\u5BFC\u5165 JSON",
    emptyFlowHint: "\u9009\u62E9\u201C\u6587\u4EF6 \u2192 \u5BFC\u5165 JSON\u201D\uFF0C\u6216\u56DE\u5230 Session \u8BA9 Agent \u7528 flow_create \u6784\u5EFA\u5DE5\u4F5C\u6D41",
    deleteFlowLabel: "\u5220\u9664",
    deleteFlowTitle: "\u5220\u9664\u5DE5\u4F5C\u6D41\uFF1A",
    deleteFlowWarningOwned: "\u8BE5\u5DE5\u4F5C\u6D41\u5C06\u4ECE\u5F53\u524D Session \u79FB\u9664\uFF1B\u63D2\u4EF6\u6258\u7BA1\u7684\u6587\u6863\u5DE5\u4F5C\u533A\u4F1A\u79FB\u5165\u56DE\u6536\u533A\uFF08deepseek-flow/trash\uFF09\u4EE5\u4FBF\u6062\u590D\uFF0C\u5916\u90E8\u81EA\u5B9A\u4E49\u76EE\u5F55\u4E0D\u4F1A\u88AB\u79FB\u52A8\u3002",
    deleteFlowWarningShared: "\u8FD9\u662F\u5171\u4EAB\u6A21\u677F\uFF1A\u6240\u6709 Session \u90FD\u5C06\u4E0D\u518D\u770B\u5230\u5B83\uFF1B\u6258\u7BA1\u6587\u6863\u5DE5\u4F5C\u533A\u4F1A\u79FB\u5165\u56DE\u6536\u533A\u4EE5\u4FBF\u6062\u590D\u3002",
    deleteFlowConfirm: "\u786E\u8BA4\u5220\u9664",
    deleteFlowBusyLabel: "\u5220\u9664\u4E2D\u2026",
    deleteFlowFailed: "\u5220\u9664\u5931\u8D25\uFF1A",
    deleteFlowDone: "\u5DF2\u5220\u9664\uFF1A",
    switchFlowTitle: "\u5207\u6362\u5DE5\u4F5C\u6D41\uFF1F",
    switchFlowWarning: "\u5F53\u524D\u753B\u5E03\u6709\u672A\u5E94\u7528\u7684\u62D3\u6251\u4FEE\u6539\u548C\u672A\u4FDD\u5B58\u7684\u6587\u6863\u4FEE\u6539\uFF1B\u5207\u6362\u540E\u5C06\u4E22\u5F03\u8FD9\u4E9B\u8349\u7A3F\u3002\u5DF2\u81EA\u52A8\u5199\u5165\u78C1\u76D8\u7684 Markdown \u4E0D\u53D7\u5F71\u54CD\u3002",
    switchFlowConfirm: "\u4E22\u5F03\u4FEE\u6539\u5E76\u5207\u6362",
    discardedDraftSwitch: "\u5DF2\u4E22\u5F03\u8349\u7A3F\u5E76\u5207\u6362\u5DE5\u4F5C\u6D41",
    draftRestored: "\u5DF2\u6062\u590D\u4E0A\u6B21\u672A\u5E94\u7528\u7684\u753B\u5E03\u8349\u7A3F",
    invalidJson: "JSON \u65E0\u6548\uFF1A",
    importOk: "\u5DF2\u5BFC\u5165\uFF1A",
    deleteNode: "\u5220\u9664\u8282\u70B9",
    exportOk: "\u5DF2\u5BFC\u51FA",
    docFile: "\u6587\u6863\u6587\u4EF6\uFF08\u76F8\u5BF9 docRoot\uFF09",
    advancedHints: "Session \u63D0\u793A\uFF08\u9AD8\u7EA7\uFF09",
    assistant: "AI \u6587\u6863\u52A9\u624B",
    assistModelLabel: "AI \u52A9\u624B\u4F7F\u7528\u6A21\u578B",
    assistModelFollow: "\u8DDF\u968F\u4F1A\u8BDD",
    assistEffortLabel: "\u601D\u8003\u5F3A\u5EA6",
    assistEffortFollow: "\u8DDF\u968F\u4F1A\u8BDD",
    assistEffortOff: "off",
    assistEffortHigh: "high",
    assistEffortMax: "max",
    assistantTarget: "\u5F53\u524D\u6587\u6863",
    assistantInstruction: "AI \u4F18\u5316\u8981\u6C42\uFF08\u53EF\u9009\uFF09",
    assistantInstructionHint: "\u4F8B\u5982\uFF1A\u66F4\u5F3A\u8C03\u622A\u56FE\u8D28\u68C0\u3001\u5931\u8D25\u56DE\u9000\u548C\u4EA4\u4ED8\u6587\u4EF6",
    aiOptimize: "AI \u4F18\u5316\u5F53\u524D\u6587\u6863",
    logicValidation: "\u903B\u8F91\u6821\u9A8C",
    cancelValidation: "\u53D6\u6D88\u6821\u9A8C",
    cancelDocOptimize: "\u53D6\u6D88\u4F18\u5316",
    cancelConfirmLogic: "AI \u6821\u9A8C\u4E2D\uFF0C\u786E\u8BA4\u53D6\u6D88\u5417\uFF1F",
    cancelConfirmDoc: "AI \u4F18\u5316\u4E2D\uFF0C\u786E\u8BA4\u53D6\u6D88\u5417\uFF1F",
    confirmCancel: "\u786E\u8BA4\u53D6\u6D88",
    waitMore: "\u518D\u7B49\u7B49",
    assistantCancelled: "\u5DF2\u8BF7\u6C42\u53D6\u6D88 Agent \u64CD\u4F5C",
    acceptSuggestion: "\u63A5\u53D7\u4FEE\u6539",
    discardSuggestion: "\u62D2\u7EDD\u4FEE\u6539",
    acceptedSuggestion: "\u4F18\u5316\u65B9\u6848\u5DF2\u63A5\u53D7\u5E76\u540C\u6B65",
    discardedSuggestion: "\u5DF2\u62D2\u7EDD\u65B9\u6848\uFF0C\u539F\u59CB\u6587\u6863\u672A\u6539\u53D8",
    staleSuggestion: "\u539F\u6587\u5728\u65B9\u6848\u751F\u6210\u540E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u62D2\u7EDD\u5E76\u91CD\u65B0\u4F18\u5316",
    suggestionPreview: "\u5B8C\u6574 Markdown \u4FEE\u6539\u65B9\u6848",
    proposalPending: "\u5F85\u52A0\u8F7D",
    proposalDecision: "\u63A5\u53D7\u6216\u62D2\u7EDD\u4FEE\u6539",
    noFindings: "\u672A\u53D1\u73B0\u9519\u8BEF\u6216\u8B66\u544A",
    issues: "\u9879\u6821\u9A8C\u7ED3\u679C",
    validationIdle: "\u70B9\u51FB\u201C\u903B\u8F91\u6821\u9A8C\u201D\u626B\u63CF WORKFLOW.md \u4E0E\u5168\u90E8 STEP.md",
    validationComplete: "Agent \u903B\u8F91\u6821\u9A8C\u5B8C\u6210",
    proposalIdle: "\u9009\u62E9\u4E00\u4E2A\u6587\u6863\uFF0C\u7136\u540E\u624B\u52A8\u70B9\u51FB\u201CAI \u4F18\u5316\u5F53\u524D\u6587\u6863\u201D",
    expandAssistant: "\u5C55\u5F00 AI \u6587\u6863\u52A9\u624B",
    collapseAssistant: "\u6536\u8D77 AI \u6587\u6863\u52A9\u624B",
    assistantFailed: "\u64CD\u4F5C\u5931\u8D25\uFF1A",
    edgeSelected: "\u5DF2\u9009\u62E9\u7BAD\u5934\uFF0C\u53EF\u914D\u7F6E\u53CD\u9988\u5FAA\u73AF\u6216\u6309 Delete \u5220\u9664",
    edgeProperties: "\u7BAD\u5934\u5C5E\u6027",
    edgeRoute: "\u8FDE\u7EBF",
    deleteEdge: "\u5220\u9664\u7BAD\u5934",
    feedbackLoop: "\u6709\u754C\u53CD\u9988\u5FAA\u73AF",
    feedbackLoopNote: "\u53CD\u9988\u7BAD\u5934\u53EA\u8868\u8FBE\u5F53\u524D Session \u63A7\u5236\u7684\u6709\u9650\u91CD\u8BD5\uFF1B\u5B83\u4E0D\u53C2\u4E0E\u5355\u6B21\u5E03\u5C14\u6C42\u503C\uFF0C\u4E5F\u4E0D\u4F1A\u81EA\u52A8\u6267\u884C\u6B65\u9AA4\u3002\u5FC5\u987B\u586B\u5199\u4E0A\u9650\u548C\u9000\u51FA\u6761\u4EF6\u3002",
    feedbackIterations: "\u6700\u5927\u91CD\u8BD5\u6B21\u6570",
    feedbackExitCondition: "\u9000\u51FA\u6761\u4EF6",
    feedbackMake: "\u6807\u8BB0\u4E3A\u53CD\u9988\u5FAA\u73AF",
    feedbackMakeOrdinary: "\u6539\u4E3A\u666E\u901A\u6267\u884C\u7BAD\u5934",
    feedbackConnect: "\u53CD\u9988\u8FDE\u7EBF",
    feedbackConfigureRequired: "\u81EA\u73AF\u5DF2\u521B\u5EFA\u4E3A\u53CD\u9988\u5FAA\u73AF\uFF1B\u8BF7\u586B\u5199\u9000\u51FA\u6761\u4EF6\u540E\u518D\u5E94\u7528\u4FEE\u6539\u3002",
    selfFeedbackRequired: "\u81EA\u73AF\u53EA\u80FD\u4F5C\u4E3A\u6709\u754C\u53CD\u9988\u5FAA\u73AF\u521B\u5EFA\u3002",
    feedbackEdgeLabel: "\u53CD\u9988"
  } : {
    view: "DeepSeek Flow",
    studio: "Flow editor",
    editorPanel: "Editor",
    versions: "History",
    noVersions: "No earlier revisions yet.",
    versionRetention: "The original and the five most recent past revisions are kept. Restoring creates a new current revision.",
    originalVersion: "Original",
    earliestVersion: "Earliest available",
    restoredVersion: "Restored",
    rsiApplied: "Next-run candidate saved and activated",
    rsiRolledBack: "Candidate did not beat the baseline; rolled back",
    restoreVersion: "Restore as new revision",
    liveRun: "Live progress",
    liveCount: "Steps with reported outcomes",
    evaluations: "Recent evaluations",
    acceptedScore: "Accepted",
    candidateScore: "Candidate",
    awaitingRun: "awaiting next run",
    rsiIdle: "No evaluations yet",
    userFeedback: "User feedback",
    passed: "Pass",
    failedScore: "Fail",
    closeScores: "Close",
    liveRunIdle: "No live progress yet",
    liveRunHint: "Waiting for the first step from this session",
    liveRunCurrent: "Current step",
    liveRunFocus: "Focus current step",
    liveRunStatus: {
      running: "Running",
      completed: "Completed",
      failed: "Failed",
      cancelled: "Cancelled"
    },
    liveRunStepStatus: {
      running: "Running",
      done: "Done",
      failed: "Failed",
      skipped: "Skipped"
    },
    ready: "Ready",
    saving: "Saving\u2026",
    saved: "Saved",
    autoSaving: "Syncing Markdown\u2026",
    autoSaved: "Markdown written",
    shared: "Shared",
    flowSwitcherTitle: "Switch workflow",
    flowSwitcherEmpty: "No workflow yet",
    flowSwitcherPlaceholder: "Choose a workflow\u2026",
    flowGroupCurrent: "Current session",
    flowGroupShared: "Shared templates",
    flowGroupHistory: "Other sessions",
    noFlowWithHistory: "No workflow in this session yet",
    emptyFlowHintWithHistory: "Pick a past workflow from the dropdown above, use File \u2192 Import JSON, or return to the Session and let the Agent create one with flow_create",
    flowNotFound: "Workflow not found",
    fileMenu: "File",
    importLabel: "Import JSON",
    exportLabel: "Export JSON",
    save: "Save",
    topologyApply: "Apply changes",
    topologyApplyTitle: "Apply these topology changes?",
    topologyApplyWarning: "Boxes, logic gates, and arrows will pass deterministic validation, then a current-main-Session-bound Agent will review and rebuild them only when necessary. The result is saved atomically only after all checks pass. The Agent never rewrites existing Markdown prose; generated topology indexes update with the structure.",
    topologyApplyConfirm: "Confirm with main Session",
    topologyPending: "Please save the workflow first (topology changes pending)",
    topologyApplying: "Main Session is reviewing topology\u2026",
    topologyApplied: "Topology changes validated and applied",
    topologyAppliedWithNewDraft: "The submitted topology was applied; newer edits made during review remain a pending draft",
    topologyApplyFailed: "Topology was not written; the draft is preserved: ",
    topologyApplyFirst: "Apply the new workflow topology before saving its Markdown",
    topologyNoChanges: "No topology changes to apply",
    topologyAlreadyPersisted: "The main Session already saved this topology; Studio synced it without another review",
    topologySessionSynced: "Synced the latest topology saved by the main Session",
    documentSessionConflict: "The Session changed these documents. Copy your unsaved edits, reload and merge them before saving.",
    topologySessionConflict: "The main Session and canvas both changed topology; the canvas draft was preserved for merging",
    activeFlowFollowed: "Following the active DSF skill workflow",
    activeFlowFollowSkipped: "A DSF skill activated another workflow; save or discard your current edits before switching",
    residentToggleLabel: "Resident Skill",
    residentShort: "Resident",
    documentsShort: "Docs",
    residentOn: "On",
    residentOff: "Off",
    residentUndecided: "Not chosen",
    residentToggleTitle: "Resident Skill: keep DeepSeek Flow always active and take over skill-creator",
    residentTitle: "Make DeepSeek Flow your resident Skill?",
    residentDescription: "A resident Skill stays active in every session without a slash command or an explicit skill load, and takes over the built-in skill-creator: every request to create, design, edit, or package a skill goes through DeepSeek Flow. You can switch it on or off in the toolbar at any time.",
    residentEnable: "Enable resident",
    residentDisable: "Not now",
    residentEnabledMessage: "Resident Skill enabled: DeepSeek Flow now owns skill-creator",
    residentDisabledMessage: "Resident Skill disabled: normal skill mode restored",
    hiddenFinalizeApplying: "Finalizing external file changes directly\u2026",
    hiddenFinalizeApplied: "External file changes were finalized without another main-Session review",
    hiddenFinalizeFailed: "Automatic finalize did not complete; the normal Apply flow remains available: ",
    topologyNodes: "Boxes",
    topologyEdges: "Arrows",
    undo: "Undo",
    redo: "Redo",
    tidy: "Auto layout",
    flow: "Flow",
    documents: "Workflow docs",
    workflowDoc: "Master workflow",
    stepDocs: "Step workspaces",
    openDocument: "Select a Markdown file to edit",
    markdownContent: "Markdown content",
    docRoot: "Document workspace",
    filePath: "File",
    documentFirst: "Docs first",
    documentFirstNote: "Follow WORKFLOW.md and read the active step.",
    collapseDocs: "Collapse workflow documents",
    expandDocs: "Expand workflow documents",
    resizeDocs: "Drag to resize the document rail; double-click to collapse or expand",
    collapseEditor: "Collapse Markdown editor",
    expandEditor: "Expand Markdown editor",
    resizeEditor: "Drag to resize the editor; double-click to collapse or expand",
    resizeAssistant: "Drag to resize the assistant; double-click to collapse or expand",
    fitAll: "Fit all",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    addNode: "Add node",
    connectHint: "Select a connection to edit its branch or retry limit.",
    nodeKind: {
      input: "Input",
      agent: "Agent",
      mapAgent: "Map Agent",
      condition: "Condition",
      merge: "Merge",
      output: "Output"
    },
    properties: "Node properties",
    stage: "Stage",
    predicate: "Default input predicate",
    logicInputs: "Logic inputs and predicates",
    logicInputsEmpty: "No input is connected. Aggregate gates need at least two inputs; IF/ELSE and NOT need one.",
    logicInputCount: "Current inputs",
    logicInputUnary: "exactly 1 required",
    logicInputAggregate: "at least 2 required",
    gateTypeLabel: "Logic gate",
    gateType: {
      ifElse: "Yes / No (IF / ELSE)",
      and: "AND gate",
      or: "OR gate",
      not: "NOT gate",
      nand: "NAND gate",
      nor: "NOR gate",
      xor: "XOR gate",
      xnor: "XNOR gate"
    },
    gateDescription: {
      ifElse: "One input; select the Yes or No branch from its truth value",
      and: "Two or more inputs; propagate true only when every input is true",
      or: "Two or more inputs; propagate true when any input is true",
      not: "One input; invert it and propagate through the single output",
      nand: "Two or more inputs; invert the AND result",
      nor: "Two or more inputs; invert the OR result",
      xor: "Two or more inputs; true when an odd number of inputs are true",
      xnor: "Two or more inputs; true when an even number of inputs are true"
    },
    chooseGateTitle: "Choose a logic gate",
    chooseGateIntro: "The gate computes incoming Boolean values and propagates a real result; it is not just an arrow label. You can change it while it has no outgoing arrows.",
    chooseBranchTitle: "Choose a decision branch",
    chooseBranchIntro: "Yes and No can each connect to one target only.",
    connectionWarningTitle: "Cannot create arrow",
    branchLabel: {
      true: "Yes",
      false: "No",
      and: "AND",
      or: "OR",
      not: "NOT",
      nand: "NAND",
      nor: "NOR",
      xor: "XOR",
      xnor: "XNOR"
    },
    cancel: "Cancel",
    dismiss: "Got it",
    duplicateConnection: "An arrow already connects these two boxes.",
    ifElseFull: "This Yes/No condition already has both branches; a third arrow is not allowed.",
    notFull: "A NOT gate allows only one outgoing arrow.",
    branchUsed: "That branch is already connected; Yes and No can each be used once.",
    gateMismatch: "The arrow logic does not match the selected gate.",
    gateChangeBlocked: "This condition already has outgoing arrows. Delete them before changing the logic gate.",
    invalidConnection: "This arrow violates the current condition-gate rules.",
    model: "Model",
    provider: "Provider",
    outputSchema: "Output schema (JSON)",
    none: "None",
    noFlow: "No flow yet: ask the Agent to create one, or import JSON",
    emptyFlowHint: "Use File \u2192 Import JSON, or return to the Session and let the Agent build one with flow_create",
    deleteFlowLabel: "Delete",
    deleteFlowTitle: "Delete workflow: ",
    deleteFlowWarningOwned: "This workflow will be removed from the current Session; managed document workspaces move to the trash area (deepseek-flow/trash) for recovery. External custom folders are never moved.",
    deleteFlowWarningShared: "This is a shared template: no Session will see it anymore; managed document workspaces move to the trash area for recovery.",
    deleteFlowConfirm: "Delete",
    deleteFlowBusyLabel: "Deleting\u2026",
    deleteFlowFailed: "Delete failed: ",
    deleteFlowDone: "Deleted: ",
    switchFlowTitle: "Switch workflow?",
    switchFlowWarning: "The canvas has unapplied topology changes and unsaved document edits; switching discards those drafts. Markdown already synced to disk is unaffected.",
    switchFlowConfirm: "Discard and switch",
    discardedDraftSwitch: "Draft discarded; switched workflow",
    draftRestored: "Restored your last unapplied canvas draft",
    invalidJson: "Invalid JSON: ",
    importOk: "Imported: ",
    deleteNode: "Delete node",
    exportOk: "Exported",
    docFile: "Doc file (relative to docRoot)",
    advancedHints: "Session hints (advanced)",
    assistant: "AI",
    assistModelLabel: "Model used by the AI assistant",
    assistModelFollow: "Follow session",
    assistEffortLabel: "Reasoning effort",
    assistEffortFollow: "Follow session",
    assistEffortOff: "Off",
    assistEffortHigh: "High",
    assistEffortMax: "Max",
    assistantTarget: "Current document",
    assistantInstruction: "AI optimization request (optional)",
    assistantInstructionHint: "For example: emphasize screenshot QA, fallback and deliverables",
    aiOptimize: "AI optimize current doc",
    logicValidation: "Logic validation",
    cancelValidation: "Cancel validation",
    cancelDocOptimize: "Cancel optimization",
    cancelConfirmLogic: "AI validation is in progress. Cancel it?",
    cancelConfirmDoc: "AI optimization is in progress. Cancel it?",
    confirmCancel: "Confirm cancel",
    waitMore: "Not yet",
    assistantCancelled: "Agent cancellation requested",
    acceptSuggestion: "Accept changes",
    discardSuggestion: "Reject changes",
    acceptedSuggestion: "Optimization accepted and syncing",
    discardedSuggestion: "Proposal rejected; original document unchanged",
    staleSuggestion: "The source changed after this proposal; undo and optimize again",
    suggestionPreview: "Full Markdown proposal",
    proposalPending: "Waiting to load",
    proposalDecision: "Accept or reject changes",
    noFindings: "No errors or warnings found",
    issues: "validation findings",
    validationIdle: "Click Logic validation to scan WORKFLOW.md and every STEP.md",
    validationComplete: "Agent logic validation completed",
    proposalIdle: "Select one document, then manually click AI optimize current doc",
    expandAssistant: "Expand AI document assistant",
    collapseAssistant: "Collapse AI document assistant",
    assistantFailed: "Operation failed: ",
    edgeSelected: "Arrow selected; configure bounded feedback or press Delete to remove",
    edgeProperties: "Arrow properties",
    edgeRoute: "Route",
    deleteEdge: "Delete arrow",
    feedbackLoop: "Bounded feedback loop",
    feedbackLoopNote: "A feedback arrow describes finite retries controlled by the current Session. It is not part of one-pass Boolean evaluation and never runs steps automatically. Set a limit and an exit condition.",
    feedbackIterations: "Maximum retry attempts",
    feedbackExitCondition: "Exit condition",
    feedbackMake: "Mark as feedback loop",
    feedbackMakeOrdinary: "Make ordinary execution arrow",
    feedbackConnect: "Feedback",
    feedbackConfigureRequired: "The self-loop was created as feedback. Set its exit condition before applying changes.",
    selfFeedbackRequired: "A self-loop can only be created as bounded feedback.",
    feedbackEdgeLabel: "Retry"
  };
}

// src/client/styles.js
var styles = String.raw`
.deepseek-flow-root{--df-border:var(--dsw-alias-border-l1);--df-border-strong:var(--dsw-alias-border-l2);--df-bg:var(--dsw-alias-bg-base);--df-layer:var(--dsw-alias-bg-layer-1);--df-layer-2:var(--dsw-alias-bg-layer-2);--df-brand:var(--dsw-alias-brand-primary);--df-accent:var(--dsw-alias-state-business-primary,var(--dsw-alias-link,var(--df-brand)));--df-on-brand:var(--dsw-alias-label-primary-inverse,var(--dsw-alias-label-reverse,var(--df-bg)));--df-ink:var(--dsw-alias-label-primary);--df-ink-2:var(--dsw-alias-label-secondary);--df-ok:var(--dsw-alias-state-success-primary);--df-warn:var(--dsw-alias-state-warn-primary);--df-err:var(--dsw-alias-state-error-primary);position:relative;inset:auto;width:100%;height:100%;max-height:100vh;min-height:0;display:grid;grid-template-rows:minmax(0,1fr);background:var(--df-bg);color:var(--df-ink);font:13px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
.deepseek-flow-root *{box-sizing:border-box}
.deepseek-flow-root button,.deepseek-flow-root input,.deepseek-flow-root select,.deepseek-flow-root textarea{font:inherit}
.deepseek-flow-root button{cursor:pointer}
.df-studio-body{display:contents}
.df-studio-body[hidden]{display:none}
.df-footer{grid-column:1/-1;display:flex;align-items:center;min-width:0;padding:3px 12px;gap:12px;background:var(--df-layer);border-top:1px solid var(--df-border)}
.df-run-strip{grid-column:1/-1;min-width:0;container-type:inline-size}
.df-confirm.df-versions{width:min(760px,94vw);color:var(--df-ink)}
.df-versions select{max-width:100%;padding:6px;color:var(--df-ink);background:var(--df-layer-2);border:1px solid var(--df-border);border-radius:6px}
.df-versions__docs{max-height:54vh;overflow:auto;margin-top:12px;overscroll-behavior:contain}
.df-versions summary{padding:5px;cursor:pointer;font-weight:600}
.df-versions pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--df-layer-2);padding:10px;font:12px/1.6 ui-monospace,monospace}
.df-versions::backdrop{background:color-mix(in srgb,var(--df-bg) 70%,transparent)}
.df-titlebar__rev{margin-left:auto;color:var(--df-ink-2);font:9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.72}
.df-main{min-height:0;overflow:hidden;container-type:inline-size}
.df-toolbar{grid-column:1/-1;min-width:0;min-height:48px;display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--df-layer);border-bottom:1px solid var(--df-border);flex-wrap:wrap;position:relative;z-index:8}
.df-toolbar>*{flex:none}
.df-toolbar .df-toolbar__spacer{flex:1 0 0}
.df-toolbar__brand{font-size:13px;font-weight:750;letter-spacing:-.01em;color:var(--df-ink)}
.df-toolbar .df-btn{font-size:12px;line-height:18px;min-height:31px;padding:5px 9px}
.df-toolbar .df-btn[aria-pressed=true]{border-color:var(--df-accent);color:var(--df-accent)}
.df-toolbar .df-btn.is-primary:disabled{color:var(--df-ink-2);border-color:var(--df-border);background:var(--df-layer)}
.df-file-menu{position:relative}
.df-file-menu summary{list-style:none;cursor:pointer}
.df-file-menu summary::-webkit-details-marker{display:none}
.df-file-menu summary::after{content:"⌄";margin-left:7px;color:var(--df-ink-2)}
.df-file-actions{position:absolute;top:calc(100% + 5px);left:0;min-width:144px;display:grid;gap:2px;background:var(--df-layer);border-radius:10px;padding:4px;box-shadow:0 8px 24px color-mix(in srgb,var(--df-ink) 12%,transparent);border:1px solid var(--df-border-strong)}
.df-file-actions .df-btn{border-color:transparent;text-align:left}
.df-file-actions .df-btn:hover{transform:none;background:var(--df-layer-2)}
.df-file-actions .df-btn:last-child{border-top-color:var(--df-border);border-radius:0 0 6px 6px}
@container (max-width:940px){.df-toolbar{gap:5px;padding:6px 8px}.df-toolbar .df-btn{padding:4px 6px;font-size:11px}.df-toolbar select{max-width:19cqw}}
.df-toolbar select{max-width:min(32vw,260px)}
@container (max-width:870px){.df-toolbar select{max-width:clamp(112px,20cqw,166px)}}
@container (max-width:690px){.df-toolbar select{max-width:clamp(110px,28cqw,180px)}.df-toolbar .df-toolbar__spacer{display:none}.df-viewswitch__btn{padding:3px 7px;font-size:11px}}
.df-toolbar>label{display:flex;align-items:center;gap:7px;color:var(--df-ink-2);font-size:12px}
.df-toolbar select,.df-toolbar input,.df-toolbar textarea{border:1px solid var(--df-border-strong);border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px;outline:0}
.df-toolbar input:focus,.df-toolbar select:focus,.df-toolbar textarea:focus{border-color:var(--df-brand)}
.df-btn{border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 11px;transition:border-color .15s ease,transform .15s ease,background .15s ease}
.df-btn:hover{border-color:var(--df-brand);transform:translateY(-1px)}
.df-btn.is-primary{border-color:var(--df-brand);background:var(--df-brand);color:var(--df-on-brand);font-weight:650}
.df-btn.is-ghost{background:transparent}
.df-btn:disabled{opacity:.5;cursor:default}
 .df-btn.is-disabled{opacity:.45;cursor:not-allowed}
.df-status{color:var(--df-ink-2);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-studio{position:relative;height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;min-height:0;min-width:0;background:var(--df-bg);overflow:hidden}
.df-canvas-shell{container-type:inline-size;position:relative;flex:1;min-width:0;display:flex;flex-direction:column;background:var(--df-bg);overflow:hidden}
.df-canvas-stage{position:relative;flex:1;min-height:0;display:flex;overflow:hidden}
.df-canvas{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;user-select:none;background-color:var(--df-bg);background-image:radial-gradient(circle,var(--df-border-strong) 1.1px,transparent 1.2px),radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--df-brand) 6%,transparent),transparent 42%);background-size:24px 24px,100% 100%;cursor:grab}
.df-canvas.is-panning{cursor:grabbing}
.df-graph__stage{position:absolute;left:0;top:0;width:1px;height:1px;transform-origin:0 0;will-change:transform}
.df-graph__edges{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none}
.df-graph__edge{fill:none!important;stroke:color-mix(in srgb,var(--df-ink-2) 65%,var(--df-border));stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}
@supports (fill:context-stroke){.df-graph__edges marker path{fill:context-stroke}}
.df-graph__edge.is-selected{stroke:var(--df-accent);stroke-width:2.6;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--df-brand) 58%,transparent))}
.df-graph__edge.is-feedback{stroke:var(--df-warn);stroke-dasharray:8 5;filter:drop-shadow(0 0 2px color-mix(in srgb,var(--df-warn) 42%,transparent))}
.df-graph__edge-hit{fill:none!important;stroke:transparent;stroke-width:18;vector-effect:non-scaling-stroke;pointer-events:stroke;cursor:pointer}
.df-graph__connection{fill:none!important;stroke:var(--df-brand);stroke-width:2;stroke-dasharray:7 5;vector-effect:non-scaling-stroke;pointer-events:none}
.df-graph__label-bg{fill:var(--df-layer);stroke:var(--df-border);stroke-width:1;vector-effect:non-scaling-stroke}
.df-graph__label{fill:var(--df-ink);font-size:10px;font-weight:750;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
.df-graph__node{position:absolute;width:208px;height:116px;pointer-events:auto;cursor:grab}
.df-graph__node.is-dragging{cursor:grabbing}
.df-graph__node.is-connect-target{outline:2px solid var(--df-brand);outline-offset:3px;box-shadow:0 0 0 4px color-mix(in srgb,var(--df-brand) 14%,transparent),0 10px 28px color-mix(in srgb,var(--df-ink) 18%,transparent)}
.df-graph__node.is-connect-target .df-graph__handle--target{transform:translateY(-50%) scale(1.25);background:var(--df-brand)}
.df-graph__handle{position:absolute;z-index:4;top:50%;width:13px;height:13px;padding:0;border:2px solid var(--df-bg);border-radius:50%;background:var(--df-brand);transform:translateY(-50%);cursor:crosshair;box-shadow:0 0 0 1px color-mix(in srgb,var(--df-brand) 65%,var(--df-border-strong));transition:transform .14s ease,box-shadow .14s ease}
.df-graph__handle:hover,.df-graph__handle:focus-visible{transform:translateY(-50%) scale(1.18);box-shadow:0 0 0 5px color-mix(in srgb,var(--df-brand) 18%,transparent);outline:0}
.df-graph__handle--target{left:-6px}
.df-graph__handle--source{right:-6px}
.df-graph__controls{position:absolute;z-index:8;left:12px;bottom:12px;display:grid;border:1px solid var(--df-border-strong);border-radius:9px;overflow:hidden;background:var(--df-layer);box-shadow:0 8px 20px color-mix(in srgb,var(--df-ink) 9%,transparent)}
.df-graph__controls button{width:32px;height:30px;border:0;border-bottom:1px solid var(--df-border);background:var(--df-layer-2);color:var(--df-ink);font-weight:750}
.df-graph__controls button:last-child{border-bottom:0}
.df-graph__controls button:hover{background:color-mix(in srgb,var(--df-brand) 10%,var(--df-layer-2));color:var(--df-brand)}
.df-empty-flow{position:absolute;inset:0;z-index:6;display:grid;place-items:center;padding:24px;pointer-events:none}
.df-empty-flow__card{max-width:430px;padding:22px 26px;border:1px dashed var(--df-border-strong);border-radius:14px;background:var(--df-layer);color:var(--df-ink-2);font-size:12px;line-height:1.7;text-align:center;box-shadow:0 10px 30px color-mix(in srgb,var(--df-ink) 10%,transparent)}
.df-empty-flow__card strong{display:block;margin-bottom:6px;color:var(--df-ink);font-size:13px}
.df-topology-apply{position:absolute;z-index:14;right:18px;bottom:18px;display:flex;filter:drop-shadow(0 10px 22px color-mix(in srgb,var(--df-ink) 20%,transparent))}
.deepseek-flow-root .df-topology-apply>.df-btn{min-height:42px;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:12px}
.df-topology-apply__icon{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:color-mix(in srgb,var(--df-on-brand) 20%,transparent);font-size:12px;font-weight:850}
.df-topology-apply__count{display:grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:color-mix(in srgb,var(--df-on-brand) 18%,transparent);font-size:10px;font-weight:800}
.df-node{display:flex;flex-direction:column;width:100%;height:100%;padding:9px 14px;border:1px solid var(--df-border-strong);border-radius:12px;background:color-mix(in srgb,var(--df-layer) 96%,var(--df-brand) 4%);color:var(--df-ink);box-shadow:0 8px 24px color-mix(in srgb,var(--df-ink) 9%,transparent);transition:border-color .16s ease,box-shadow .16s ease,transform .16s ease;overflow:hidden}
.df-node:hover{border-color:color-mix(in srgb,var(--df-brand) 55%,var(--df-border-strong));box-shadow:0 12px 30px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-node.is-selected{border-color:var(--df-brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-brand) 18%,transparent),0 12px 30px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-node__kind{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:var(--df-ink-2);margin-bottom:2px}
.df-node__label{font-weight:650;font-size:13px;word-break:break-word}
.df-node__prompt{margin:4px 0;line-height:1.35;min-height:0;font-size:11px;color:var(--df-ink-2);white-space:pre-wrap;max-height:34px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.df-node__file{margin-top:auto;padding-top:4px;flex:none;border-top:1px solid var(--df-border);font:10px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-node .df-node__label{flex:none;font-size:var(--df-node-title,14px);line-height:1.22;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.df-node .df-node__kind,.df-node .df-node__run{flex:none;font-size:var(--df-node-meta,10px)}
.df-graph__stage.is-overview .df-node{justify-content:center;gap:5px}
.df-graph__stage.is-overview .df-node__file,.df-graph__stage.is-overview .df-node__prompt{display:none}
.df-graph__stage.is-overview .df-node__run{position:static;align-self:flex-start;max-width:100%}
.df-graph__stage.is-overview .df-node:has(.df-node__run) .df-node__kind{display:none}
.df-graph__stage.is-overview .df-node__kind{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-node--input .df-node__kind{color:var(--df-ok)}
.df-node--agent .df-node__kind{color:var(--df-brand)}
.df-node--mapAgent .df-node__kind{color:var(--df-warn)}
.df-node--condition .df-node__kind{color:var(--df-warn)}
.df-node--merge .df-node__kind{color:var(--df-ink-2)}
.df-node--output .df-node__kind{color:var(--df-accent)}
.df-docrail{min-width:0;width:auto;display:flex;flex-direction:column;background:var(--df-layer);min-height:0;overflow:hidden}
.df-docrail.is-collapsed{visibility:hidden;pointer-events:none}
.df-docrail__head{position:relative;min-height:58px;padding:12px 14px 10px;border-bottom:1px solid var(--df-border)}
.df-docrail__title{font-size:13px;font-weight:700;color:var(--df-ink)}
.df-docrail__note{margin-top:3px;font-size:10px;line-height:1.45;color:var(--df-ink-2)}
.df-docrail__list{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:9px;display:flex;flex-direction:column;gap:6px;scrollbar-width:thin}
.df-docgroup{padding:5px 7px 2px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--df-ink-2)}
.df-docitem{width:100%;display:grid;grid-template-columns:24px minmax(0,1fr);gap:9px;align-items:center;text-align:left;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--df-ink);padding:8px}
.df-docitem:hover{background:var(--df-layer-2);border-color:var(--df-border)}
.df-docitem.is-active{background:color-mix(in srgb,var(--df-accent) 10%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 45%,var(--df-border));color:var(--df-accent)}
.df-docitem__icon{width:24px;height:28px;border:1px solid currentColor;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;opacity:.76}
.df-docitem__label{display:block;font-size:12px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-docitem__path{display:block;font:9px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-inspector{min-width:0;width:auto;height:100%;max-height:100%;display:flex;flex-direction:column;background:var(--df-layer);overflow:hidden;min-height:0}
 .df-inspector__scroll{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;padding:15px;display:flex;flex-direction:column;gap:11px;scrollbar-width:thin}
 .df-inspector__scroll>*{flex-shrink:0}
 .df-inspector>*{flex-shrink:0}
.df-inspector.is-collapsed{visibility:hidden;pointer-events:none;padding:0}
.df-inspector h3{margin:0;font-size:14px;color:var(--df-ink)}
.df-inspector label{display:grid;gap:4px;color:var(--df-ink-2);font-size:12px}
.df-inspector input,.df-inspector select,.df-inspector textarea{width:100%;border:1px solid var(--df-border-strong);border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px;outline:0}
.df-inspector textarea{min-height:92px;resize:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.55}
.df-inspector textarea.df-markdown-editor{min-height:300px;max-height:60vh;resize:none;background:var(--df-bg);border-radius:10px;overflow-y:auto;scrollbar-width:thin}
.df-advanced{border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);padding:0 9px}
.df-advanced summary{cursor:pointer;padding:8px 0;color:var(--df-ink-2);font-size:11px;font-weight:650}
.df-advanced__content{display:grid;gap:9px;padding:0 0 10px}
.df-pathbox{display:flex;flex-direction:column;gap:2px;padding:9px 10px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2)}
.df-pathbox__label{font-size:10px;color:var(--df-ink-2)}
.df-pathbox__value{font:10px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--df-ink);word-break:break-all}
.df-path-details summary{color:var(--df-ink-2);font-size:12px;cursor:pointer}
.df-path-details[open] summary{margin-bottom:5px}
.df-inspector .df-master-editor{flex:1;grid-template-rows:auto minmax(240px,1fr)}
.df-inspector .df-master-editor textarea.df-markdown-editor{min-height:0;max-height:none;font-size:12px;line-height:1.6;padding:10px}
.df-inspector .df-empty{color:var(--df-ink-2);font-size:12px}
.df-addbar{flex:none;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 14px;border-top:1px solid var(--df-border);background:var(--df-layer)}
.df-addbar button{font-size:11px;padding:4px 8px}
@container (max-width:820px){.df-connect-hint{display:none}.df-addbar{padding:7px;gap:5px}.df-addbar button{padding:4px 6px}}
.df-connect-hint{margin-left:auto;color:var(--df-ink-2);font-size:10px;line-height:1.4;white-space:normal}
.df-iconbtn{width:32px;height:32px;padding:0;display:inline-flex;align-items:center;justify-content:center;font-size:16px}
.df-splitter{position:relative;z-index:12;min-width:9px;width:9px;cursor:col-resize;touch-action:none;background:var(--df-layer);outline:0}
.df-splitter::before{content:"";position:absolute;inset:0 3px;background:var(--df-border)}
.df-splitter::after{content:"";position:absolute;top:50%;left:50%;width:3px;height:42px;transform:translate(-50%,-50%);border-radius:999px;background:var(--df-border-strong);box-shadow:0 -7px 0 var(--df-border-strong),0 7px 0 var(--df-border-strong)}
.df-splitter:hover::before,.df-splitter:focus-visible::before,.df-splitter.is-dragging::before{inset:0 2px;background:var(--df-brand)}
.df-splitter.is-collapsed{background:color-mix(in srgb,var(--df-brand) 5%,var(--df-layer))}
.df-splitter.is-collapsed::after{background:var(--df-brand);box-shadow:0 -7px 0 var(--df-brand),0 7px 0 var(--df-brand)}
.df-assistant-splitter{position:relative;z-index:10;flex:none;height:8px;cursor:row-resize;touch-action:none;background:var(--df-layer)}
.df-assistant-splitter::before{content:"";position:absolute;inset:3px 0;background:var(--df-border)}
.df-assistant-splitter::after{content:"";position:absolute;left:50%;top:50%;width:44px;height:3px;transform:translate(-50%,-50%);border-radius:999px;background:var(--df-border-strong)}
.df-assistant-splitter:hover::before,.df-assistant-splitter:focus-visible::before,.df-assistant-splitter.is-dragging::before{inset:2px 0;background:var(--df-brand)}
.df-assistant{flex:none;background:var(--df-layer);min-height:44px;display:flex;flex-direction:column;overflow:hidden}
.df-assistant.is-open{max-height:min(440px,54%)}
.df-assistant__head{height:46px;flex:none;display:flex;align-items:center;gap:8px;padding:7px 14px}
.df-assistant__spark{width:27px;height:27px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--df-brand) 12%,var(--df-layer));color:var(--df-brand);font-weight:800}
.df-assistant__title{font-size:11px;font-weight:750;color:var(--df-ink);white-space:nowrap}
.df-assistant__target{max-width:190px;padding:3px 8px;border:1px solid var(--df-border);border-radius:999px;color:var(--df-ink-2);font:9px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .df-assist-menu-wrap{position:relative;display:flex;align-items:center;flex:none}
 .deepseek-flow-root .df-assist-menu-btn{display:inline-flex;align-items:center;gap:4px;max-width:170px;border:1px solid var(--df-border-strong);border-radius:999px;background:var(--df-layer-2);color:var(--df-ink);padding:2px 8px;font-size:9px;line-height:1.35;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .deepseek-flow-root .df-assist-menu-btn:hover{border-color:var(--df-brand)}
 .deepseek-flow-root .df-assist-menu-caret{font-size:8px;color:var(--df-ink-2);flex:none}
 .df-assist-menu{position:absolute;top:calc(100% + 6px);left:0;z-index:40;min-width:230px;max-height:340px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:6px;border:1px solid var(--df-border-strong);border-radius:14px;background:var(--df-layer);box-shadow:0 14px 36px color-mix(in srgb,var(--df-ink) 16%,transparent)}
 .deepseek-flow-root .df-assist-menu-item{display:flex;align-items:center;gap:6px;text-align:left;border:0;border-radius:10px;background:transparent;color:var(--df-ink);padding:8px 11px;font-size:11px;cursor:pointer}
 .deepseek-flow-root .df-assist-menu-item:hover{background:var(--df-layer-2)}
 .deepseek-flow-root .df-assist-menu-back{display:flex;align-items:center;border:0;border-radius:10px;background:transparent;color:var(--df-ink-2);padding:7px 11px;font-size:11px;cursor:pointer}
 .deepseek-flow-root .df-assist-menu-back:hover{background:var(--df-layer-2)}
.df-assistant__actions{margin-left:auto;display:flex;align-items:center;gap:6px;flex:none}
.df-assistant__head .df-btn{font-size:10px;padding:4px 8px}
.df-assistant__toggle{width:28px;height:28px;padding:0;font-size:14px}
.df-assistant__body{min-height:0;flex:1;display:grid;grid-template-columns:minmax(230px,.72fr) minmax(360px,1.28fr);gap:10px;padding:0 14px 12px;overflow:hidden}
.df-assistant__control{display:flex;min-width:0;min-height:0;flex-direction:column;gap:7px;padding:9px;border:1px solid var(--df-border);border-radius:12px;background:var(--df-layer-2);overflow:hidden}
.df-assistant__control label{flex:none;font-size:10px;color:var(--df-ink-2)}
.df-assistant__control input,.df-assistant__preview textarea{width:100%;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);padding:7px 9px;outline:0}
.df-assistant__control input:focus,.df-assistant__preview textarea:focus{border-color:var(--df-brand)}
.df-assistant__summary{display:flex;align-items:center;gap:6px;font-size:10px;color:var(--df-ink-2);min-height:24px}
.df-count{appearance:none;padding:2px 7px;border-radius:999px;background:var(--df-layer-2);border:1px solid var(--df-border);font-size:9px;line-height:1.4;cursor:pointer}
.df-count.is-error{color:var(--df-err)}
.df-count.is-warning{color:var(--df-warn)}
.df-count:hover,.df-count:focus-visible{border-color:currentColor;outline:0}
.df-count.is-active{background:color-mix(in srgb,currentColor 14%,var(--df-layer-2));border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor}
.df-findings{flex:1 1 0;height:0;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:5px;padding-right:3px;scrollbar-width:thin}
.df-finding{display:grid;grid-template-columns:7px minmax(0,1fr);gap:7px;width:100%;text-align:left;border:0;border-radius:7px;background:var(--df-layer-2);color:var(--df-ink);padding:6px 8px}
.df-finding:hover{background:color-mix(in srgb,var(--df-brand) 7%,var(--df-layer-2))}
.df-finding__dot{width:7px;height:7px;border-radius:50%;margin-top:5px;background:var(--df-ink-2)}
.df-finding.is-error .df-finding__dot{background:var(--df-err)}
.df-finding.is-warning .df-finding__dot{background:var(--df-warn)}
.df-finding__doc{display:block;color:var(--df-brand);font:8px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px}
.df-finding__message{display:block;font-size:10px;line-height:1.4}
.df-finding__suggestion{display:block;color:var(--df-ink-2);font-size:9px;line-height:1.35;margin-top:2px}
.df-assistant__preview{min-width:0;min-height:0;display:flex;flex-direction:column;border:1px solid var(--df-border);border-radius:12px;background:var(--df-bg);overflow:hidden}
.df-assistant__preview-head{position:sticky;z-index:2;top:0;flex:none;min-height:40px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-bottom:1px solid var(--df-border);background:var(--df-layer-2);font-size:10px;color:var(--df-ink-2)}
.df-assistant__preview-head>span:last-child{display:inline-flex;align-items:center;gap:6px}
.df-assistant__preview-title{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-assistant__preview textarea{flex:1;min-height:0;resize:none;overflow:auto;overscroll-behavior:contain;border:0;border-radius:0 0 12px 12px;padding:10px 12px;font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--df-bg);scrollbar-width:thin}
.df-assistant__pending{flex:1;min-height:0;display:grid;place-items:center;padding:18px;color:var(--df-ink-2);font-size:11px;text-align:center;overflow:auto}
.df-confirm-backdrop{position:absolute;z-index:40;inset:0;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--df-bg) 72%,transparent);backdrop-filter:blur(4px)}
.df-resident-backdrop{position:absolute;z-index:60;inset:0;display:grid;place-items:center;padding:20px;background:color-mix(in srgb,var(--df-bg) 78%,transparent);backdrop-filter:blur(6px)}
.df-confirm{width:min(540px,100%);max-height:calc(100vh - 40px);overflow:auto;padding:18px;border:1px solid var(--df-border-strong);border-radius:14px;background:var(--df-layer);box-shadow:0 20px 60px color-mix(in srgb,var(--df-ink) 18%,transparent)}
.df-confirm h3{margin:0 0 8px;font-size:15px;color:var(--df-ink)}
.df-confirm p{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.65}
.df-confirm__actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.df-topology-summary{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:13px}
.df-topology-summary span{padding:8px 10px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);color:var(--df-ink-2);font:10px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
.df-gate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:14px}
.deepseek-flow-root .df-gate-choice{display:flex;min-height:82px;flex-direction:column;align-items:flex-start;gap:5px;text-align:left;border:1px solid var(--df-border-strong);border-radius:11px;background:var(--df-layer-2);color:var(--df-ink);padding:11px;cursor:pointer}
.deepseek-flow-root .df-gate-choice:hover,.deepseek-flow-root .df-gate-choice:focus-visible{border-color:var(--df-brand);background:color-mix(in srgb,var(--df-brand) 7%,var(--df-layer-2));outline:0}
.df-gate-choice strong{font-size:12px;color:var(--df-brand)}
.df-gate-choice span{font-size:10px;line-height:1.45;color:var(--df-ink-2)}
.df-branch-options{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.deepseek-flow-root .df-branch-option{min-height:54px;border:1px solid var(--df-border-strong);border-radius:11px;background:var(--df-layer-2);color:var(--df-ink);font-size:14px;font-weight:750;cursor:pointer}
.deepseek-flow-root .df-branch-option:hover:not(:disabled),.deepseek-flow-root .df-branch-option:focus-visible:not(:disabled){border-color:var(--df-brand);color:var(--df-brand);outline:0}
.deepseek-flow-root .df-branch-option:disabled{opacity:.38;cursor:not-allowed;text-decoration:line-through}
.df-import-hidden{display:none}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]{--dsh-composer-height:0px!important;overflow:hidden!important}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]>[data-composer-seat]{display:none!important}
[data-conversation-scroll][data-deepseek-flow-immersive="true"]>:not([data-composer-seat]){flex:1 1 0;min-height:0;height:100%}
[data-conversation-scroll][data-deepseek-flow-immersive="true"] .deepseek-flow-root{height:100%;min-height:0}
.df-livebar{flex:none;display:flex;align-items:center;gap:10px;min-height:36px;padding:6px 12px;border-bottom:1px solid var(--df-border);background:color-mix(in srgb,var(--df-brand) 5%,var(--df-layer));color:var(--df-ink-2);font-size:11px;overflow:hidden}
.df-livebar__meter{display:flex;gap:6px;align-items:center;font-variant-numeric:tabular-nums;white-space:nowrap}
.df-livebar__meter progress{width:clamp(48px,7vw,112px);height:7px;accent-color:var(--df-accent)}
.df-livebar.is-completed progress{accent-color:var(--df-ok)}
.df-livebar.is-failed progress{accent-color:var(--df-err)}
@container (max-width:520px){.df-assistant__head{overflow-x:auto;scrollbar-width:thin}.df-assistant__target,.df-assistant__title{display:none}.df-assistant__head>*{flex-shrink:0}}
@container (max-width:690px){.df-livebar__label{display:none}.df-livebar__meter progress{width:54px}.df-livebar__step{flex:0 1 auto}}
@container (max-width:430px){.df-livebar__meter progress{display:none}.df-livebar{gap:5px;overflow-x:auto}.df-livebar__btn{white-space:nowrap}.df-livebar__step{min-width:55px}}
.df-scores{color:var(--df-ink);overflow-wrap:anywhere}
.df-scores::backdrop{background:color-mix(in srgb,var(--df-bg) 70%,transparent)}
.df-scores ol{padding:0;list-style:none}
.df-scores li{border-top:1px solid var(--df-border);padding:10px 0;font-size:12px}
.df-scores time{display:block;font-size:11px;color:var(--df-ink-2);margin:3px 0}
.df-livebar__dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--df-border-strong)}
.df-livebar.is-running .df-livebar__dot{background:var(--df-accent);animation:df-live-pulse 1.15s ease-in-out infinite}
.df-livebar.is-completed .df-livebar__dot{background:var(--df-ok)}
.df-livebar.is-failed .df-livebar__dot{background:var(--df-err)}
.df-livebar.is-cancelled .df-livebar__dot{background:var(--df-warn)}
.df-livebar__label{flex:none;font-weight:750;color:var(--df-ink);letter-spacing:.02em}
.df-livebar__step{flex:none;max-width:42%;padding:2px 8px;border-radius:999px;font-weight:700;color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 12%,var(--df-layer-2));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-livebar.is-completed .df-livebar__step{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 12%,var(--df-layer-2))}
.df-livebar.is-failed .df-livebar__step{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 12%,var(--df-layer-2))}
.df-livebar.is-cancelled .df-livebar__step{color:var(--df-warn);background:color-mix(in srgb,var(--df-warn) 12%,var(--df-layer-2))}
.df-livebar__note{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.df-livebar__btn{flex:none;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer-2);color:var(--df-ink);font-size:11px;padding:3px 8px;cursor:pointer}
.df-livebar__btn:hover,.df-livebar__btn:focus-visible{border-color:var(--df-brand);color:var(--df-brand);outline:0}
@keyframes df-live-pulse{0%,100%{box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 16%,transparent)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--df-accent) 32%,transparent)}}
@keyframes df-node-flash{0%,100%{filter:brightness(1);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 30%,transparent),0 0 18px color-mix(in srgb,var(--df-accent) 22%,transparent)}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--df-accent) 46%,transparent),0 0 34px color-mix(in srgb,var(--df-accent) 52%,transparent)}}
.df-graph__node.is-run-running .df-node{background:color-mix(in srgb,var(--df-accent) 8%,var(--df-layer));border-color:var(--df-accent);animation:df-node-flash 1.05s ease-in-out infinite}
.df-graph__node.is-run-done .df-node{background:color-mix(in srgb,var(--df-ok) 9%,var(--df-layer));border-color:var(--df-ok);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-ok) 26%,transparent)}
.df-graph__node.is-run-failed .df-node{border-color:var(--df-err);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-err) 28%,transparent)}
.df-graph__node.is-run-skipped .df-node{opacity:.6}
.df-node{position:relative}
.df-node__run{position:absolute;top:8px;right:9px;z-index:2;max-width:96px;padding:2px 7px;border-radius:999px;font-size:9px;font-weight:750;letter-spacing:.03em;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.df-node__run.is-running{color:var(--df-on-brand);background:var(--df-accent)}
.df-node__run.is-done{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 16%,var(--df-layer))}
.df-node__run.is-failed{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 16%,var(--df-layer))}
.df-node__run.is-skipped{color:var(--df-warn);background:color-mix(in srgb,var(--df-warn) 16%,var(--df-layer))}
.df-graph__edge.is-run-active{stroke:var(--df-accent);stroke-width:2.6;filter:drop-shadow(0 0 6px color-mix(in srgb,var(--df-accent) 60%,transparent))}
.df-graph__edge.is-run-done{stroke:var(--df-ok)}
.df-graph__edge.is-run-failed{stroke:var(--df-err)}
.df-docitem[data-run-status]{position:relative}
.df-docitem[data-run-status]::after{content:"";position:absolute;right:9px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:var(--df-border-strong)}
.df-docitem[data-run-status="running"]::after{background:var(--df-accent);animation:df-live-pulse 1.15s ease-in-out infinite}
.df-docitem[data-run-status="done"]::after{background:var(--df-ok)}
.df-docitem[data-run-status="failed"]::after{background:var(--df-err)}
.df-docitem[data-run-status="skipped"]::after{background:var(--df-warn)}
.df-resident-toggle{display:inline-flex;align-items:center;gap:6px}
.df-resident-toggle__dot{display:flex;align-items:center;padding:2px;flex:none;width:24px;height:14px;border-radius:99px;background:var(--df-ink-2)}
.df-resident-toggle__dot::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--df-layer)}
.df-resident-toggle.is-on{color:var(--df-ink);background:var(--df-layer)}
.df-resident-toggle.is-on .df-resident-toggle__dot{background:var(--df-accent);justify-content:flex-end}
.df-resident-toggle:disabled{opacity:.55;cursor:default}
.df-resident-dialog p+p{margin-top:10px}
@container (max-width:620px){
.df-inspector:not(.is-collapsed),.df-docrail:not(.is-collapsed){position:relative;z-index:6;width:min(90cqw,380px);box-shadow:0 8px 32px color-mix(in srgb,var(--df-ink) 14%,transparent)}
.df-inspector:not(.is-collapsed){justify-self:end}
.df-docrail:not(.is-collapsed){justify-self:start}
}
@media(prefers-reduced-motion:reduce){.df-graph__node.is-run-running .df-node,.df-livebar.is-running .df-livebar__dot,.df-docitem[data-run-status="running"]::after{animation:none}}
@media(max-width:1180px){.df-assistant__target{max-width:120px}}
@media(max-width:760px){.df-toolbar{padding:7px}.df-livebar{padding:5px 8px;gap:6px}.df-livebar:not([data-df-live=idle]) .df-livebar__note{display:none}.df-livebar__step{max-width:52%}.df-assistant__head{padding:7px;overflow-x:auto}.df-assistant__target{display:none}.df-assistant__body{grid-template-columns:1fr;overflow:auto;overscroll-behavior:contain}.df-assistant__control{min-height:150px}.df-findings{height:auto;min-height:80px}.df-assistant__preview{display:flex;min-height:210px}.df-assistant__head .df-btn{padding:4px 6px}.df-assistant__title{display:none}.df-topology-apply{right:10px;bottom:10px}.df-topology-summary{grid-template-columns:1fr}}
/* Public Workflow Hub */
.df-viewswitch{display:inline-flex;align-items:center;gap:2px;padding:2px;border:1px solid var(--df-border-strong);border-radius:9px;background:var(--df-layer-2);flex:none}
.df-viewswitch__btn{appearance:none;border:0;border-radius:6px;background:transparent;color:var(--df-ink-2);padding:4px 10px;font-size:12px;line-height:18px;font-weight:650;white-space:nowrap;min-height:25px;transform:none}
.df-viewswitch__btn:hover{color:var(--df-ink);transform:none}
.df-viewswitch__btn[aria-pressed=true]{background:var(--df-layer);color:var(--df-accent);box-shadow:0 1px 3px color-mix(in srgb,var(--df-ink) 12%,transparent)}
.df-viewswitch__btn:disabled{opacity:.5;cursor:default}
.df-studio.is-hub{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.df-hub-view{grid-column:1/-1;min-width:0;min-height:0;height:100%;display:flex;overflow:hidden;outline:0;background:var(--df-bg);container-type:inline-size}
.df-hub-view[hidden]{display:none}
.df-hub-modal{position:relative;display:flex;flex-direction:column;flex:1;width:100%;height:100%;min-height:0;min-width:0;box-sizing:border-box}
.df-hub-head{display:flex;align-items:flex-start;gap:16px;padding:20px 24px 14px;border-bottom:1px solid var(--df-border);background:linear-gradient(135deg,color-mix(in srgb,var(--df-accent) 8%,var(--df-layer)),var(--df-layer) 62%);flex:none}
.df-hub-heading{min-width:0;flex:1}
.df-hub-kicker{font-size:10px;letter-spacing:.14em;font-weight:750;color:var(--df-accent)}
.df-hub-title{margin:4px 0 2px;font-size:22px;line-height:1.25;font-weight:750;letter-spacing:-.01em}
.df-hub-sub{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.55;max-width:780px}
.df-hub-head-actions{display:flex;align-items:center;gap:12px;margin-left:auto;flex:none}
.df-hub-repo-link{color:var(--df-accent);font-size:12px;font-weight:650;text-decoration:none;white-space:nowrap}
.df-hub-repo-link:hover{text-decoration:underline}
.df-hub-tabs{display:flex;gap:4px;padding:0 24px;border-bottom:1px solid var(--df-border);background:var(--df-layer);flex:none}
.df-hub-tab{appearance:none;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--df-ink-2);padding:10px 12px 9px;font-size:12.5px;font-weight:600;margin-bottom:-1px;transform:none}
.df-hub-tab:hover{color:var(--df-ink);transform:none}
.df-hub-tab.is-active{color:var(--df-accent);border-bottom-color:var(--df-accent)}
.df-hub-tab:disabled{opacity:.55}
.df-hub-body{flex:1;min-height:0;overflow:auto;padding:18px 24px 22px;background:var(--df-bg);overscroll-behavior:contain}
.df-hub-pane{display:flex;flex-direction:column;gap:14px;min-height:100%}
.df-hub-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.df-hub-search{flex:1 1 260px;min-width:190px}
.df-hub-search input{width:100%}
.df-hub-sort{display:flex;align-items:center;gap:6px;color:var(--df-ink-2);font-size:11.5px;white-space:nowrap;flex:none}
.df-hub-sort label{font-weight:600}
.df-hub-view input[type="text"],.df-hub-view input[type="search"],.df-hub-view select,.df-hub-view textarea{box-sizing:border-box;border:1px solid var(--df-border-strong);border-radius:8px;background:var(--df-layer);color:var(--df-ink);padding:7px 9px;outline:0;min-height:34px}
.df-hub-view input[type="text"]:focus,.df-hub-view input[type="search"]:focus,.df-hub-view select:focus,.df-hub-view textarea:focus{border-color:var(--df-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--df-accent) 16%,transparent)}
.df-hub-view input::placeholder,.df-hub-view textarea::placeholder{color:color-mix(in srgb,var(--df-ink-2) 72%,transparent)}
.df-hub-view select:disabled,.df-hub-view input:disabled,.df-hub-view textarea:disabled{opacity:.6;cursor:default}
.df-hub-toolbar select{max-width:180px}
.df-hub-count{color:var(--df-ink-2);font-size:11.5px;margin-left:auto;white-space:nowrap}
.df-hub-refresh{min-height:32px;padding:5px 9px;font-size:12px}
.df-hub-browse{display:grid;grid-template-columns:300px minmax(0,1fr);gap:18px;align-items:start;min-height:0;flex:1}
.df-hub-list{display:flex;flex-direction:column;gap:8px;min-width:0}
.df-hub-card{display:flex;flex-direction:column;align-items:stretch;gap:6px;text-align:left;border:1px solid var(--df-border);background:var(--df-layer);border-radius:12px;padding:12px 13px;color:var(--df-ink);cursor:pointer;transition:border-color .15s ease,box-shadow .15s ease,background .15s ease;min-width:0}
.df-hub-card:hover{border-color:var(--df-border-strong);background:var(--df-layer-2);transform:none}
.df-hub-card.is-selected{border-color:var(--df-accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--df-accent) 18%,transparent);background:var(--df-layer)}
.df-hub-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.df-hub-card-name{font-size:13.5px;line-height:1.35;font-weight:700;overflow-wrap:anywhere}
.df-hub-card-desc{margin:0;color:var(--df-ink-2);font-size:11.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.df-hub-card-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--df-ink-2);font-size:10.5px}
.df-hub-card-meta span:not(:last-child)::after{content:"·";margin-left:8px;opacity:.55}
.df-hub-downloads{display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border:1px solid color-mix(in srgb,var(--df-accent) 24%,var(--df-border));border-radius:999px;background:color-mix(in srgb,var(--df-accent) 8%,var(--df-layer));color:var(--df-accent);font-size:10px;line-height:1.3;font-weight:700;white-space:nowrap;flex:none;font-variant-numeric:tabular-nums}
.df-hub-download-icon{display:block;flex:none}
.df-hub-tags{display:flex;gap:5px;flex-wrap:wrap}
.df-hub-tag{font-size:10px;line-height:1.2;padding:3px 7px;border-radius:999px;background:var(--df-layer-2);border:1px solid var(--df-border);color:var(--df-ink-2);white-space:nowrap}
.df-hub-badge{font-size:10px;line-height:1.2;padding:4px 7px;border-radius:999px;white-space:nowrap;font-weight:700;flex:none;border:1px solid transparent}
.df-hub-badge.is-installed{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 12%,var(--df-layer));border-color:color-mix(in srgb,var(--df-ok) 32%,var(--df-border))}
.df-hub-badge.is-update{color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 11%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 34%,var(--df-border))}
.df-hub-list-empty{display:flex;flex-direction:column;gap:5px;padding:24px 14px;border:1px dashed var(--df-border-strong);border-radius:12px;color:var(--df-ink-2);font-size:12px;text-align:center}
.df-hub-list-empty strong{color:var(--df-ink)}
.df-hub-fuzzy-hint{font-size:11px;line-height:1.5;color:var(--df-ink-2);padding-top:2px}
.df-hub-detail{border:1px solid var(--df-border);border-radius:14px;background:var(--df-layer);padding:18px;min-width:0;min-height:300px}
.df-hub-detail-empty{display:grid;place-items:center;min-height:260px;color:var(--df-ink-2);font-size:12px}
.df-hub-detail-inner{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.df-hub-detail-title{margin:0;font-size:20px;line-height:1.3;font-weight:750;overflow-wrap:anywhere}
.df-hub-detail-by{color:var(--df-ink-2);font-size:11.5px;margin-top:3px}
.df-hub-version-picker{display:flex;align-items:center;gap:6px;color:var(--df-ink-2);font-size:11px;flex:none}
.df-hub-version-picker select{max-width:190px;min-height:30px;padding:4px 7px;font-size:11.5px}
.df-hub-detail-desc{margin:0;color:var(--df-ink-2);font-size:12.5px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
.df-hub-metas{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:8px}
.df-hub-metas>div{display:flex;flex-direction:column;gap:3px;padding:8px 9px;border:1px solid var(--df-border);border-radius:9px;background:var(--df-layer-2);min-width:0}
.df-hub-metas span{font-size:10px;color:var(--df-ink-2);line-height:1.3}
.df-hub-metas strong{font-size:11.5px;font-weight:650;line-height:1.4;overflow-wrap:anywhere}
.df-hub-meta-downloads strong{font-variant-numeric:tabular-nums}
.df-hub-banner{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--df-border);background:var(--df-layer-2);font-size:12px;line-height:1.55;flex-wrap:wrap;min-width:0;overflow-wrap:anywhere}
.df-hub-banner>div{min-width:0;flex:1}
.df-hub-banner p{margin:3px 0 0}
.df-hub-banner.is-warn{border-color:color-mix(in srgb,var(--df-warn) 38%,var(--df-border));background:color-mix(in srgb,var(--df-warn) 8%,var(--df-layer));color:var(--df-ink)}
.df-hub-banner.is-error{border-color:color-mix(in srgb,var(--df-err) 42%,var(--df-border));background:color-mix(in srgb,var(--df-err) 8%,var(--df-layer));color:var(--df-ink)}
.df-hub-banner.is-ok{border-color:color-mix(in srgb,var(--df-ok) 42%,var(--df-border));background:color-mix(in srgb,var(--df-ok) 9%,var(--df-layer));color:var(--df-ink)}
.df-hub-link{appearance:none;border:0;border-radius:0;background:transparent;color:var(--df-accent);font-weight:650;font-size:12px;padding:0;text-decoration:underline;white-space:nowrap;transform:none}
.df-hub-link:hover{transform:none}
.df-hub-link:disabled{opacity:.55}
.df-hub-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:40px 16px;min-height:240px;color:var(--df-ink-2);flex:1}
.df-hub-state h3{margin:0;color:var(--df-ink);font-size:16px;font-weight:700}
.df-hub-state p{margin:0;max-width:480px;font-size:12px;line-height:1.6}
.df-hub-state .df-btn{margin-top:6px}
.df-hub-state-error h3{color:var(--df-err)}
.df-hub-inline-state{display:flex;align-items:center;gap:8px;padding:14px 0;color:var(--df-ink-2);font-size:12px}
.df-hub-spinner{width:14px;height:14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--df-accent) 25%,var(--df-border));border-top-color:var(--df-accent);display:inline-block;animation:df-hub-spin .8s linear infinite;flex:none}
@keyframes df-hub-spin{to{transform:rotate(360deg)}}
.df-hub-preview{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-install-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:2px}
.df-hub-install{min-height:36px;padding:8px 16px;font-size:12.5px}
.df-hub-compat{font-size:11.5px;color:var(--df-ink-2)}
.df-hub-hash{display:flex;align-items:baseline;gap:8px;font-size:10.5px;color:var(--df-ink-2);flex-wrap:wrap;min-width:0}
.df-hub-hash code{font:10.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-all;background:var(--df-layer-2);border:1px solid var(--df-border);border-radius:5px;padding:2px 6px;color:var(--df-ink);user-select:all}
.df-hub-install-note{margin:0;color:var(--df-ink-2);font-size:11px;line-height:1.55}
.df-hub-readme-wrap{border-top:1px solid var(--df-border);padding-top:12px;margin-top:2px;min-width:0}
.df-hub-readme-wrap h4{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.03em;color:var(--df-ink-2)}
.df-hub-readme{margin:0;padding:12px;border:1px solid var(--df-border);border-radius:10px;background:var(--df-layer-2);white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.65 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;max-height:360px;overflow:auto;color:var(--df-ink)}
.df-hub-warnings{margin:4px 0 0;padding-left:18px;font-size:11px;line-height:1.55}
.df-hub-foot{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:9px 24px;border-top:1px solid var(--df-border);background:var(--df-layer);color:var(--df-ink-2);font-size:10.5px;line-height:1.45;flex:none}
.df-hub-version{white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.df-hub-confirm-layer{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--df-bg) 72%,transparent);backdrop-filter:blur(3px)}
.df-hub-confirm{width:min(440px,100%);background:var(--df-layer);border:1px solid var(--df-border-strong);border-radius:14px;padding:20px;box-shadow:0 18px 48px color-mix(in srgb,var(--df-ink) 22%,transparent);color:var(--df-ink)}
.df-hub-confirm-title{margin:0 0 8px;font-size:16px;font-weight:700}
.df-hub-confirm-body{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.65;overflow-wrap:anywhere}
.df-hub-confirm-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:16px}
.df-hub-upload-intro h3{margin:0 0 6px;font-size:16px;font-weight:700}
.df-hub-upload-intro p{margin:0 0 10px;color:var(--df-ink-2);font-size:12px;line-height:1.65}
.df-hub-form{display:flex;flex-direction:column;gap:12px;min-width:0}
.df-hub-grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.df-hub-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.df-hub-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.df-hub-field>label{font-size:11.5px;font-weight:650;color:var(--df-ink)}
.df-hub-field>small{color:var(--df-ink-2);font-size:10.5px;line-height:1.45}
.df-hub-field textarea{resize:vertical;min-height:60px;line-height:1.55}
.df-hub-prep-summary{align-self:flex-start;font-size:11px;color:var(--df-ink-2);border:1px solid var(--df-border);background:var(--df-layer);border-radius:999px;padding:4px 9px}
.df-hub-login-hint{margin:0;font-size:11px;color:var(--df-ink-2);line-height:1.6}
.df-hub-consent{display:flex;gap:9px;align-items:flex-start;padding:11px 12px;border:1px solid var(--df-border-strong);border-radius:10px;background:var(--df-layer);font-size:12px;line-height:1.6;cursor:pointer}
.df-hub-consent input[type="checkbox"]{margin:3px 0 0;flex:none;accent-color:var(--df-brand);width:14px;height:14px}
.df-hub-form-actions{display:flex;justify-content:flex-end;padding-top:2px}
.df-hub-success{max-width:680px;width:100%;margin:24px auto;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;padding:24px;border:1px solid var(--df-border);border-radius:16px;background:var(--df-layer)}
.df-hub-success-mark{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-weight:700;color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 13%,var(--df-layer));border:1px solid color-mix(in srgb,var(--df-ok) 34%,var(--df-border))}
.df-hub-success h3{margin:0;font-size:20px;font-weight:750}
.df-hub-success p{margin:0;font-size:12px;line-height:1.65;overflow-wrap:anywhere}
.df-hub-muted{color:var(--df-ink-2)!important;font-size:11.5px!important;max-width:540px}
.df-hub-success-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px}
.df-hub-view a.df-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;line-height:1.4}
.df-hub-view a.df-btn:hover{transform:translateY(-1px)}
.df-hub-sub-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.df-hub-sub-head h3{margin:0 0 4px;font-size:16px;font-weight:700}
.df-hub-sub-head p{margin:0;color:var(--df-ink-2);font-size:12px;line-height:1.6}
.df-hub-sub-list{display:flex;flex-direction:column;gap:10px}
.df-hub-sub-card{border:1px solid var(--df-border);background:var(--df-layer);border-radius:12px;padding:14px 15px;display:flex;flex-direction:column;gap:8px;min-width:0}
.df-hub-sub-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.df-hub-sub-top h4{margin:0 0 2px;font-size:14px;font-weight:700;overflow-wrap:anywhere}
.df-hub-sub-id{font-size:11px;color:var(--df-ink-2);overflow-wrap:anywhere}
.df-hub-status{font-size:10.5px;line-height:1.2;padding:4px 9px;border-radius:999px;font-weight:700;white-space:nowrap;border:1px solid var(--df-border);background:var(--df-layer-2);color:var(--df-ink-2)}
.df-hub-status.is-merged{color:var(--df-ok);background:color-mix(in srgb,var(--df-ok) 11%,var(--df-layer));border-color:color-mix(in srgb,var(--df-ok) 34%,var(--df-border))}
.df-hub-status.is-pending,.df-hub-status.is-draft{color:var(--df-accent);background:color-mix(in srgb,var(--df-accent) 10%,var(--df-layer));border-color:color-mix(in srgb,var(--df-accent) 32%,var(--df-border))}
.df-hub-status.is-closed{color:var(--df-err);background:color-mix(in srgb,var(--df-err) 9%,var(--df-layer));border-color:color-mix(in srgb,var(--df-err) 32%,var(--df-border))}
.df-hub-sub-meta{display:flex;gap:14px;flex-wrap:wrap;font-size:11px;color:var(--df-ink-2)}
.df-hub-sub-note{margin:0;font-size:12px;color:var(--df-ink-2);line-height:1.55}
.df-hub-sub-actions{display:flex;gap:8px;flex-wrap:wrap}
.df-hub-review-note{margin:0;font-size:11px;color:var(--df-ink-2);line-height:1.55}
.df-hub-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.df-hub-view button:focus-visible,.df-hub-view a:focus-visible,.df-hub-view input:focus-visible,.df-hub-view select:focus-visible,.df-hub-view textarea:focus-visible{outline:2px solid var(--df-accent);outline-offset:2px}
@media(max-width:800px){
.df-hub-head{padding:14px 14px 10px;flex-wrap:wrap;gap:8px 12px}
.df-hub-tabs{padding:0 10px}
.df-hub-body{padding:12px 14px 16px}
.df-hub-browse{grid-template-columns:1fr}
.df-hub-list{max-height:230px;overflow:auto;padding-right:2px}
.df-hub-grid-2,.df-hub-grid-3{grid-template-columns:1fr}
.df-hub-count{margin-left:0}
.df-hub-foot{padding:8px 14px;flex-wrap:wrap;gap:3px 12px}
.df-hub-title{font-size:19px}
.df-hub-sub-head{align-items:stretch}
.df-hub-version-picker{width:100%;justify-content:space-between}
.df-hub-version-picker select{max-width:none;flex:1}
}
@media(prefers-reduced-motion:reduce){.df-hub-spinner{animation:none}}
`;

// src/client/skill-menu.js
function flowSkillSource({ inputTriggers, sessions, remote }) {
  return {
    trigger: "/",
    name: "deepseek-flow",
    order: 3,
    showGroupTitle: false,
    async candidates({ sessionId }, { query, signal }) {
      if (signal.aborted || sessions.subagentAddress(sessionId) !== void 0) return [];
      const binding = sessions.binding(sessionId);
      if (!binding) return [];
      const controller = inputTriggers.sessionOf(binding.ctx);
      if (!controller.lexicon?.getSnapshot) return [];
      const result = await remote.skills.list({ sessionId }, signal);
      if (!result.ok || signal.aborted || sessions.binding(sessionId) !== binding) return [];
      const known = new Set(controller.lexicon.getSnapshot().get("/"));
      const search = query.trim().toLowerCase();
      return result.value.skills.filter(({ name }) => name.startsWith("dsf-") && !known.has(name) && name.includes(search)).map(({ name, description }) => ({ name, description }));
    },
    onPick({ candidate }) {
      return { text: `/${candidate.name} ` };
    }
  };
}

// src/client/hub-panel.js
var import_react2 = __toESM(require("react"), 1);

// src/client/hub-copy.js
function hubCopy(language) {
  if (language === "zh") return zh;
  return en;
}
function hubErrorCode(error) {
  if (typeof error?.code === "string" && /^HUB_[A-Z0-9_]+$/.test(error.code)) return error.code;
  const raw = String(error?.message ?? error ?? "");
  return raw.match(/\bHUB_[A-Z0-9_]+\b/)?.[0] ?? null;
}
function isHubCatalogStale(error) {
  const code = hubErrorCode(error);
  return code === "HUB_INDEX_CHANGED" || code === "HUB_FLOW_CHANGED" || code === "HUB_GITHUB_CONFLICT";
}
function hubErrorText(error, copy) {
  const raw = String(error?.message ?? error ?? "").replace(/^Error:\s*/i, "").trim();
  if (!raw) return copy.unknownError;
  const code = hubErrorCode(error);
  if (!code) return raw;
  const detail = raw.replace(new RegExp(`^${code}\\s*:?\\s*`), "").replace(new RegExp(`^${code}\\b[^A-Za-z0-9_]*`), "").trim();
  switch (code) {
    case "HUB_GITHUB_AUTH":
      return copy.errGithubAuth;
    case "HUB_GITHUB_RATE_LIMIT":
      return copy.errRateLimit;
    case "HUB_UNAVAILABLE":
      return copy.errUnavailable;
    case "HUB_DOWNLOAD_FAILED":
      return copy.errDownloadFailed;
    case "HUB_GITHUB_FORBIDDEN":
      return copy.errForbidden;
    case "HUB_GITHUB_CONFLICT":
      return copy.errGithubConflict;
    case "HUB_INDEX_CHANGED":
      return copy.errIndexChanged;
    case "HUB_FLOW_CHANGED":
      return copy.errChanged;
    case "HUB_CONSENT_REQUIRED":
      return copy.consentRequired;
    case "HUB_UPLOAD_LOCAL_ONLY":
      return copy.errUploadLocalOnly;
    case "HUB_UPLOAD_INCOMPLETE":
      return copy.errUploadIncomplete;
    case "HUB_UPLOAD_UNAVAILABLE":
      return copy.errUploadUnavailable;
    case "HUB_UPLOAD_INVALID":
      return copy.errUploadInvalid(detail);
    case "HUB_ID_TAKEN":
      return copy.errIdTaken;
    case "HUB_VERSION_EXISTS":
      return copy.errVersionExists;
    case "HUB_VERSION_ORDER":
      return copy.errVersionOrder;
    case "HUB_FORK_PENDING":
      return copy.errForkPending;
    case "HUB_FORK_SYNC":
      return copy.errForkSync;
    case "HUB_FORK_FAILED":
      return copy.errForkFailed;
    case "HUB_BRANCH_CREATE_FAILED":
      return copy.errBranchCreateFailed;
    case "HUB_UPLOAD_WRITE_FAILED":
      return copy.errUploadWriteFailed;
    case "HUB_INDEX_INVALID":
      return copy.errIndexInvalid;
    case "HUB_UPLOAD_FAILED":
      return copy.errUploadFailed;
    case "HUB_INCOMPATIBLE":
      return copy.errIncompatible;
    case "HUB_FLOW_EXISTS":
      return copy.errFlowExists;
    case "HUB_FLOW_ID_CONFLICT":
      return copy.errFlowIdConflict;
    case "HUB_INSTALL_FAILED":
      return copy.errInstallFailed;
    case "HUB_INVALID_REQUEST":
      return copy.errInvalidRequest;
    case "HUB_WORKFLOW_NOT_FOUND":
    case "HUB_VERSION_NOT_FOUND":
      return copy.errNotFound;
    case "HUB_GITHUB_RESPONSE":
    case "HUB_GITHUB_REJECTED":
    case "HUB_GITHUB_NOT_FOUND":
      return copy.errGithubAction;
    default:
      if (code.startsWith("HUB_GITHUB_HTTP_")) return copy.errGithubAction;
      return detail || raw;
  }
}
var en = {
  entry: "Workflow Hub",
  entryShort: "Hub",
  entryTitle: "Browse, install and publish community workflows in the public Workflow Hub",
  viewSwitchLabel: "Switch between Studio and Workflow Hub",
  viewStudio: "Studio",
  viewStudioTitle: "Return to the workflow editor",
  hubBusyHint: "Finish the current upload or installation before returning to Studio.",
  kicker: "DEEPSEEK FLOW \xB7 COMMUNITY",
  title: "Public Workflow Hub",
  subtitle: "Discover, inspect and install community-built DSF workflows. Publishing is always opt-in.",
  openRepo: "View repository",
  close: "Close",
  tabBrowse: "Discover",
  tabUpload: "Publish",
  tabSubmissions: "My submissions",
  refresh: "Refresh",
  refreshing: "Refreshing\u2026",
  retry: "Retry",
  cancel: "Cancel",
  loadingCatalog: "Loading the public catalog\u2026",
  loadingPreview: "Verifying the package and preparing installation\u2026",
  loadingSubmissions: "Checking your submissions\u2026",
  searchLabel: "Search workflows",
  searchPlaceholder: "Search name, tag, author or description",
  sortLabel: "Sort",
  sortHot: "Hot",
  sortNewest: "Newest",
  sortRelevance: "Relevance",
  sortName: "Name",
  allCategories: "All categories",
  resultsCount: (shown, total) => `${shown} of ${total} workflows`,
  noMatches: "No workflows match these filters.",
  noMatchesHint: "Try another keyword or choose all categories.",
  fuzzySearchHint: "Search tolerates typos and matches names, tags and descriptions \u2014 try fewer words.",
  emptyCatalog: "No workflows have been published yet.",
  emptyCatalogHint: "The first approved workflow will appear here.",
  catalogFailedTitle: "Could not load the public catalog",
  selectHint: "Select a workflow to inspect its details.",
  versionLabel: "Version",
  latestLabel: "latest",
  category: "Category",
  licenseLabel: "License",
  tagsLabel: "Tags",
  sizeLabel: "Package size",
  downloads: "Downloads",
  downloadsCount: (exact) => `${exact} downloads`,
  checksumLabel: "SHA-256",
  minPluginLabel: "Requires DeepSeek Flow",
  publishedLabel: "Published",
  installedLabel: "Status",
  notInstalled: "Not installed in this Session",
  installedVersion: (version) => `Installed v${version}`,
  installedModified: (version) => `Installed v${version} \xB7 edited locally`,
  installedBadge: "Installed",
  installedModifiedBadge: "Installed \xB7 edited",
  updateBadge: "Update available",
  compatible: "Compatible with this plugin version.",
  incompatible: (needed, current) => `Needs DeepSeek Flow ${needed} or newer. The running plugin is ${current}.`,
  install: "Install in this Session",
  updateTo: (version) => `Update to v${version}`,
  reinstall: "Reinstall this version",
  installOlder: (version) => `Install v${version} (older)`,
  installing: "Installing\u2026",
  installUnconfirmed: "The Host did not confirm the installed workflow. Check the Session before retrying.",
  installSuccess: (name) => `\u201C${name}\u201D is installed in this Session.`,
  installDone: "Installed",
  installNote: "The Host verifies the package checksum, protocol and catalog metadata before installing. Installation creates an ordinary editable workflow in this Session.",
  overwriteTitle: "Replace the installed workflow?",
  overwriteBody: (name, from, to, edited) => `\u201C${name}\u201D is currently installed at v${from}${edited ? " with local edits" : ""}. Installing v${to} replaces the saved local copy in this Session with the reviewed public package.`,
  overwriteConfirm: "Replace installed copy",
  overwriteLatest: "Replace saved copy",
  dirtyTarget: "Save or discard your changes to this installed workflow before updating it from the Hub. No changes were installed.",
  foreignConflict: "This Session already contains a local workflow with the reserved id for this Hub entry, but it was not installed from the Hub. Rename or remove that local workflow before installing.",
  previewFailedTitle: "Could not verify this package",
  readmeLabel: "Workflow README",
  packageWarnings: "Package notes",
  staleCatalog: "Showing the last cached catalog because the public index could not be refreshed.",
  uploadTitle: "Publish a workflow to the public hub",
  uploadIntro: "Choose a workflow saved in this Session. The Host builds a portable package from its saved Markdown documents, then opens a GitHub pull request for maintainer review. Nothing is uploaded until you explicitly confirm below.",
  uploadExplicit: "Upload is off by default. Submitting does not publish immediately: a maintainer must review the package and its license, safety and ownership, then merge the pull request. Only workflows in the merged public index become installable.",
  selectFlow: "Workflow to publish",
  noLocalFlows: "There is no saved workflow in this Session to publish. Create and save one in Studio first.",
  preparing: "Preparing a portable package preview\u2026",
  prepareFailed: "Could not prepare this workflow for upload",
  prepSummary: (nodes, edges, docs) => `${nodes} nodes \xB7 ${edges} edges \xB7 ${docs} step documents`,
  loginHint: "GitHub authentication is required for the final upload step. Use an existing `gh auth login` session or configure DEEPSEEK_FLOW_GITHUB_TOKEN on the Host. The plugin never stores or displays your token.",
  workflowId: "Workflow id",
  workflowIdHint: "Lowercase letters, digits and hyphens; 2\u201348 characters. Must be unique in the public hub.",
  version: "Version",
  versionHint: "Strict semantic version, for example 1.0.0.",
  name: "Display name",
  description: "Short description",
  descriptionHint: "10\u2013280 characters, shown on catalog cards.",
  tags: "Tags",
  tagsHint: "Comma-separated lowercase tags, up to 8.",
  tagsTooMany: "Use at most 8 tags.",
  license: "License",
  licenseHint: "You must have the right to publish this workflow under the selected license.",
  authorName: "Author display name (optional)",
  authorNameHint: "Defaults to your verified GitHub login.",
  readme: "Public README",
  readmeHint: "At least 20 characters. Explain what the workflow does, its inputs and outputs, and any requirements. Do not include secrets or private data.",
  consent: "I confirm that I own or have permission to publish this workflow under the selected license, that it contains no secrets or private data, and that I consent to public distribution through a GitHub pull request. I understand that it becomes public only after maintainer review and merge.",
  consentRequired: "Tick the explicit publication confirmation before submitting.",
  uploadButton: "Open review pull request",
  uploading: "Submitting for review\u2026",
  uploadUnconfirmed: "GitHub did not return the created pull request. Check your GitHub notifications before retrying.",
  uploadSuccessTitle: "Pull request opened for review",
  uploadSuccessBody: (name, id, version) => `\u201C${name}\u201D (${id} v${version}) is waiting for maintainer review. It is not in the public catalog until the pull request is merged.`,
  uploadReviewNote: "After merging, the public catalog refreshes automatically. You can track the pull request here or on GitHub.",
  uploadLedgerWarning: "The pull request was created, but its review status could not be saved locally. Keep the pull request link to track it on GitHub \u2014 do not submit again.",
  openPullRequest: "Open pull request on GitHub",
  viewSubmission: "View submission status",
  uploadAnother: "Prepare another upload",
  uploadErrorTitle: "Upload was not submitted",
  submissionsTitle: "Your hub submissions",
  submissionsIntro: "Track pull requests opened from this Host. Status is refreshed from GitHub when possible.",
  refreshStatus: "Refresh statuses",
  noSubmissions: "No submissions from this Host yet.",
  noSubmissionsHint: "Use the Publish tab to prepare an explicit pull request.",
  prLabel: "Pull request",
  submittedLabel: "Submitted",
  updatedLabel: "Updated",
  statusPending: "In review",
  statusDraft: "Draft",
  statusMerged: "Merged",
  statusClosed: "Closed",
  mergedHint: "Merged: refresh the public catalog to see it in Discover.",
  closedHint: "Closed without merging. See the pull request for reviewer feedback.",
  mergedRefresh: "Refresh catalog",
  submissionWarnings: "Some statuses could not be refreshed",
  statusErrorTitle: "Could not load submission statuses",
  statusReviewNote: "Only a maintainer merge publishes a workflow. Pending and closed pull requests never appear as installable entries.",
  footerNote: "Public packages are validated and checksum-verified before installation. Review the README and license before installing.",
  pluginVersion: (version) => `DeepSeek Flow ${version}`,
  categoryNames: {
    general: "General",
    research: "Research",
    engineering: "Engineering",
    writing: "Writing",
    data: "Data",
    automation: "Automation",
    education: "Education",
    productivity: "Productivity"
  },
  unknownError: "The operation failed. Check your connection and try again.",
  errGithubAuth: "GitHub authentication is required. Run `gh auth login` or set DEEPSEEK_FLOW_GITHUB_TOKEN on the Host, then retry. If an earlier attempt may have created a fork, branch or pull request, check GitHub first.",
  errRateLimit: "GitHub rate limit reached. Wait a little and try again. If an earlier attempt created a fork, branch or pull request, check GitHub before retrying.",
  errUnavailable: "The public Workflow Hub is unreachable. Check your connection and retry.",
  errDownloadFailed: "Could not download or verify the package from the public hub. Check your connection and retry.",
  errForbidden: "GitHub denied this action for the authenticated account. Check repository permissions and retry.",
  errChanged: "The installed workflow or public catalog changed after the preview. Refreshing now; review the latest details before retrying.",
  errIndexChanged: "The public catalog changed while you were working. The catalog is being refreshed; review the latest details before retrying. If a submission branch was already created, check your GitHub fork before submitting again.",
  errGithubConflict: "GitHub reported a repository conflict while submitting. The catalog is being refreshed; if a branch or pull request was already created, check your GitHub fork before retrying.",
  errUploadInvalid: (detail) => detail ? `Check the upload details and try again.
${detail}` : "Check the upload details and try again.",
  errUploadLocalOnly: "Only a workflow saved in this Session can be published. Save or copy it into this Session first.",
  errUploadIncomplete: "The saved workflow has no WORKFLOW.md entry document. Save it in Studio before uploading.",
  errUploadUnavailable: "Upload is unavailable on this Host because the local workflow loader is not configured.",
  errIdTaken: "That workflow id is already owned by another GitHub account in the public hub. Choose a different id.",
  errVersionExists: "This version is already published. Increase the version number.",
  errVersionOrder: "The new version must be greater than the latest published version.",
  errForkPending: "Your GitHub fork is still being created or synced. Wait a moment, check GitHub, and retry.",
  errForkSync: "Could not sync your GitHub fork with the public repository. Open your fork on GitHub, sync it with upstream, then retry.",
  errForkFailed: "GitHub did not accept the fork request. Check your GitHub account access, then retry.",
  errBranchCreateFailed: "Could not create the submission branch on your GitHub fork. Check your GitHub permissions and try again.",
  errUploadWriteFailed: "GitHub did not accept the workflow files on your fork. Another submission may have used the same path; check your fork and retry.",
  errIndexInvalid: "The public hub index could not be read for preflight. No pull request was opened; retry shortly.",
  errUploadFailed: "The upload did not complete. Check your GitHub fork for a partial submission before retrying.",
  errIncompatible: "This workflow is not compatible with the running DeepSeek Flow version.",
  errFlowExists: "This workflow is already installed in this Session. Review the latest preview and confirm an explicit update before retrying.",
  errFlowIdConflict: "This Session already has a local workflow using the hub's reserved ID. Rename or remove it, or install from another Session.",
  errInstallFailed: "The Host did not confirm the installation. Refresh the preview and try again.",
  errInvalidRequest: "The request was incomplete. Refresh the preview and try again.",
  errNotFound: "The requested workflow or version is no longer in the public catalog. Refresh the catalog and try again.",
  errGithubAction: "GitHub could not complete this action. Check your GitHub account and repository access, then retry. If an upload was in progress, check your GitHub fork for a branch or pull request first."
};
var zh = {
  entry: "\u5DE5\u4F5C\u6D41\u5E02\u573A",
  entryShort: "\u5E02\u573A",
  entryTitle: "\u5728\u516C\u5F00\u5DE5\u4F5C\u6D41\u5E02\u573A\u6D4F\u89C8\u3001\u5B89\u88C5\u548C\u53D1\u5E03\u793E\u533A\u5DE5\u4F5C\u6D41",
  viewSwitchLabel: "\u5728 Studio \u548C\u5DE5\u4F5C\u6D41\u5E02\u573A\u4E4B\u95F4\u5207\u6362",
  viewStudio: "Studio",
  viewStudioTitle: "\u8FD4\u56DE\u5DE5\u4F5C\u6D41\u7F16\u8F91\u5668",
  hubBusyHint: "\u8BF7\u7B49\u5F85\u5F53\u524D\u4E0A\u4F20\u6216\u5B89\u88C5\u5B8C\u6210\u540E\u518D\u8FD4\u56DE Studio\u3002",
  kicker: "DEEPSEEK FLOW \xB7 \u793E\u533A",
  title: "\u516C\u5F00\u5DE5\u4F5C\u6D41\u5E02\u573A",
  subtitle: "\u53D1\u73B0\u3001\u68C0\u67E5\u5E76\u5B89\u88C5\u793E\u533A\u5236\u4F5C\u7684 DSF \u5DE5\u4F5C\u6D41\u3002\u53D1\u5E03\u59CB\u7EC8\u7531\u4F60\u660E\u786E\u5F00\u542F\u3002",
  openRepo: "\u67E5\u770B\u516C\u5F00\u4ED3\u5E93",
  close: "\u5173\u95ED",
  tabBrowse: "\u53D1\u73B0",
  tabUpload: "\u53D1\u5E03",
  tabSubmissions: "\u6211\u7684\u63D0\u4EA4",
  refresh: "\u5237\u65B0",
  refreshing: "\u5237\u65B0\u4E2D\u2026",
  retry: "\u91CD\u8BD5",
  cancel: "\u53D6\u6D88",
  loadingCatalog: "\u6B63\u5728\u52A0\u8F7D\u516C\u5F00\u76EE\u5F55\u2026",
  loadingPreview: "\u6B63\u5728\u6821\u9A8C\u5DE5\u4F5C\u6D41\u5305\u5E76\u51C6\u5907\u5B89\u88C5\u2026",
  loadingSubmissions: "\u6B63\u5728\u67E5\u8BE2\u63D0\u4EA4\u72B6\u6001\u2026",
  searchLabel: "\u641C\u7D22\u5DE5\u4F5C\u6D41",
  searchPlaceholder: "\u641C\u7D22\u540D\u79F0\u3001\u6807\u7B7E\u3001\u4F5C\u8005\u6216\u8BF4\u660E",
  sortLabel: "\u6392\u5E8F",
  sortHot: "\u70ED\u95E8",
  sortNewest: "\u6700\u65B0\u53D1\u5E03",
  sortRelevance: "\u76F8\u5173\u5EA6",
  sortName: "\u540D\u79F0",
  allCategories: "\u5168\u90E8\u5206\u7C7B",
  resultsCount: (shown, total) => `\u663E\u793A ${shown} / ${total} \u4E2A\u5DE5\u4F5C\u6D41`,
  noMatches: "\u6CA1\u6709\u7B26\u5408\u7B5B\u9009\u6761\u4EF6\u7684\u5DE5\u4F5C\u6D41\u3002",
  noMatchesHint: "\u6362\u4E00\u4E2A\u5173\u952E\u8BCD\uFF0C\u6216\u9009\u62E9\u5168\u90E8\u5206\u7C7B\u3002",
  fuzzySearchHint: "\u641C\u7D22\u652F\u6301\u62FC\u5199\u5BB9\u9519\uFF0C\u4F1A\u5339\u914D\u540D\u79F0\u3001\u6807\u7B7E\u548C\u8BF4\u660E \u2014 \u53EF\u4EE5\u5C11\u8F93\u51E0\u4E2A\u8BCD\u3002",
  emptyCatalog: "\u8FD8\u6CA1\u6709\u5DF2\u53D1\u5E03\u7684\u5DE5\u4F5C\u6D41\u3002",
  emptyCatalogHint: "\u7B2C\u4E00\u4E2A\u901A\u8FC7\u5BA1\u6838\u7684\u5DE5\u4F5C\u6D41\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\u3002",
  catalogFailedTitle: "\u65E0\u6CD5\u52A0\u8F7D\u516C\u5F00\u76EE\u5F55",
  selectHint: "\u9009\u62E9\u4E00\u4E2A\u5DE5\u4F5C\u6D41\u67E5\u770B\u8BE6\u60C5\u3002",
  versionLabel: "\u7248\u672C",
  latestLabel: "\u6700\u65B0",
  category: "\u5206\u7C7B",
  licenseLabel: "\u8BB8\u53EF\u8BC1",
  tagsLabel: "\u6807\u7B7E",
  sizeLabel: "\u5305\u5927\u5C0F",
  downloads: "\u4E0B\u8F7D",
  downloadsCount: (exact) => `${exact} \u6B21\u4E0B\u8F7D`,
  checksumLabel: "SHA-256",
  minPluginLabel: "\u6240\u9700 DeepSeek Flow \u7248\u672C",
  publishedLabel: "\u53D1\u5E03\u65F6\u95F4",
  installedLabel: "\u5B89\u88C5\u72B6\u6001",
  notInstalled: "\u5F53\u524D Session \u672A\u5B89\u88C5",
  installedVersion: (version) => `\u5DF2\u5B89\u88C5 v${version}`,
  installedModified: (version) => `\u5DF2\u5B89\u88C5 v${version} \xB7 \u672C\u5730\u5DF2\u4FEE\u6539`,
  installedBadge: "\u5DF2\u5B89\u88C5",
  installedModifiedBadge: "\u5DF2\u5B89\u88C5 \xB7 \u6709\u4FEE\u6539",
  updateBadge: "\u6709\u66F4\u65B0",
  compatible: "\u4E0E\u5F53\u524D\u63D2\u4EF6\u7248\u672C\u517C\u5BB9\u3002",
  incompatible: (needed, current) => `\u9700\u8981 DeepSeek Flow ${needed} \u6216\u66F4\u65B0\u7248\u672C\uFF0C\u5F53\u524D\u63D2\u4EF6\u4E3A ${current}\u3002`,
  install: "\u5B89\u88C5\u5230\u5F53\u524D Session",
  updateTo: (version) => `\u66F4\u65B0\u5230 v${version}`,
  reinstall: "\u91CD\u65B0\u5B89\u88C5\u6B64\u7248\u672C",
  installOlder: (version) => `\u5B89\u88C5 v${version}\uFF08\u65E7\u7248\u672C\uFF09`,
  installing: "\u6B63\u5728\u5B89\u88C5\u2026",
  installUnconfirmed: "Host \u6CA1\u6709\u786E\u8BA4\u5B89\u88C5\u7ED3\u679C\u3002\u91CD\u8BD5\u524D\u8BF7\u5148\u68C0\u67E5\u5F53\u524D Session\u3002",
  installSuccess: (name) => `\u201C${name}\u201D\u5DF2\u5B89\u88C5\u5230\u5F53\u524D Session\u3002`,
  installDone: "\u5DF2\u5B89\u88C5",
  installNote: "Host \u4F1A\u5728\u5B89\u88C5\u524D\u6821\u9A8C\u5DE5\u4F5C\u6D41\u5305\u7684\u5927\u5C0F\u3001SHA-256\u3001\u534F\u8BAE\u548C\u76EE\u5F55\u5143\u6570\u636E\u3002\u5B89\u88C5\u540E\u4F1A\u5728\u5F53\u524D Session \u521B\u5EFA\u4E00\u4E2A\u666E\u901A\u3001\u53EF\u7F16\u8F91\u7684\u5DE5\u4F5C\u6D41\u3002",
  overwriteTitle: "\u66FF\u6362\u5DF2\u5B89\u88C5\u7684\u5DE5\u4F5C\u6D41\uFF1F",
  overwriteBody: (name, from, to, edited) => `\u201C${name}\u201D\u5F53\u524D\u5B89\u88C5\u7684\u662F v${from}${edited ? "\uFF0C\u5E76\u5305\u542B\u672C\u5730\u4FEE\u6539" : ""}\u3002\u5B89\u88C5 v${to} \u4F1A\u7528\u7ECF\u8FC7\u6821\u9A8C\u7684\u516C\u5F00\u5DE5\u4F5C\u6D41\u5305\u66FF\u6362\u5F53\u524D Session \u4E2D\u4FDD\u5B58\u7684\u672C\u5730\u526F\u672C\u3002`,
  overwriteConfirm: "\u66FF\u6362\u5DF2\u5B89\u88C5\u526F\u672C",
  overwriteLatest: "\u66FF\u6362\u5DF2\u4FDD\u5B58\u526F\u672C",
  dirtyTarget: "\u8BF7\u5148\u4FDD\u5B58\u6216\u653E\u5F03\u8FD9\u4E2A\u5DF2\u5B89\u88C5\u5DE5\u4F5C\u6D41\u4E2D\u7684\u4FEE\u6539\uFF0C\u518D\u4ECE\u5E02\u573A\u66F4\u65B0\u3002\u672C\u6B21\u6CA1\u6709\u5B89\u88C5\u4EFB\u4F55\u5185\u5BB9\u3002",
  foreignConflict: "\u5F53\u524D Session \u5DF2\u6709\u4E00\u4E2A\u672C\u5730\u5DE5\u4F5C\u6D41\u5360\u7528\u4E86\u6B64\u5E02\u573A\u6761\u76EE\u7684\u4FDD\u7559 id\uFF0C\u4F46\u5B83\u4E0D\u662F\u4ECE\u5E02\u573A\u5B89\u88C5\u7684\u3002\u8BF7\u5148\u91CD\u547D\u540D\u6216\u5220\u9664\u8BE5\u672C\u5730\u5DE5\u4F5C\u6D41\uFF0C\u518D\u5B89\u88C5\u3002",
  previewFailedTitle: "\u65E0\u6CD5\u6821\u9A8C\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u5305",
  readmeLabel: "\u5DE5\u4F5C\u6D41 README",
  packageWarnings: "\u5305\u63D0\u793A",
  staleCatalog: "\u516C\u5F00\u7D22\u5F15\u5237\u65B0\u5931\u8D25\uFF0C\u6B63\u5728\u663E\u793A\u4E0A\u4E00\u6B21\u7F13\u5B58\u7684\u76EE\u5F55\u3002",
  uploadTitle: "\u53D1\u5E03\u5DE5\u4F5C\u6D41\u5230\u516C\u5F00\u5E02\u573A",
  uploadIntro: "\u9009\u62E9\u5F53\u524D Session \u4E2D\u5DF2\u4FDD\u5B58\u7684\u5DE5\u4F5C\u6D41\u3002Host \u4F1A\u7528\u5B83\u5DF2\u4FDD\u5B58\u7684 Markdown \u6587\u6863\u6784\u5EFA\u53EF\u79FB\u690D\u7684\u5DE5\u4F5C\u6D41\u5305\uFF0C\u7136\u540E\u521B\u5EFA\u4E00\u4E2A GitHub Pull Request \u4F9B\u7EF4\u62A4\u8005\u5BA1\u6838\u3002\u5728\u4F60\u4E8E\u4E0B\u65B9\u660E\u786E\u786E\u8BA4\u4E4B\u524D\uFF0C\u4E0D\u4F1A\u4E0A\u4F20\u4EFB\u4F55\u5185\u5BB9\u3002",
  uploadExplicit: "\u4E0A\u4F20\u9ED8\u8BA4\u5173\u95ED\u3002\u63D0\u4EA4\u4E0D\u4F1A\u7ACB\u5373\u53D1\u5E03\uFF1A\u7EF4\u62A4\u8005\u5FC5\u987B\u5BA1\u6838\u5DE5\u4F5C\u6D41\u5305\u53CA\u5176\u8BB8\u53EF\u8BC1\u3001\u5B89\u5168\u6027\u548C\u5F52\u5C5E\uFF0C\u7136\u540E\u5408\u5E76 Pull Request\u3002\u53EA\u6709\u8FDB\u5165\u5DF2\u5408\u5E76\u516C\u5F00\u7D22\u5F15\u7684\u5DE5\u4F5C\u6D41\u624D\u53EF\u5B89\u88C5\u3002",
  selectFlow: "\u8981\u53D1\u5E03\u7684\u5DE5\u4F5C\u6D41",
  noLocalFlows: "\u5F53\u524D Session \u6CA1\u6709\u5DF2\u4FDD\u5B58\u7684\u5DE5\u4F5C\u6D41\u53EF\u4F9B\u53D1\u5E03\u3002\u8BF7\u5148\u5728 Studio \u4E2D\u521B\u5EFA\u5E76\u4FDD\u5B58\u4E00\u4E2A\u5DE5\u4F5C\u6D41\u3002",
  preparing: "\u6B63\u5728\u51C6\u5907\u53EF\u79FB\u690D\u7684\u5DE5\u4F5C\u6D41\u5305\u9884\u89C8\u2026",
  prepareFailed: "\u65E0\u6CD5\u51C6\u5907\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u7684\u4E0A\u4F20",
  prepSummary: (nodes, edges, docs) => `${nodes} \u4E2A\u8282\u70B9 \xB7 ${edges} \u6761\u8FDE\u7EBF \xB7 ${docs} \u4EFD\u6B65\u9AA4\u6587\u6863`,
  loginHint: "\u6700\u540E\u4E0A\u4F20\u6B65\u9AA4\u9700\u8981 GitHub \u767B\u5F55\u3002\u53EF\u4F7F\u7528\u5DF2\u6709\u7684 `gh auth login` \u4F1A\u8BDD\uFF0C\u6216\u5728 Host \u914D\u7F6E DEEPSEEK_FLOW_GITHUB_TOKEN\u3002\u63D2\u4EF6\u4E0D\u4F1A\u4FDD\u5B58\u6216\u663E\u793A\u4F60\u7684\u4EE4\u724C\u3002",
  workflowId: "\u5DE5\u4F5C\u6D41 id",
  workflowIdHint: "\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u548C\u8FDE\u5B57\u7B26\uFF0C2\u201348 \u4E2A\u5B57\u7B26\uFF1B\u5728\u516C\u5F00\u5E02\u573A\u4E2D\u5FC5\u987B\u552F\u4E00\u3002",
  version: "\u7248\u672C",
  versionHint: "\u4E25\u683C\u8BED\u4E49\u5316\u7248\u672C\uFF0C\u4F8B\u5982 1.0.0\u3002",
  name: "\u663E\u793A\u540D\u79F0",
  description: "\u7B80\u77ED\u8BF4\u660E",
  descriptionHint: "10\u2013280 \u4E2A\u5B57\u7B26\uFF0C\u663E\u793A\u5728\u76EE\u5F55\u5361\u7247\u4E0A\u3002",
  tags: "\u6807\u7B7E",
  tagsHint: "\u7528\u82F1\u6587\u9017\u53F7\u5206\u9694\u7684\u5C0F\u5199\u6807\u7B7E\uFF0C\u6700\u591A 8 \u4E2A\u3002",
  tagsTooMany: "\u6807\u7B7E\u6700\u591A\u586B\u5199 8 \u4E2A\u3002",
  license: "\u8BB8\u53EF\u8BC1",
  licenseHint: "\u4F60\u5FC5\u987B\u6709\u6743\u4EE5\u6240\u9009\u8BB8\u53EF\u8BC1\u516C\u5F00\u53D1\u5E03\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u3002",
  authorName: "\u4F5C\u8005\u663E\u793A\u540D\uFF08\u53EF\u9009\uFF09",
  authorNameHint: "\u7559\u7A7A\u65F6\u4F7F\u7528\u5DF2\u9A8C\u8BC1\u7684 GitHub \u7528\u6237\u540D\u3002",
  readme: "\u516C\u5F00 README",
  readmeHint: "\u81F3\u5C11 20 \u4E2A\u5B57\u7B26\u3002\u8BF4\u660E\u5DE5\u4F5C\u6D41\u505A\u4EC0\u4E48\u3001\u8F93\u5165\u8F93\u51FA\u548C\u8981\u6C42\uFF1B\u4E0D\u8981\u5305\u542B\u5BC6\u94A5\u6216\u9690\u79C1\u6570\u636E\u3002",
  consent: "\u6211\u786E\u8BA4\u672C\u4EBA\u62E5\u6709\u8BE5\u5DE5\u4F5C\u6D41\u7684\u53D1\u5E03\u6743\uFF0C\u6216\u4EE5\u6240\u9009\u8BB8\u53EF\u8BC1\u83B7\u5F97\u53D1\u5E03\u8BB8\u53EF\uFF1B\u5B83\u4E0D\u5305\u542B\u5BC6\u94A5\u6216\u9690\u79C1\u6570\u636E\uFF1B\u6211\u540C\u610F\u901A\u8FC7 GitHub Pull Request \u516C\u5F00\u5206\u53D1\uFF0C\u5E76\u7406\u89E3\u53EA\u6709\u7ECF\u8FC7\u7EF4\u62A4\u8005\u5BA1\u6838\u5E76\u5408\u5E76\u540E\u5B83\u624D\u4F1A\u516C\u5F00\u3002",
  consentRequired: "\u8BF7\u5148\u52FE\u9009\u660E\u786E\u7684\u516C\u5F00\u53D1\u5E03\u786E\u8BA4\uFF0C\u518D\u63D0\u4EA4\u3002",
  uploadButton: "\u521B\u5EFA\u5BA1\u6838 Pull Request",
  uploading: "\u6B63\u5728\u63D0\u4EA4\u5BA1\u6838\u2026",
  uploadUnconfirmed: "GitHub \u6CA1\u6709\u8FD4\u56DE\u5DF2\u521B\u5EFA\u7684 Pull Request\u3002\u91CD\u8BD5\u524D\u8BF7\u5148\u68C0\u67E5\u4F60\u7684 GitHub \u901A\u77E5\u3002",
  uploadSuccessTitle: "\u5DF2\u521B\u5EFA\u5F85\u5BA1\u6838 Pull Request",
  uploadSuccessBody: (name, id, version) => `\u201C${name}\u201D\uFF08${id} v${version}\uFF09\u6B63\u5728\u7B49\u5F85\u7EF4\u62A4\u8005\u5BA1\u6838\u3002Pull Request \u5408\u5E76\u524D\uFF0C\u5B83\u4E0D\u4F1A\u51FA\u73B0\u5728\u516C\u5F00\u76EE\u5F55\u4E2D\u3002`,
  uploadReviewNote: "\u5408\u5E76\u540E\u516C\u5F00\u76EE\u5F55\u4F1A\u81EA\u52A8\u5237\u65B0\u3002\u4F60\u53EF\u4EE5\u5728\u8FD9\u91CC\u6216 GitHub \u4E0A\u8DDF\u8E2A\u8BE5 Pull Request\u3002",
  uploadLedgerWarning: "Pull Request \u5DF2\u521B\u5EFA\uFF0C\u4F46\u5BA1\u6838\u72B6\u6001\u672A\u80FD\u4FDD\u5B58\u5230\u672C\u673A\u3002\u8BF7\u4FDD\u7559 Pull Request \u94FE\u63A5\u5E76\u5728 GitHub \u4E0A\u8DDF\u8E2A\uFF0C\u4E0D\u8981\u91CD\u590D\u63D0\u4EA4\u3002",
  openPullRequest: "\u5728 GitHub \u6253\u5F00 Pull Request",
  viewSubmission: "\u67E5\u770B\u63D0\u4EA4\u72B6\u6001",
  uploadAnother: "\u51C6\u5907\u4E0A\u4F20\u53E6\u4E00\u4E2A\u5DE5\u4F5C\u6D41",
  uploadErrorTitle: "\u4E0A\u4F20\u672A\u63D0\u4EA4",
  submissionsTitle: "\u4F60\u7684\u5E02\u573A\u63D0\u4EA4",
  submissionsIntro: "\u8DDF\u8E2A\u4ECE\u672C Host \u521B\u5EFA\u7684 Pull Request\u3002\u8054\u7F51\u65F6\u4F1A\u4ECE GitHub \u5237\u65B0\u72B6\u6001\u3002",
  refreshStatus: "\u5237\u65B0\u72B6\u6001",
  noSubmissions: "\u672C Host \u8FD8\u6CA1\u6709\u63D0\u4EA4\u8BB0\u5F55\u3002",
  noSubmissionsHint: "\u5230\u201C\u53D1\u5E03\u201D\u9875\u7B7E\u51C6\u5907\u4E00\u4E2A\u660E\u786E\u7684 Pull Request\u3002",
  prLabel: "Pull Request",
  submittedLabel: "\u63D0\u4EA4\u65F6\u95F4",
  updatedLabel: "\u66F4\u65B0\u65F6\u95F4",
  statusPending: "\u5BA1\u6838\u4E2D",
  statusDraft: "\u8349\u7A3F",
  statusMerged: "\u5DF2\u5408\u5E76",
  statusClosed: "\u5DF2\u5173\u95ED",
  mergedHint: "\u5DF2\u5408\u5E76\uFF1A\u5237\u65B0\u516C\u5F00\u76EE\u5F55\u540E\u5373\u53EF\u5728\u201C\u53D1\u73B0\u201D\u4E2D\u770B\u5230\u3002",
  closedHint: "\u672A\u5408\u5E76\u5373\u5173\u95ED\u3002\u8BF7\u5230 Pull Request \u67E5\u770B\u5BA1\u6838\u610F\u89C1\u3002",
  mergedRefresh: "\u5237\u65B0\u76EE\u5F55",
  submissionWarnings: "\u90E8\u5206\u72B6\u6001\u672A\u80FD\u5237\u65B0",
  statusErrorTitle: "\u65E0\u6CD5\u52A0\u8F7D\u63D0\u4EA4\u72B6\u6001",
  statusReviewNote: "\u53EA\u6709\u7EF4\u62A4\u8005\u5408\u5E76\u624D\u4F1A\u53D1\u5E03\u5DE5\u4F5C\u6D41\u3002\u5F85\u5BA1\u6838\u6216\u5DF2\u5173\u95ED\u7684 Pull Request \u7EDD\u4E0D\u4F1A\u51FA\u73B0\u5728\u53EF\u5B89\u88C5\u76EE\u5F55\u4E2D\u3002",
  footerNote: "\u516C\u5F00\u5DE5\u4F5C\u6D41\u5305\u5728\u5B89\u88C5\u524D\u4F1A\u6821\u9A8C\u534F\u8BAE\u548C SHA-256\u3002\u5B89\u88C5\u524D\u8BF7\u9605\u8BFB README \u548C\u8BB8\u53EF\u8BC1\u3002",
  pluginVersion: (version) => `DeepSeek Flow ${version}`,
  categoryNames: {
    general: "\u901A\u7528",
    research: "\u7814\u7A76",
    engineering: "\u5DE5\u7A0B",
    writing: "\u5199\u4F5C",
    data: "\u6570\u636E",
    automation: "\u81EA\u52A8\u5316",
    education: "\u6559\u80B2",
    productivity: "\u6548\u7387"
  },
  unknownError: "\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
  errGithubAuth: "\u9700\u8981 GitHub \u767B\u5F55\u3002\u8BF7\u5728 Host \u8FD0\u884C `gh auth login` \u6216\u914D\u7F6E DEEPSEEK_FLOW_GITHUB_TOKEN \u540E\u91CD\u8BD5\u3002\u5982\u679C\u4E4B\u524D\u7684\u5C1D\u8BD5\u53EF\u80FD\u5DF2\u521B\u5EFA fork\u3001\u5206\u652F\u6216 Pull Request\uFF0C\u8BF7\u5148\u5230 GitHub \u67E5\u770B\u3002",
  errRateLimit: "\u8FBE\u5230 GitHub \u9891\u7387\u9650\u5236\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\u5982\u679C\u4E4B\u524D\u7684\u5C1D\u8BD5\u5DF2\u521B\u5EFA fork\u3001\u5206\u652F\u6216 Pull Request\uFF0C\u91CD\u8BD5\u524D\u8BF7\u5148\u5230 GitHub \u67E5\u770B\u3002",
  errUnavailable: "\u65E0\u6CD5\u8FDE\u63A5\u516C\u5F00\u5DE5\u4F5C\u6D41\u5E02\u573A\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
  errDownloadFailed: "\u65E0\u6CD5\u4ECE\u516C\u5F00\u5E02\u573A\u4E0B\u8F7D\u6216\u6821\u9A8C\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u5305\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002",
  errForbidden: "GitHub \u62D2\u7EDD\u4E86\u5F53\u524D\u8D26\u53F7\u7684\u6B64\u64CD\u4F5C\uFF0C\u8BF7\u68C0\u67E5\u4ED3\u5E93\u6743\u9650\u540E\u91CD\u8BD5\u3002",
  errChanged: "\u9884\u89C8\u540E\u5DF2\u5B89\u88C5\u7684\u5DE5\u4F5C\u6D41\u6216\u516C\u5F00\u76EE\u5F55\u53D1\u751F\u4E86\u53D8\u5316\u3002\u6B63\u5728\u5237\u65B0\uFF0C\u8BF7\u67E5\u770B\u6700\u65B0\u4FE1\u606F\u540E\u518D\u91CD\u8BD5\u3002",
  errIndexChanged: "\u5904\u7406\u671F\u95F4\u516C\u5F00\u76EE\u5F55\u53D1\u751F\u4E86\u53D8\u5316\u3002\u6B63\u5728\u5237\u65B0\u76EE\u5F55\uFF0C\u8BF7\u67E5\u770B\u6700\u65B0\u4FE1\u606F\u540E\u518D\u91CD\u8BD5\u3002\u5982\u679C\u5DF2\u521B\u5EFA\u63D0\u4EA4\u5206\u652F\uFF0C\u8BF7\u5148\u5230 GitHub fork \u67E5\u770B\uFF0C\u907F\u514D\u91CD\u590D\u63D0\u4EA4\u3002",
  errGithubConflict: "\u63D0\u4EA4\u65F6 GitHub \u62A5\u544A\u4ED3\u5E93\u53D1\u751F\u51B2\u7A81\u3002\u6B63\u5728\u5237\u65B0\u76EE\u5F55\uFF1B\u5982\u679C\u5DF2\u521B\u5EFA\u5206\u652F\u6216 Pull Request\uFF0C\u8BF7\u5148\u5230 GitHub fork \u67E5\u770B\u540E\u518D\u91CD\u8BD5\u3002",
  errUploadInvalid: (detail) => detail ? `\u8BF7\u68C0\u67E5\u4E0A\u4F20\u4FE1\u606F\u540E\u91CD\u8BD5\u3002
${detail}` : "\u8BF7\u68C0\u67E5\u4E0A\u4F20\u4FE1\u606F\u540E\u91CD\u8BD5\u3002",
  errUploadLocalOnly: "\u53EA\u6709\u5F53\u524D Session \u4E2D\u5DF2\u4FDD\u5B58\u7684\u5DE5\u4F5C\u6D41\u624D\u80FD\u53D1\u5E03\u3002\u8BF7\u5148\u4FDD\u5B58\u6216\u590D\u5236\u5230\u5F53\u524D Session\u3002",
  errUploadIncomplete: "\u5DF2\u4FDD\u5B58\u7684\u5DE5\u4F5C\u6D41\u7F3A\u5C11 WORKFLOW.md \u5165\u53E3\u6587\u6863\uFF0C\u8BF7\u5148\u5728 Studio \u4E2D\u4FDD\u5B58\u540E\u518D\u4E0A\u4F20\u3002",
  errUploadUnavailable: "\u5F53\u524D Host \u672A\u914D\u7F6E\u672C\u5730\u5DE5\u4F5C\u6D41\u52A0\u8F7D\u5668\uFF0C\u6682\u65F6\u65E0\u6CD5\u4E0A\u4F20\u3002",
  errIdTaken: "\u8FD9\u4E2A\u5DE5\u4F5C\u6D41 id \u5DF2\u88AB\u516C\u5F00\u5E02\u573A\u4E2D\u7684\u53E6\u4E00\u4E2A GitHub \u8D26\u53F7\u5360\u7528\uFF0C\u8BF7\u6362\u4E00\u4E2A id\u3002",
  errVersionExists: "\u8FD9\u4E2A\u7248\u672C\u5DF2\u7ECF\u53D1\u5E03\uFF0C\u8BF7\u63D0\u9AD8\u7248\u672C\u53F7\u3002",
  errVersionOrder: "\u65B0\u7248\u672C\u5FC5\u987B\u9AD8\u4E8E\u5DF2\u53D1\u5E03\u7684\u6700\u65B0\u7248\u672C\u3002",
  errForkPending: "\u4F60\u7684 GitHub fork \u4ECD\u5728\u521B\u5EFA\u6216\u540C\u6B65\u4E2D\u3002\u8BF7\u7A0D\u7B49\u7247\u523B\uFF0C\u67E5\u770B GitHub \u540E\u518D\u91CD\u8BD5\u3002",
  errForkSync: "\u65E0\u6CD5\u5C06\u4F60\u7684 GitHub fork \u4E0E\u516C\u5F00\u4ED3\u5E93\u540C\u6B65\u3002\u8BF7\u5230 GitHub \u6253\u5F00 fork\uFF0C\u4E0E\u4E0A\u6E38\u540C\u6B65\u540E\u91CD\u8BD5\u3002",
  errForkFailed: "GitHub \u6CA1\u6709\u63A5\u53D7\u521B\u5EFA fork \u7684\u8BF7\u6C42\u3002\u8BF7\u68C0\u67E5 GitHub \u8D26\u53F7\u6743\u9650\u540E\u91CD\u8BD5\u3002",
  errBranchCreateFailed: "\u65E0\u6CD5\u5728\u4F60\u7684 GitHub fork \u4E0A\u521B\u5EFA\u63D0\u4EA4\u5206\u652F\u3002\u8BF7\u68C0\u67E5 GitHub \u6743\u9650\u540E\u91CD\u8BD5\u3002",
  errUploadWriteFailed: "GitHub \u6CA1\u6709\u63A5\u53D7 fork \u4E0A\u7684\u5DE5\u4F5C\u6D41\u6587\u4EF6\u3002\u53EF\u80FD\u6709\u5176\u4ED6\u63D0\u4EA4\u4F7F\u7528\u4E86\u540C\u4E00\u8DEF\u5F84\uFF1B\u8BF7\u68C0\u67E5 fork \u540E\u91CD\u8BD5\u3002",
  errIndexInvalid: "\u9884\u68C0\u65F6\u65E0\u6CD5\u8BFB\u53D6\u516C\u5F00\u7D22\u5F15\uFF0C\u5C1A\u672A\u521B\u5EFA Pull Request\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
  errUploadFailed: "\u4E0A\u4F20\u6CA1\u6709\u5B8C\u6210\u3002\u91CD\u8BD5\u524D\u8BF7\u5148\u5230 GitHub fork \u68C0\u67E5\u662F\u5426\u5DF2\u6709\u90E8\u5206\u63D0\u4EA4\u3002",
  errIncompatible: "\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u4E0E\u5F53\u524D\u8FD0\u884C\u7684 DeepSeek Flow \u7248\u672C\u4E0D\u517C\u5BB9\u3002",
  errFlowExists: "\u5F53\u524D Session \u5DF2\u5B89\u88C5\u8FD9\u4E2A\u5DE5\u4F5C\u6D41\u3002\u8BF7\u67E5\u770B\u6700\u65B0\u9884\u89C8\uFF0C\u5E76\u660E\u786E\u786E\u8BA4\u66F4\u65B0\u540E\u518D\u91CD\u8BD5\u3002",
  errFlowIdConflict: "\u5F53\u524D Session \u5DF2\u6709\u4E00\u4E2A\u5360\u7528\u5E02\u573A\u4FDD\u7559 id \u7684\u672C\u5730\u5DE5\u4F5C\u6D41\u3002\u8BF7\u91CD\u547D\u540D\u6216\u79FB\u9664\u5B83\uFF0C\u6216\u5230\u53E6\u4E00\u4E2A Session \u5B89\u88C5\u3002",
  errInstallFailed: "Host \u6CA1\u6709\u786E\u8BA4\u5B89\u88C5\u7ED3\u679C\u3002\u8BF7\u5237\u65B0\u9884\u89C8\u540E\u91CD\u8BD5\u3002",
  errInvalidRequest: "\u8BF7\u6C42\u4FE1\u606F\u4E0D\u5B8C\u6574\u3002\u8BF7\u5237\u65B0\u9884\u89C8\u540E\u91CD\u8BD5\u3002",
  errNotFound: "\u8BF7\u6C42\u7684\u5DE5\u4F5C\u6D41\u6216\u7248\u672C\u5DF2\u4E0D\u5728\u516C\u5F00\u76EE\u5F55\u4E2D\u3002\u8BF7\u5237\u65B0\u76EE\u5F55\u540E\u91CD\u8BD5\u3002",
  errGithubAction: "GitHub \u672A\u80FD\u5B8C\u6210\u6B64\u64CD\u4F5C\u3002\u8BF7\u68C0\u67E5\u4F60\u7684 GitHub \u8D26\u53F7\u548C\u4ED3\u5E93\u6743\u9650\u540E\u91CD\u8BD5\u3002\u5982\u679C\u521A\u624D\u6B63\u5728\u4E0A\u4F20\uFF0C\u8BF7\u5148\u5230 GitHub fork \u68C0\u67E5\u662F\u5426\u5DF2\u521B\u5EFA\u5206\u652F\u6216 Pull Request\u3002"
};

// src/client/hub-search.js
var HUB_SORT_OPTIONS = Object.freeze(["hot", "newest", "relevance", "name"]);
var FIELD_WEIGHTS = Object.freeze({
  name: 10,
  id: 7,
  tags: 6,
  category: 5,
  description: 2.5,
  author: 2,
  language: 1.5
});
var EXACT_WORD_QUALITY = 1.05;
var PREFIX_QUALITY = 1;
var SUBSTRING_QUALITY = 0.85;
var TYPO_QUALITY_NEAR = 0.72;
var TYPO_QUALITY_FAR = 0.5;
var SUBSEQUENCE_QUALITY = 0.35;
var PHRASE_BONUS_NAME = 12;
var PHRASE_BONUS_TAGS = 8;
var EXACT_NAME_BONUS = 20;
function normalizeCount(value) {
  let number = value;
  if (typeof number === "string" && /^\d+$/.test(number.trim())) number = Number(number.trim());
  if (typeof number !== "number" || !Number.isFinite(number) || number < 0) return null;
  return Math.floor(number);
}
function normalizeHubSearchText(value) {
  return String(value ?? "").normalize("NFKD").replace(new RegExp("\\p{M}+", "gu"), "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function tokenizeHubQuery(query) {
  const normalized = normalizeHubSearchText(query);
  if (!normalized) return [];
  const seen = /* @__PURE__ */ new Set();
  const tokens = [];
  for (const token of normalized.split(" ")) {
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}
function entryLatestPublishedAt(entry) {
  if (!entry || typeof entry !== "object") return 0;
  let latest = 0;
  const consider = (value) => {
    const time = typeof value === "number" ? value : Date.parse(value ?? "");
    if (Number.isFinite(time) && time > latest) latest = time;
  };
  consider(entry.publishedAt);
  if (Array.isArray(entry.versions)) {
    for (const version of entry.versions) consider(version?.publishedAt);
  }
  return latest;
}
function entryDownloadCount(entry) {
  const value = entry && typeof entry === "object" ? entry.downloads : null;
  return normalizeCount(value);
}
function formatHubDownloads(count) {
  const n = normalizeCount(count);
  if (n == null) return "";
  if (n < 1e3) return String(n);
  const thousands = Math.round(n / 100) / 10;
  if (thousands < 1e3) return `${thousands % 1 === 0 ? thousands : thousands.toFixed(1)}k`;
  const millions = Math.round(n / 1e5) / 10;
  if (millions < 1e3) return `${millions % 1 === 0 ? millions : millions.toFixed(1)}M`;
  return `${Math.round(n / 1e9)}B`;
}
function formatHubDownloadsExact(count) {
  const n = normalizeCount(count);
  return n == null ? "" : n.toLocaleString("en-US");
}
function maxTypoDistance(length) {
  if (length <= 2) return 0;
  if (length <= 5) return 1;
  return 2;
}
function osaDistance(left, right) {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const matrix = Array.from({ length: rows }, () => new Uint16Array(cols));
  for (let i = 0; i < rows; i += 1) matrix[i][0] = i;
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      let best = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        best = Math.min(best, matrix[i - 2][j - 2] + 1);
      }
      matrix[i][j] = best;
    }
  }
  return matrix[rows - 1][cols - 1];
}
function isSubsequence(needle, haystack) {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j += 1) {
    if (haystack[j] === needle[i]) i += 1;
  }
  return i === needle.length;
}
function makeField(kind, value) {
  const text2 = normalizeHubSearchText(value);
  if (!text2) return null;
  const words = text2.split(" ");
  const compounds = [];
  for (let i = 0; i + 1 < words.length; i += 1) compounds.push(words[i] + words[i + 1]);
  return { kind, weight: FIELD_WEIGHTS[kind] ?? 1, text: text2, words, compounds, wordSet: new Set(words), compoundSet: new Set(compounds) };
}
function entryFields(entry) {
  const fields = [];
  const add = (kind, value) => {
    const field = makeField(kind, value);
    if (field) fields.push(field);
  };
  add("name", entry.name);
  add("id", String(entry.id ?? "").replace(/[-_]+/g, " "));
  add("tags", Array.isArray(entry.tags) ? entry.tags.join(" ") : entry.tags);
  add("category", entry.category);
  add("description", entry.description);
  const authors = Array.isArray(entry.authors) && entry.authors.length ? entry.authors : entry.author ? [entry.author] : [];
  add(
    "author",
    authors.map((author) => typeof author === "string" ? author : [author?.name, author?.github].filter(Boolean).join(" ")).filter(Boolean).join(" ")
  );
  const language = typeof entry.language === "string" ? entry.language.trim().toLowerCase() : "";
  add("language", language === "en" ? "en english" : language === "zh" ? "zh \u4E2D\u6587 chinese" : entry.language);
  return fields;
}
function tokenQuality(token, field) {
  if (field.wordSet.has(token) || field.compoundSet.has(token)) return EXACT_WORD_QUALITY;
  if (token.length <= 2 && /^[a-z0-9]+$/.test(token)) {
    return field.words.some((word) => word.startsWith(token)) ? PREFIX_QUALITY : 0;
  }
  if (field.words.some((word) => word.startsWith(token)) || field.compounds.some((word) => word.startsWith(token))) {
    return PREFIX_QUALITY;
  }
  if (field.text.includes(token)) return SUBSTRING_QUALITY;
  const maxDistance = maxTypoDistance(token.length);
  let best = 0;
  if (maxDistance > 0) {
    const words = field.words.concat(field.compounds);
    for (const word of words) {
      const candidates = /* @__PURE__ */ new Set();
      if (Math.abs(word.length - token.length) <= maxDistance) candidates.add(word);
      const low = Math.max(2, token.length - maxDistance);
      const high = Math.min(word.length, token.length + maxDistance);
      for (let len = low; len <= high; len += 1) {
        if (len === word.length) continue;
        candidates.add(word.slice(0, len));
      }
      for (const candidate of candidates) {
        const distance = osaDistance(token, candidate);
        if (distance > maxDistance) continue;
        let quality = distance === 1 ? TYPO_QUALITY_NEAR : TYPO_QUALITY_FAR;
        if (candidate.length < token.length) quality *= 0.9;
        if (quality > best) best = quality;
      }
    }
    if (best === 0 && token.length >= 4) {
      const interiorMaxDistance = token.length >= 8 ? maxDistance : Math.min(maxDistance, 1);
      for (const word of words) {
        if (word.length <= token.length) continue;
        const low = Math.max(2, token.length - interiorMaxDistance);
        const high = Math.min(word.length, token.length + interiorMaxDistance);
        for (let len = low; len <= high; len += 1) {
          for (let start = 1; start + len <= word.length; start += 1) {
            const candidate = word.slice(start, start + len);
            const distance = osaDistance(token, candidate);
            if (distance > interiorMaxDistance) continue;
            let quality = (distance === 1 ? TYPO_QUALITY_NEAR : TYPO_QUALITY_FAR) * 0.9;
            if (candidate.length < token.length) quality *= 0.9;
            if (quality > best) best = quality;
          }
        }
      }
    }
  }
  if (best > 0) return best;
  if (token.length >= 4 && maxDistance > 0) {
    for (const word of field.words) {
      if (word.length > token.length && isSubsequence(token, word)) return SUBSEQUENCE_QUALITY;
    }
  }
  return 0;
}
function prepareEntry(entry) {
  const fields = entryFields(entry);
  const nameField = fields.find((field) => field.kind === "name") ?? null;
  return { entry, fields, nameField };
}
function scorePrepared(prepared, tokens, normalizedQuery) {
  let total = 0;
  for (const token of tokens) {
    let tokenBest = 0;
    for (const field of prepared.fields) {
      const quality = tokenQuality(token, field);
      if (quality <= 0) continue;
      const score = quality * field.weight;
      if (score > tokenBest) tokenBest = score;
    }
    if (tokenBest <= 0) return 0;
    total += tokenBest;
  }
  if (normalizedQuery) {
    if (prepared.nameField) {
      if (prepared.nameField.text === normalizedQuery) total += EXACT_NAME_BONUS;
      if (tokens.length > 1 && prepared.nameField.text.includes(normalizedQuery)) total += PHRASE_BONUS_NAME;
    }
    const tagText = prepared.fields.filter((field) => field.kind === "tags").map((field) => field.text).join(" ");
    if (tokens.length > 1 && tagText.includes(normalizedQuery)) total += PHRASE_BONUS_TAGS;
  }
  return total;
}
function compareLatestDesc(left, right) {
  return entryLatestPublishedAt(right) - entryLatestPublishedAt(left);
}
function compareDownloadsDesc(left, right) {
  const a = entryDownloadCount(left);
  const b = entryDownloadCount(right);
  if (a === b) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return b - a;
}
function compareName(left, right) {
  const a = String(left?.name ?? left?.id ?? "");
  const b = String(right?.name ?? right?.id ?? "");
  const byName = a.localeCompare(b, "en", { sensitivity: "base" });
  if (byName !== 0) return byName;
  return String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}
function compareHot(left, right) {
  return compareDownloadsDesc(left, right) || compareLatestDesc(left, right) || compareName(left, right);
}
function rankHubWorkflows(entries, options = {}) {
  const list = Array.isArray(entries) ? entries.filter((entry) => entry && typeof entry === "object") : [];
  const query = typeof options.query === "string" ? options.query : "";
  const normalizedQuery = normalizeHubSearchText(query);
  const tokens = normalizedQuery ? tokenizeHubQuery(query) : [];
  const requested = HUB_SORT_OPTIONS.includes(options.sort) ? options.sort : "hot";
  const sort = requested === "relevance" && tokens.length === 0 ? "hot" : requested;
  const rows = [];
  for (const entry of list) {
    let score = 0;
    if (tokens.length > 0) {
      score = scorePrepared(prepareEntry(entry), tokens, normalizedQuery);
      if (score <= 0) continue;
    }
    rows.push({ entry, score });
  }
  rows.sort((left, right) => {
    if (sort === "relevance") {
      if (right.score !== left.score) return right.score - left.score;
      return compareHot(left.entry, right.entry);
    }
    if (sort === "newest") return compareLatestDesc(left.entry, right.entry) || compareName(left.entry, right.entry);
    if (sort === "name") return compareName(left.entry, right.entry);
    return compareHot(left.entry, right.entry);
  });
  return rows.map((row) => row.entry);
}
function hasHubQuery(query) {
  return tokenizeHubQuery(query).length > 0;
}
function suggestedHubSort(query, sort, pinned = false) {
  if (pinned) return sort;
  if (hasHubQuery(query)) return sort === "hot" || sort === "relevance" ? "relevance" : sort;
  return sort === "relevance" ? "hot" : sort;
}

// src/client/hub-panel.js
function e(...args) {
  return import_react2.default.createElement(...args);
}
var HUB_REPOSITORY_URL = "https://github.com/kanghelyu/deepseek-flow-hub";
var HUB_LICENSE_OPTIONS = ["MITNC-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"];
var SORT_COPY_KEYS = Object.freeze({
  hot: "sortHot",
  newest: "sortNewest",
  relevance: "sortRelevance",
  name: "sortName"
});
function HubViewSwitch({ language, active, busy, compact: compact2, onChange }) {
  const copy = hubCopy(language);
  const locked = active && busy;
  return e(
    "div",
    { className: "df-viewswitch", role: "group", "aria-label": copy.viewSwitchLabel },
    e("button", {
      type: "button",
      className: "df-viewswitch__btn",
      "data-df-action": "view-studio",
      "aria-pressed": !active,
      title: locked ? copy.hubBusyHint : copy.viewStudioTitle,
      disabled: locked,
      onClick: () => onChange?.(false)
    }, copy.viewStudio),
    e("button", {
      type: "button",
      className: "df-viewswitch__btn",
      "data-df-action": "view-hub",
      "aria-pressed": Boolean(active),
      title: copy.entryTitle,
      onClick: () => onChange?.(true)
    }, compact2 ? copy.entryShort : copy.entry)
  );
}
function formatDate(value, language) {
  if (!value) return "\u2014";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return "\u2014";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function downloadIcon() {
  return e("svg", {
    className: "df-hub-download-icon",
    viewBox: "0 0 12 12",
    width: "11",
    height: "11",
    "aria-hidden": "true",
    focusable: "false"
  }, e("path", {
    d: "M6 1.5v6.1M3.6 5.2 6 7.6l2.4-2.4M2.2 9.8h7.6",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.35",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }));
}
function downloadBadge(entry, copy) {
  const downloads = entryDownloadCount(entry);
  if (downloads === null) return null;
  const exact = formatHubDownloadsExact(downloads);
  const label = copy.downloadsCount(exact);
  return e("span", {
    className: "df-hub-downloads",
    role: "img",
    title: label,
    "aria-label": label
  }, downloadIcon(), e("span", { "aria-hidden": "true" }, formatHubDownloads(downloads)));
}
function downloadMeta(entry, copy) {
  const downloads = entryDownloadCount(entry);
  if (downloads === null) return null;
  const exact = formatHubDownloadsExact(downloads);
  return e(
    "div",
    { className: "df-hub-meta-downloads" },
    e("span", null, copy.downloads),
    e("strong", { title: copy.downloadsCount(exact) }, exact)
  );
}
function parseTags(value) {
  return Array.from(new Set(String(value ?? "").split(/[,，]/).map((tag) => tag.trim().toLowerCase()).filter(Boolean)));
}
function defaultUploadForm(prep) {
  return {
    workflowId: String(prep.workflowIdSuggestion ?? "").slice(0, 48),
    version: "1.0.0",
    name: String(prep.nameSuggestion ?? "").slice(0, 80),
    description: String(prep.descriptionSuggestion ?? "").slice(0, 280),
    category: "general",
    tags: "",
    license: HUB_LICENSE_OPTIONS[0],
    authorName: "",
    readme: "",
    consent: false
  };
}
function HubPanel({ call, language, sessionId, initialFlowId, flows, onInstalled, beforeInstall, onBusyChange, hidden = false }) {
  const copy = (0, import_react2.useMemo)(() => hubCopy(language), [language]);
  const copyRef = (0, import_react2.useRef)(copy);
  copyRef.current = copy;
  const viewRef = (0, import_react2.useRef)(null);
  const aliveRef = (0, import_react2.useRef)(true);
  const catalogRef = (0, import_react2.useRef)(null);
  const submissionsRef = (0, import_react2.useRef)(null);
  const catalogSeq = (0, import_react2.useRef)(0);
  const previewSeq = (0, import_react2.useRef)(0);
  const prepSeq = (0, import_react2.useRef)(0);
  const submissionsSeq = (0, import_react2.useRef)(0);
  const installingRef = (0, import_react2.useRef)(false);
  const uploadingRef = (0, import_react2.useRef)(false);
  const busyRef = (0, import_react2.useRef)(false);
  const [tab, setTab] = (0, import_react2.useState)("browse");
  const [catalog, setCatalog] = (0, import_react2.useState)(null);
  const [catalogState, setCatalogState] = (0, import_react2.useState)("loading");
  const [catalogBusy, setCatalogBusy] = (0, import_react2.useState)(false);
  const [catalogError, setCatalogError] = (0, import_react2.useState)("");
  const [query, setQuery] = (0, import_react2.useState)("");
  const [category, setCategory] = (0, import_react2.useState)("all");
  const [sort, setSort] = (0, import_react2.useState)("hot");
  const [sortPinned, setSortPinned] = (0, import_react2.useState)(false);
  const [selection, setSelection] = (0, import_react2.useState)(null);
  const [preview, setPreview] = (0, import_react2.useState)(null);
  const [previewState, setPreviewState] = (0, import_react2.useState)("idle");
  const [previewError, setPreviewError] = (0, import_react2.useState)("");
  const [previewNonce, setPreviewNonce] = (0, import_react2.useState)(0);
  const [installing, setInstalling] = (0, import_react2.useState)(false);
  const [installNotice, setInstallNotice] = (0, import_react2.useState)(null);
  const [overwriteConfirm, setOverwriteConfirm] = (0, import_react2.useState)(null);
  const [uploadFlowId, setUploadFlowId] = (0, import_react2.useState)(initialFlowId || null);
  const [prep, setPrep] = (0, import_react2.useState)(null);
  const [prepState, setPrepState] = (0, import_react2.useState)("idle");
  const [prepError, setPrepError] = (0, import_react2.useState)("");
  const [prepareNonce, setPrepareNonce] = (0, import_react2.useState)(0);
  const [uploadForm, setUploadForm] = (0, import_react2.useState)(defaultUploadForm({}));
  const [uploading, setUploading] = (0, import_react2.useState)(false);
  const [uploadError, setUploadError] = (0, import_react2.useState)("");
  const [uploadResult, setUploadResult] = (0, import_react2.useState)(null);
  const [submissions, setSubmissions] = (0, import_react2.useState)(null);
  const [submissionsState, setSubmissionsState] = (0, import_react2.useState)("idle");
  const [submissionsBusy, setSubmissionsBusy] = (0, import_react2.useState)(false);
  const [submissionsError, setSubmissionsError] = (0, import_react2.useState)("");
  const localFlows = Array.isArray(flows) ? flows : [];
  busyRef.current = installing || uploading;
  const loadCatalog = (0, import_react2.useCallback)(async (force) => {
    const seq = ++catalogSeq.current;
    setCatalogBusy(true);
    setCatalogError("");
    try {
      const result = await call("hubCatalog", { sessionId, force: Boolean(force) });
      if (!aliveRef.current || seq !== catalogSeq.current) return;
      if (!result?.catalog || !Array.isArray(result.catalog.workflows)) throw new Error(copyRef.current.catalogFailedTitle);
      catalogRef.current = result;
      setCatalog(result);
      setCatalogState("ready");
      setPreviewNonce((value) => value + 1);
    } catch (error) {
      if (!aliveRef.current || seq !== catalogSeq.current) return;
      const message = hubErrorText(error, copyRef.current);
      setCatalogError(message);
      setCatalogState(catalogRef.current ? "ready" : "error");
    } finally {
      if (aliveRef.current && seq === catalogSeq.current) setCatalogBusy(false);
    }
  }, [call, sessionId]);
  const loadSubmissions = (0, import_react2.useCallback)(async (refresh) => {
    const seq = ++submissionsSeq.current;
    setSubmissionsBusy(true);
    setSubmissionsError("");
    if (!submissionsRef.current) setSubmissionsState("loading");
    try {
      const result = await call("hubSubmissions", { sessionId, refresh: Boolean(refresh) });
      if (!aliveRef.current || seq !== submissionsSeq.current) return;
      if (!result || !Array.isArray(result.submissions)) throw new Error(copyRef.current.statusErrorTitle);
      submissionsRef.current = result;
      setSubmissions(result);
      setSubmissionsState("ready");
    } catch (error) {
      if (!aliveRef.current || seq !== submissionsSeq.current) return;
      const message = hubErrorText(error, copyRef.current);
      setSubmissionsError(message);
      setSubmissionsState(submissionsRef.current ? "ready" : "error");
    } finally {
      if (aliveRef.current && seq === submissionsSeq.current) setSubmissionsBusy(false);
    }
  }, [call, sessionId]);
  (0, import_react2.useEffect)(() => {
    aliveRef.current = true;
    viewRef.current?.focus?.({ preventScroll: true });
    return () => {
      aliveRef.current = false;
      onBusyChange?.(false);
    };
  }, []);
  (0, import_react2.useEffect)(() => {
    onBusyChange?.(installing || uploading);
  }, [installing, uploading, onBusyChange]);
  (0, import_react2.useEffect)(() => {
    void loadCatalog(false);
  }, [loadCatalog]);
  (0, import_react2.useEffect)(() => {
    if (!catalog) return;
    const list = catalog.catalog?.workflows ?? [];
    setSelection((previous) => {
      const entry = list.find((item) => item.id === previous?.id) ?? list[0];
      if (!entry) return null;
      const release = entry.versions.find((item) => item.version === previous?.version) ?? entry.versions.find((item) => item.version === entry.latest) ?? entry.versions[0];
      if (!release) return null;
      if (previous && previous.id === entry.id && previous.version === release.version) return previous;
      return { id: entry.id, version: release.version };
    });
  }, [catalog]);
  (0, import_react2.useEffect)(() => {
    const seq = ++previewSeq.current;
    setOverwriteConfirm(null);
    if (!selection) {
      setPreview(null);
      setPreviewState("idle");
      setPreviewError("");
      return void 0;
    }
    let active = true;
    setPreview(null);
    setPreviewState("loading");
    setPreviewError("");
    call("hubPreviewInstall", { sessionId, workflowId: selection.id, version: selection.version }).then((result) => {
      if (!active || seq !== previewSeq.current || !aliveRef.current) return;
      setPreview(result);
      setPreviewState("ready");
    }).catch((error) => {
      if (!active || seq !== previewSeq.current || !aliveRef.current) return;
      setPreviewError(hubErrorText(error, copyRef.current));
      setPreviewState("error");
    });
    return () => {
      active = false;
    };
  }, [selection?.id, selection?.version, previewNonce, sessionId, call]);
  (0, import_react2.useEffect)(() => {
    if (tab !== "publish") return;
    if (localFlows.some((flow) => flow.id === uploadFlowId)) return;
    const preferred = localFlows.find((flow) => flow.id === initialFlowId) ?? localFlows[0] ?? null;
    setUploadFlowId(preferred?.id ?? null);
  }, [tab, localFlows, initialFlowId, uploadFlowId]);
  (0, import_react2.useEffect)(() => {
    const seq = ++prepSeq.current;
    if (tab !== "publish" || !uploadFlowId) {
      setPrep(null);
      setPrepState("idle");
      setPrepError("");
      return void 0;
    }
    let active = true;
    setPrep(null);
    setPrepState("loading");
    setPrepError("");
    setUploadError("");
    call("hubPrepareUpload", { sessionId, flowId: uploadFlowId }).then((result) => {
      if (!active || seq !== prepSeq.current || !aliveRef.current) return;
      setPrep(result);
      setUploadForm(defaultUploadForm(result));
      setPrepState("ready");
    }).catch((error) => {
      if (!active || seq !== prepSeq.current || !aliveRef.current) return;
      setPrepError(hubErrorText(error, copyRef.current));
      setPrepState("error");
    });
    return () => {
      active = false;
    };
  }, [tab, uploadFlowId, prepareNonce, sessionId, call]);
  (0, import_react2.useEffect)(() => {
    if (tab === "submissions") void loadSubmissions(true);
  }, [tab, loadSubmissions]);
  const workflows = catalog?.catalog?.workflows ?? [];
  const categories = (0, import_react2.useMemo)(() => {
    const seen = /* @__PURE__ */ new Set();
    for (const item of workflows) if (item.category) seen.add(item.category);
    return Array.from(seen).sort();
  }, [workflows]);
  const effectiveSort = (0, import_react2.useMemo)(() => suggestedHubSort(query, sort, sortPinned), [query, sort, sortPinned]);
  const filtered = (0, import_react2.useMemo)(() => {
    const scoped = category === "all" ? workflows : workflows.filter((item) => item.category === category);
    return rankHubWorkflows(scoped, { query, sort: effectiveSort });
  }, [workflows, query, category, effectiveSort]);
  const installedFor = (workflowId) => (catalog?.installed ?? []).find((item) => item.workflowId === workflowId) ?? null;
  const selectedEntry = selection ? workflows.find((item) => item.id === selection.id) ?? null : null;
  function changeTab(next) {
    if (busyRef.current || next === tab) return;
    setTab(next);
  }
  function changeQuery(next) {
    setQuery(next);
    setSort((current) => suggestedHubSort(next, current, sortPinned));
  }
  function changeSort(next) {
    setSort(next);
    setSortPinned(true);
  }
  function selectEntry(entry) {
    if (busyRef.current) return;
    setInstallNotice(null);
    setSelection((previous) => {
      if (previous?.id === entry.id && previous?.version === entry.latest) return previous;
      return { id: entry.id, version: entry.latest };
    });
  }
  function selectVersion(version) {
    if (!selectedEntry || busyRef.current) return;
    setInstallNotice(null);
    setSelection({ id: selectedEntry.id, version });
  }
  async function performInstall(previewData, options = {}) {
    if (installingRef.current || uploadingRef.current) return;
    installingRef.current = true;
    setInstalling(true);
    setOverwriteConfirm(null);
    setInstallNotice(null);
    try {
      if (typeof beforeInstall === "function") {
        const allowed = await beforeInstall(previewData.targetFlowId);
        if (allowed === false) {
          setInstallNotice({ kind: "error", message: copy.dirtyTarget });
          setPreviewNonce((value) => value + 1);
          return;
        }
      }
      const result = await call("hubInstall", {
        sessionId,
        workflowId: previewData.workflowId,
        version: previewData.release.version,
        overwrite: options.overwrite === true,
        expectedRevision: options.overwrite === true ? options.expectedRevision : void 0,
        overwriteToken: options.overwrite === true ? options.overwriteToken : void 0
      });
      if (!result?.ok || !result?.flow?.id) {
        setInstallNotice({ kind: "error", message: copy.installUnconfirmed });
        return;
      }
      if (typeof onInstalled === "function") await onInstalled(result.flow, result);
      setInstallNotice({ kind: "ok", message: copy.installSuccess(result.workflow?.name ?? previewData.workflow.name) });
      await loadCatalog(false);
      setPreviewNonce((value) => value + 1);
    } catch (error) {
      setInstallNotice({ kind: "error", message: hubErrorText(error, copyRef.current) });
      if (isHubCatalogStale(error)) {
        await loadCatalog(true);
      } else {
        setPreviewNonce((value) => value + 1);
      }
    } finally {
      installingRef.current = false;
      setInstalling(false);
    }
  }
  function requestInstall() {
    if (!preview || previewState !== "ready" || installing || uploading) return;
    if (!preview.compatible || preview.conflict === "foreign") return;
    setInstallNotice(null);
    const needsOverwrite = Boolean(preview.installed) && (preview.conflict === "installed" || preview.conflict === "modified");
    if (needsOverwrite) {
      setOverwriteConfirm(preview);
      return;
    }
    void performInstall(preview, { overwrite: false });
  }
  function installButtonLabel(previewData) {
    if (previewState === "loading") return copy.installing;
    if (!previewData) return copy.install;
    if (previewData.installed) {
      if (previewData.release.version === previewData.installed.version) return copy.reinstall;
      if (previewData.isDowngrade) return copy.installOlder(previewData.release.version);
      return copy.updateTo(previewData.release.version);
    }
    return copy.install;
  }
  function updateField(field) {
    return (event) => {
      const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
      setUploadForm((previous) => ({ ...previous, [field]: value }));
      if (uploadError) setUploadError("");
    };
  }
  async function handleUpload(event) {
    event.preventDefault();
    if (uploadingRef.current || prepState !== "ready" || !prep) return;
    if (!uploadForm.consent) {
      setUploadError(copy.consentRequired);
      return;
    }
    const tags = parseTags(uploadForm.tags);
    if (tags.length > 8) {
      setUploadError(copy.tagsTooMany);
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    setUploadError("");
    try {
      const result = await call("hubUpload", {
        sessionId,
        flowId: uploadFlowId,
        consent: true,
        metadata: {
          workflowId: uploadForm.workflowId.trim(),
          version: uploadForm.version.trim(),
          name: uploadForm.name.trim(),
          description: uploadForm.description.trim(),
          category: uploadForm.category,
          tags,
          license: uploadForm.license,
          authorName: uploadForm.authorName.trim() || void 0,
          readme: uploadForm.readme
        }
      });
      if (!result?.ok || !result?.submission?.prUrl) {
        setUploadError(copy.uploadUnconfirmed);
        return;
      }
      setUploadResult(result);
      setUploadForm((previous) => ({ ...previous, consent: false }));
    } catch (error) {
      setUploadError(hubErrorText(error, copyRef.current));
      if (isHubCatalogStale(error)) await loadCatalog(true);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  }
  function prepareAnotherUpload() {
    if (uploadingRef.current) return;
    setUploadResult(null);
    setUploadError("");
    setPrepareNonce((value) => value + 1);
  }
  async function refreshCatalogFromMerged() {
    setTab("browse");
    await loadCatalog(true);
  }
  const modal = e(
    "div",
    { className: "df-hub-modal" },
    e(
      "header",
      { className: "df-hub-head" },
      e(
        "div",
        { className: "df-hub-heading" },
        e("div", { className: "df-hub-kicker" }, copy.kicker),
        e("h2", { id: "df-hub-title", className: "df-hub-title" }, copy.title),
        e("p", { className: "df-hub-sub" }, copy.subtitle)
      ),
      e(
        "div",
        { className: "df-hub-head-actions" },
        e("a", {
          className: "df-hub-repo-link",
          href: catalog?.repositoryUrl || HUB_REPOSITORY_URL,
          target: "_blank",
          rel: "noopener noreferrer"
        }, copy.openRepo)
      )
    ),
    e(
      "div",
      { className: "df-hub-tabs", role: "tablist", "aria-label": copy.title },
      [
        ["browse", copy.tabBrowse],
        ["publish", copy.tabUpload],
        ["submissions", copy.tabSubmissions]
      ].map(([id, label]) => e("button", {
        key: id,
        type: "button",
        role: "tab",
        id: `df-hub-tab-${id}`,
        "aria-selected": tab === id,
        "aria-controls": `df-hub-pane-${id}`,
        className: `df-hub-tab${tab === id ? " is-active" : ""}`,
        disabled: installing || uploading,
        onClick: () => changeTab(id)
      }, label))
    ),
    e(
      "div",
      { className: "df-hub-body" },
      tab === "browse" ? renderBrowse() : tab === "publish" ? renderPublish() : renderSubmissions()
    ),
    e(
      "footer",
      { className: "df-hub-foot" },
      e("span", null, copy.footerNote),
      e("span", { className: "df-hub-version" }, catalog?.pluginVersion ? copy.pluginVersion(catalog.pluginVersion) : "")
    ),
    overwriteConfirm ? e(
      "div",
      { className: "df-hub-confirm-layer", role: "presentation" },
      e(
        "div",
        { className: "df-hub-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-hub-confirm-title" },
        e("h3", { id: "df-hub-confirm-title", className: "df-hub-confirm-title" }, copy.overwriteTitle),
        e("p", { className: "df-hub-confirm-body" }, copy.overwriteBody(
          overwriteConfirm.workflow.name,
          overwriteConfirm.installed?.version ?? "\u2014",
          overwriteConfirm.release.version,
          overwriteConfirm.conflict === "modified"
        )),
        e(
          "div",
          { className: "df-hub-confirm-actions" },
          e("button", {
            type: "button",
            className: "df-btn is-ghost",
            disabled: installing,
            onClick: () => setOverwriteConfirm(null)
          }, copy.cancel),
          e("button", {
            type: "button",
            className: "df-btn is-primary",
            disabled: installing,
            onClick: () => void performInstall(overwriteConfirm, {
              overwrite: true,
              expectedRevision: overwriteConfirm.installed?.revision,
              overwriteToken: overwriteConfirm.overwriteToken
            })
          }, installing ? copy.installing : copy.overwriteConfirm)
        )
      )
    ) : null
  );
  return e("section", {
    ref: viewRef,
    id: "df-hub-view",
    className: "df-hub-view",
    tabIndex: -1,
    "aria-labelledby": "df-hub-title",
    hidden
  }, modal);
  function renderBrowse() {
    if (catalogState === "loading" && !catalog) {
      return e(
        "div",
        { className: "df-hub-state", role: "status", "aria-live": "polite" },
        e("span", { className: "df-hub-spinner", "aria-hidden": "true" }),
        e("p", null, copy.loadingCatalog)
      );
    }
    if (catalogState === "error" && !catalog) {
      return e(
        "div",
        { className: "df-hub-state df-hub-state-error", role: "alert" },
        e("h3", null, copy.catalogFailedTitle),
        e("p", null, catalogError || copy.unknownError),
        e(
          "button",
          { type: "button", className: "df-btn is-primary", onClick: () => void loadCatalog(true), disabled: catalogBusy },
          catalogBusy ? copy.refreshing : copy.retry
        )
      );
    }
    if (!catalog) return null;
    return e(
      "div",
      { className: "df-hub-pane", id: "df-hub-pane-browse", role: "tabpanel", "aria-labelledby": "df-hub-tab-browse" },
      catalogError || catalog.stale ? e(
        "div",
        { className: "df-hub-banner is-warn", role: "status" },
        e("span", null, catalogError || copy.staleCatalog),
        e(
          "button",
          { type: "button", className: "df-hub-link", disabled: catalogBusy, onClick: () => void loadCatalog(true) },
          catalogBusy ? copy.refreshing : copy.retry
        )
      ) : null,
      e(
        "div",
        { className: "df-hub-toolbar" },
        e(
          "div",
          { className: "df-hub-search" },
          e("label", { htmlFor: "df-hub-search", className: "df-hub-sr" }, copy.searchLabel),
          e("input", {
            id: "df-hub-search",
            type: "search",
            value: query,
            autoComplete: "off",
            placeholder: copy.searchPlaceholder,
            "aria-label": copy.searchLabel,
            onChange: (event) => changeQuery(event.target.value)
          })
        ),
        e("label", { className: "df-hub-sr", htmlFor: "df-hub-category" }, copy.category),
        e(
          "select",
          {
            id: "df-hub-category",
            value: category,
            "aria-label": copy.category,
            onChange: (event) => setCategory(event.target.value)
          },
          e("option", { value: "all" }, copy.allCategories),
          categories.map((item) => e("option", { key: item, value: item }, copy.categoryNames[item] ?? item))
        ),
        e(
          "div",
          { className: "df-hub-sort" },
          e("label", { htmlFor: "df-hub-sort" }, copy.sortLabel),
          e("select", {
            id: "df-hub-sort",
            value: effectiveSort,
            onChange: (event) => changeSort(event.target.value)
          }, HUB_SORT_OPTIONS.map((option) => e("option", { key: option, value: option }, copy[SORT_COPY_KEYS[option]])))
        ),
        e("span", { className: "df-hub-count" }, copy.resultsCount(filtered.length, workflows.length)),
        e("button", {
          type: "button",
          className: "df-btn is-ghost df-hub-refresh",
          disabled: catalogBusy,
          onClick: () => void loadCatalog(true)
        }, catalogBusy ? copy.refreshing : copy.refresh)
      ),
      workflows.length === 0 ? e(
        "div",
        { className: "df-hub-state" },
        e("h3", null, copy.emptyCatalog),
        e("p", null, copy.emptyCatalogHint)
      ) : e(
        "div",
        { className: "df-hub-browse" },
        e(
          "div",
          { className: "df-hub-list", role: "list", "aria-label": copy.tabBrowse },
          filtered.length === 0 ? e(
            "div",
            { className: "df-hub-list-empty" },
            e("strong", null, copy.noMatches),
            e("span", null, copy.noMatchesHint),
            hasHubQuery(query) ? e("span", { className: "df-hub-fuzzy-hint" }, copy.fuzzySearchHint) : null
          ) : filtered.map((entry) => {
            const record = installedFor(entry.id);
            const selected = selection?.id === entry.id;
            const hasUpdate = record && record.version !== entry.latest;
            return e(
              "button",
              {
                key: entry.id,
                type: "button",
                role: "listitem",
                className: `df-hub-card${selected ? " is-selected" : ""}`,
                "aria-current": selected ? "true" : void 0,
                onClick: () => selectEntry(entry)
              },
              e(
                "div",
                { className: "df-hub-card-top" },
                e("strong", { className: "df-hub-card-name" }, entry.name),
                hasUpdate ? e("span", { className: "df-hub-badge is-update" }, copy.updateBadge) : record ? e(
                  "span",
                  { className: "df-hub-badge is-installed" },
                  record.modified ? copy.installedModifiedBadge : copy.installedBadge
                ) : null
              ),
              e("p", { className: "df-hub-card-desc" }, entry.description),
              e(
                "div",
                { className: "df-hub-card-meta" },
                e("span", null, `@${entry.author?.github ?? "community"}`),
                e("span", null, copy.categoryNames[entry.category] ?? entry.category),
                e("span", null, `v${entry.latest}`),
                downloadBadge(entry, copy)
              ),
              Array.isArray(entry.tags) && entry.tags.length > 0 ? e("div", { className: "df-hub-tags" }, entry.tags.slice(0, 4).map((tag) => e("span", { key: tag, className: "df-hub-tag" }, tag))) : null
            );
          })
        ),
        e("section", { className: "df-hub-detail", "aria-live": "polite" }, renderDetail(selectedEntry))
      )
    );
  }
  function renderDetail(entry) {
    if (!entry) {
      return e("div", { className: "df-hub-detail-empty" }, copy.selectHint);
    }
    const release = preview?.release ?? entry.versions.find((item) => item.version === selection?.version) ?? null;
    const busy = installing || uploading;
    return e(
      "div",
      { className: "df-hub-detail-inner" },
      e(
        "div",
        { className: "df-hub-detail-head" },
        e(
          "div",
          null,
          e("h3", { className: "df-hub-detail-title" }, entry.name),
          e("div", { className: "df-hub-detail-by" }, `@${entry.author?.github ?? "community"}${entry.author?.name ? ` \xB7 ${entry.author.name}` : ""}`)
        ),
        e(
          "div",
          { className: "df-hub-version-picker" },
          e("label", { htmlFor: "df-hub-version" }, copy.versionLabel),
          e("select", {
            id: "df-hub-version",
            value: selection?.version ?? "",
            disabled: busy || entry.versions.length <= 1,
            onChange: (event) => selectVersion(event.target.value)
          }, entry.versions.map((item) => e(
            "option",
            { key: item.version, value: item.version },
            `v${item.version}${item.version === entry.latest ? ` \xB7 ${copy.latestLabel}` : ""}`
          )))
        )
      ),
      e("p", { className: "df-hub-detail-desc" }, entry.description),
      e(
        "div",
        { className: "df-hub-metas" },
        e("div", null, e("span", null, copy.licenseLabel), e("strong", null, entry.license)),
        e("div", null, e("span", null, copy.category), e("strong", null, copy.categoryNames[entry.category] ?? entry.category)),
        downloadMeta(entry, copy),
        release ? e("div", null, e("span", null, copy.minPluginLabel), e("strong", null, `v${release.minPluginVersion}`)) : null,
        release ? e("div", null, e("span", null, copy.publishedLabel), e("strong", null, formatDate(release.publishedAt, language))) : null,
        release ? e("div", null, e("span", null, copy.sizeLabel), e("strong", null, formatSize(release.size))) : null
      ),
      Array.isArray(entry.tags) && entry.tags.length > 0 ? e("div", { className: "df-hub-tags df-hub-detail-tags" }, entry.tags.map((tag) => e("span", { key: tag, className: "df-hub-tag" }, tag))) : null,
      installNotice ? e("div", { className: `df-hub-banner ${installNotice.kind === "ok" ? "is-ok" : "is-error"}`, role: installNotice.kind === "ok" ? "status" : "alert" }, installNotice.message) : null,
      previewState === "loading" ? e(
        "div",
        { className: "df-hub-inline-state", role: "status" },
        e("span", { className: "df-hub-spinner", "aria-hidden": "true" }),
        e("span", null, copy.loadingPreview)
      ) : null,
      previewState === "error" ? e(
        "div",
        { className: "df-hub-banner is-error", role: "alert" },
        e("div", null, e("strong", null, copy.previewFailedTitle), e("p", null, previewError)),
        e("button", { type: "button", className: "df-btn is-ghost", onClick: () => setPreviewNonce((value) => value + 1) }, copy.retry)
      ) : null,
      previewState === "ready" && preview ? e(
        "div",
        { className: "df-hub-preview" },
        !preview.compatible ? e("div", { className: "df-hub-banner is-warn", role: "status" }, copy.incompatible(preview.release.minPluginVersion, preview.pluginVersion)) : null,
        preview.conflict === "foreign" ? e("div", { className: "df-hub-banner is-error", role: "alert" }, copy.foreignConflict) : null,
        preview.bundle?.warnings?.length ? e(
          "div",
          { className: "df-hub-banner is-warn" },
          e(
            "div",
            null,
            e("strong", null, copy.packageWarnings),
            e("ul", { className: "df-hub-warnings" }, preview.bundle.warnings.map((warning, index) => e("li", { key: index }, warning)))
          )
        ) : null,
        e(
          "div",
          { className: "df-hub-install-row" },
          e("button", {
            type: "button",
            className: "df-btn is-primary df-hub-install",
            disabled: busy || !preview.compatible || preview.conflict === "foreign",
            onClick: requestInstall
          }, installing ? copy.installing : installButtonLabel(preview)),
          e("span", { className: "df-hub-compat" }, preview.compatible ? copy.compatible : "")
        ),
        e(
          "div",
          { className: "df-hub-hash" },
          e("span", null, copy.checksumLabel),
          e("code", { title: preview.bundle?.checksum ?? preview.release.checksum }, preview.bundle?.checksum ?? preview.release.checksum)
        ),
        e("p", { className: "df-hub-install-note" }, copy.installNote),
        e(
          "div",
          { className: "df-hub-readme-wrap" },
          e("h4", null, copy.readmeLabel),
          e("pre", { className: "df-hub-readme" }, preview.package?.readme ?? "")
        )
      ) : null
    );
  }
  function renderPublish() {
    if (localFlows.length === 0) {
      return e(
        "div",
        { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
        e("div", { className: "df-hub-state" }, e("h3", null, copy.noLocalFlows))
      );
    }
    if (uploadResult) {
      const submission = uploadResult.submission;
      const pkg = uploadResult.package ?? {};
      return e(
        "div",
        { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
        e(
          "div",
          { className: "df-hub-success" },
          e("div", { className: "df-hub-success-mark", "aria-hidden": "true" }, "\u2713"),
          e("h3", null, copy.uploadSuccessTitle),
          e("p", null, copy.uploadSuccessBody(pkg.name ?? submission.name ?? "", submission.workflowId ?? pkg.id ?? "", submission.version ?? pkg.version ?? "")),
          e("p", { className: "df-hub-muted" }, copy.uploadReviewNote),
          uploadResult.recorded === false ? e("div", { className: "df-hub-banner is-warn", role: "status" }, copy.uploadLedgerWarning) : null,
          e(
            "div",
            { className: "df-hub-success-actions" },
            e("a", { className: "df-btn is-primary", href: submission.prUrl, target: "_blank", rel: "noopener noreferrer" }, copy.openPullRequest),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: () => changeTab("submissions") }, copy.viewSubmission),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: prepareAnotherUpload }, copy.uploadAnother)
          )
        )
      );
    }
    return e(
      "div",
      { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
      e(
        "div",
        { className: "df-hub-upload-intro" },
        e("h3", null, copy.uploadTitle),
        e("p", null, copy.uploadIntro),
        e("div", { className: "df-hub-banner is-warn" }, copy.uploadExplicit)
      ),
      e(
        "div",
        { className: "df-hub-field" },
        e("label", { htmlFor: "df-hub-flow-select" }, copy.selectFlow),
        e("select", {
          id: "df-hub-flow-select",
          value: uploadFlowId ?? "",
          disabled: uploading,
          onChange: (event) => {
            setUploadFlowId(event.target.value);
            setUploadError("");
          }
        }, localFlows.map((flow) => e("option", { key: flow.id, value: flow.id }, flow.name ?? flow.id)))
      ),
      prepState === "loading" ? e(
        "div",
        { className: "df-hub-inline-state", role: "status" },
        e("span", { className: "df-hub-spinner", "aria-hidden": "true" }),
        e("span", null, copy.preparing)
      ) : null,
      prepState === "error" ? e(
        "div",
        { className: "df-hub-banner is-error", role: "alert" },
        e("div", null, e("strong", null, copy.prepareFailed), e("p", null, prepError)),
        e("button", { type: "button", className: "df-btn is-ghost", onClick: () => setPrepareNonce((value) => value + 1) }, copy.retry)
      ) : null,
      prepState === "ready" && prep ? e(
        "form",
        { className: "df-hub-form", onSubmit: handleUpload },
        e("div", { className: "df-hub-prep-summary" }, copy.prepSummary(prep.nodeCount, prep.edgeCount, prep.docCount)),
        e(
          "div",
          { className: "df-hub-grid-2" },
          e(
            "div",
            { className: "df-hub-field" },
            e("label", { htmlFor: "df-hub-upload-id" }, copy.workflowId),
            e("input", {
              id: "df-hub-upload-id",
              type: "text",
              value: uploadForm.workflowId,
              required: true,
              pattern: "[a-z0-9][a-z0-9\\-]{1,47}",
              maxLength: 48,
              autoComplete: "off",
              disabled: uploading,
              onChange: updateField("workflowId")
            }),
            e("small", null, copy.workflowIdHint)
          ),
          e(
            "div",
            { className: "df-hub-field" },
            e("label", { htmlFor: "df-hub-upload-version" }, copy.version),
            e("input", {
              id: "df-hub-upload-version",
              type: "text",
              value: uploadForm.version,
              required: true,
              pattern: "(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)",
              autoComplete: "off",
              disabled: uploading,
              onChange: updateField("version")
            }),
            e("small", null, copy.versionHint)
          )
        ),
        e(
          "div",
          { className: "df-hub-field" },
          e("label", { htmlFor: "df-hub-upload-name" }, copy.name),
          e("input", {
            id: "df-hub-upload-name",
            type: "text",
            value: uploadForm.name,
            required: true,
            minLength: 2,
            maxLength: 80,
            autoComplete: "off",
            disabled: uploading,
            onChange: updateField("name")
          })
        ),
        e(
          "div",
          { className: "df-hub-field" },
          e("label", { htmlFor: "df-hub-upload-desc" }, copy.description),
          e("textarea", {
            id: "df-hub-upload-desc",
            value: uploadForm.description,
            required: true,
            minLength: 10,
            maxLength: 280,
            rows: 2,
            disabled: uploading,
            onChange: updateField("description")
          }),
          e("small", null, copy.descriptionHint)
        ),
        e(
          "div",
          { className: "df-hub-grid-3" },
          e(
            "div",
            { className: "df-hub-field" },
            e("label", { htmlFor: "df-hub-upload-category" }, copy.category),
            e(
              "select",
              { id: "df-hub-upload-category", value: uploadForm.category, disabled: uploading, onChange: updateField("category") },
              ["general", "research", "engineering", "writing", "data", "automation", "education", "productivity"].map((item) => e("option", { key: item, value: item }, copy.categoryNames[item] ?? item))
            )
          ),
          e(
            "div",
            { className: "df-hub-field" },
            e("label", { htmlFor: "df-hub-upload-license" }, copy.license),
            e(
              "select",
              { id: "df-hub-upload-license", value: uploadForm.license, disabled: uploading, onChange: updateField("license") },
              HUB_LICENSE_OPTIONS.map((item) => e("option", { key: item, value: item }, item))
            )
          ),
          e(
            "div",
            { className: "df-hub-field" },
            e("label", { htmlFor: "df-hub-upload-author" }, copy.authorName),
            e("input", {
              id: "df-hub-upload-author",
              type: "text",
              value: uploadForm.authorName,
              maxLength: 80,
              autoComplete: "off",
              disabled: uploading,
              onChange: updateField("authorName")
            })
          )
        ),
        e(
          "div",
          { className: "df-hub-field" },
          e("label", { htmlFor: "df-hub-upload-tags" }, copy.tags),
          e("input", {
            id: "df-hub-upload-tags",
            type: "text",
            value: uploadForm.tags,
            autoComplete: "off",
            required: true,
            disabled: uploading,
            onChange: updateField("tags")
          }),
          e("small", null, copy.tagsHint)
        ),
        e(
          "div",
          { className: "df-hub-field" },
          e("label", { htmlFor: "df-hub-upload-readme" }, copy.readme),
          e("textarea", {
            id: "df-hub-upload-readme",
            value: uploadForm.readme,
            required: true,
            minLength: 20,
            maxLength: 2e4,
            rows: 7,
            disabled: uploading,
            onChange: updateField("readme")
          }),
          e("small", null, copy.readmeHint)
        ),
        e("p", { className: "df-hub-login-hint" }, copy.loginHint),
        e(
          "label",
          { className: "df-hub-consent", htmlFor: "df-hub-upload-consent" },
          e("input", {
            id: "df-hub-upload-consent",
            type: "checkbox",
            checked: uploadForm.consent,
            required: true,
            disabled: uploading,
            onChange: updateField("consent")
          }),
          e("span", null, copy.consent)
        ),
        uploadError ? e("div", { className: "df-hub-banner is-error", role: "alert" }, uploadError) : null,
        e(
          "div",
          { className: "df-hub-form-actions" },
          e(
            "button",
            { type: "submit", className: "df-btn is-primary", disabled: uploading || !uploadForm.consent },
            uploading ? copy.uploading : copy.uploadButton
          )
        )
      ) : null
    );
  }
  function renderSubmissions() {
    const list = submissions?.submissions ?? [];
    const statusLabel = (status) => ({
      pending: copy.statusPending,
      draft: copy.statusDraft,
      merged: copy.statusMerged,
      closed: copy.statusClosed
    })[status] ?? status;
    return e(
      "div",
      { className: "df-hub-pane", id: "df-hub-pane-submissions", role: "tabpanel", "aria-labelledby": "df-hub-tab-submissions" },
      e(
        "div",
        { className: "df-hub-sub-head" },
        e(
          "div",
          null,
          e("h3", null, copy.submissionsTitle),
          e("p", null, copy.submissionsIntro)
        ),
        e("button", {
          type: "button",
          className: "df-btn is-ghost",
          disabled: submissionsBusy,
          onClick: () => void loadSubmissions(true)
        }, submissionsBusy ? copy.refreshing : copy.refreshStatus)
      ),
      submissionsState === "loading" && !submissions ? e(
        "div",
        { className: "df-hub-inline-state", role: "status" },
        e("span", { className: "df-hub-spinner", "aria-hidden": "true" }),
        e("span", null, copy.loadingSubmissions)
      ) : null,
      submissionsError && !submissions ? e(
        "div",
        { className: "df-hub-state df-hub-state-error", role: "alert" },
        e("h3", null, copy.statusErrorTitle),
        e("p", null, submissionsError),
        e("button", { type: "button", className: "df-btn is-primary", disabled: submissionsBusy, onClick: () => void loadSubmissions(true) }, copy.retry)
      ) : null,
      submissionsError && submissions ? e(
        "div",
        { className: "df-hub-banner is-warn", role: "status" },
        e("span", null, `${copy.submissionWarnings}: ${submissionsError}`),
        e("button", { type: "button", className: "df-hub-link", disabled: submissionsBusy, onClick: () => void loadSubmissions(true) }, copy.retry)
      ) : null,
      submissions && list.length === 0 ? e(
        "div",
        { className: "df-hub-state" },
        e("h3", null, copy.noSubmissions),
        e("p", null, copy.noSubmissionsHint),
        e("button", { type: "button", className: "df-btn is-primary", onClick: () => changeTab("publish") }, copy.tabUpload)
      ) : null,
      list.length > 0 ? e(
        "div",
        { className: "df-hub-sub-list" },
        list.slice().sort((a, b) => String(b.submittedAt ?? "").localeCompare(String(a.submittedAt ?? ""))).map(
          (item) => e(
            "article",
            { key: item.id ?? item.prNumber, className: "df-hub-sub-card" },
            e(
              "div",
              { className: "df-hub-sub-top" },
              e(
                "div",
                null,
                e("h4", null, `${item.name ?? item.workflowId} \xB7 v${item.version ?? ""}`),
                e("span", { className: "df-hub-sub-id" }, `${item.workflowId} \xB7 ${copy.prLabel} #${item.prNumber}`)
              ),
              e("span", { className: `df-hub-status is-${item.status}` }, statusLabel(item.status))
            ),
            e(
              "div",
              { className: "df-hub-sub-meta" },
              e("span", null, `${copy.submittedLabel}: ${formatDate(item.submittedAt, language)}`),
              e("span", null, `${copy.updatedLabel}: ${formatDate(item.updatedAt ?? item.submittedAt, language)}`)
            ),
            item.status === "merged" ? e("p", { className: "df-hub-sub-note" }, copy.mergedHint) : null,
            item.status === "closed" ? e("p", { className: "df-hub-sub-note" }, copy.closedHint) : null,
            e(
              "div",
              { className: "df-hub-sub-actions" },
              e("a", { className: "df-btn is-ghost", href: item.prUrl, target: "_blank", rel: "noopener noreferrer" }, copy.openPullRequest),
              item.status === "merged" ? e("button", { type: "button", className: "df-btn is-primary", onClick: () => void refreshCatalogFromMerged() }, copy.mergedRefresh) : null
            )
          )
        )
      ) : null,
      e("p", { className: "df-hub-review-note" }, copy.statusReviewNote)
    );
  }
}

// src/client/entry.js
function loadPositionOverrides(flowId) {
  try {
    return JSON.parse(localStorage.getItem(`deepseek-flow:positions:${flowId}`) ?? "null") ?? void 0;
  } catch {
    return void 0;
  }
}
var inject = ["slots", "connection", "locale"];
var CLIENT_REV = "4a21a8e95d1c";
async function remoteCall(connection, endpoint, args = {}) {
  const result = await connection.rpc.call("/api", endpoint, { args });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function newRequestId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
  }
  return `df-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function download(content, fileName, mediaType) {
  const url = URL.createObjectURL(new Blob([content], { type: mediaType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
var PANEL_COLLAPSE_THRESHOLD = 108;
var LEFT_PANEL_DEFAULT = 264;
var RIGHT_PANEL_DEFAULT = 380;
var ASSISTANT_DEFAULT = 240;
var ASSISTANT_COLLAPSE_THRESHOLD = 118;
function storedNumber(key, fallback) {
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  } catch {
    return fallback;
  }
}
function storedBoolean(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch {
    return fallback;
  }
}
function keepLayout(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
  }
}
var reviewKey = (flowId, target) => JSON.stringify([flowId, target]);
function dismissDialog(event, busy = false) {
  if (event.key !== "Escape" || event.nativeEvent?.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  if (!busy) event.currentTarget.close();
}
function VersionHistory({ connection, sessionId, current, t, onRestore, onClose }) {
  const dialog = import_react3.default.useRef(null);
  const [versions, setVersions] = (0, import_react3.useState)(null);
  const [revision, setRevision] = (0, import_react3.useState)(null);
  const [preview, setPreview] = (0, import_react3.useState)(null);
  const [error, setError] = (0, import_react3.useState)("");
  const [saving, setSaving] = (0, import_react3.useState)(false);
  const request = (0, import_react3.useCallback)((options) => remoteCall(connection, "dflow/versions", {
    request: { sessionId, flowId: current.id, ...options }
  }), [connection, sessionId, current.id]);
  (0, import_react3.useEffect)(() => {
    let closed = false;
    dialog.current.showModal();
    request({}).then((list) => {
      if (closed) return;
      setVersions(list);
      setRevision(list[0]?.revision ?? null);
    }).catch((reason) => {
      if (!closed) setError(String(reason));
    });
    return () => {
      closed = true;
    };
  }, [request]);
  (0, import_react3.useEffect)(() => {
    if (revision === null) return;
    let stale = false;
    setPreview(null);
    setError("");
    request({ revision }).then((flow) => {
      if (!stale) setPreview(flow);
    }).catch((reason) => {
      if (!stale) setError(String(reason));
    });
    return () => {
      stale = true;
    };
  }, [revision, request]);
  const restore = async () => {
    setSaving(true);
    try {
      const saved = await request({ revision, restore: true, expectedRevision: current.revision });
      onRestore(saved);
      onClose();
    } catch (reason) {
      setError(String(reason));
      setSaving(false);
    }
  };
  return import_react3.default.createElement(
    "dialog",
    {
      ref: dialog,
      className: "df-confirm df-versions",
      "aria-label": t.versions,
      onClose,
      onKeyDown: (event) => dismissDialog(event, saving),
      onCancel: (event) => {
        if (saving) event.preventDefault();
      }
    },
    import_react3.default.createElement("h3", null, `${t.versions} \xB7 ${current.name} \xB7 r${current.revision}`),
    error && import_react3.default.createElement("p", { role: "alert" }, error),
    import_react3.default.createElement("p", null, t.versionRetention),
    versions?.length === 0 && import_react3.default.createElement("p", null, t.noVersions),
    versions?.length > 0 && import_react3.default.createElement("select", {
      value: revision,
      disabled: saving,
      "aria-label": t.versions,
      onChange: (event) => setRevision(Number(event.target.value))
    }, versions.map((item) => {
      const label = item.original ? item.revision === 1 ? t.originalVersion : t.earliestVersion : item.source === "rsi" ? t.candidateScore : item.source === "restore" ? t.restoredVersion : item.source === "rollback" ? t.rsiRolledBack : "";
      const date = Number.isFinite(Date.parse(item.updatedAt)) ? new Date(item.updatedAt).toLocaleString() : "";
      return import_react3.default.createElement(
        "option",
        { key: item.revision, value: item.revision },
        [`r${item.revision}`, label, date, item.name].filter(Boolean).join(" \xB7 ")
      );
    })),
    preview && import_react3.default.createElement(
      "div",
      { className: "df-versions__docs" },
      import_react3.default.createElement("pre", null, preview.workflowContent),
      preview.nodes.map((node) => import_react3.default.createElement(
        "details",
        { key: node.id },
        import_react3.default.createElement("summary", null, preview.docs?.[node.id] ?? node.id),
        import_react3.default.createElement("pre", null, node.data?.prompt ?? node.data?.instructions)
      ))
    ),
    import_react3.default.createElement(
      "div",
      { className: "df-confirm__actions" },
      import_react3.default.createElement("button", { className: "df-btn", onClick: onClose, disabled: saving }, t.closeScores),
      import_react3.default.createElement("button", {
        className: "df-btn is-primary",
        "data-df-action": "restore-version",
        onClick: restore,
        disabled: saving || !preview || preview.revision !== revision
      }, t.restoreVersion)
    )
  );
}
function Studio({ connection, sessionId, language }) {
  const t = (0, import_react3.useMemo)(() => text(language), [language]);
  const [flows, setFlows] = (0, import_react3.useState)([]);
  const [allFlows, setAllFlows] = (0, import_react3.useState)([]);
  const [currentId, setCurrentId] = (0, import_react3.useState)(null);
  const [nodes, setNodes] = (0, import_react3.useState)([]);
  const [edges, setEdges] = (0, import_react3.useState)([]);
  const [selected, setSelected] = (0, import_react3.useState)(null);
  const [selectedEdge, setSelectedEdge] = (0, import_react3.useState)(null);
  const [activeDoc, setActiveDoc] = (0, import_react3.useState)("workflow");
  const [wideDocs, setWideDocs] = (0, import_react3.useState)(() => storedBoolean("deepseek-flow:left-open", window.innerWidth > 1040));
  const [wideInspector, setWideInspector] = (0, import_react3.useState)(() => storedBoolean("deepseek-flow:right-open", window.innerWidth > 1040));
  const [documentWidth, setDocumentWidth] = (0, import_react3.useState)(() => storedNumber("deepseek-flow:left-width", LEFT_PANEL_DEFAULT));
  const [inspectorWidth, setInspectorWidth] = (0, import_react3.useState)(() => storedNumber("deepseek-flow:right-width", RIGHT_PANEL_DEFAULT));
  const [studioWidth, setStudioWidth] = (0, import_react3.useState)(() => Math.max(640, Number(window.innerWidth) || 1200));
  const [compactDocs, setCompactDocs] = (0, import_react3.useState)(false);
  const [compactInspector, setCompactInspector] = (0, import_react3.useState)(false);
  const [documentsOpen, setDocumentsOpen] = studioWidth < 980 ? [compactDocs, setCompactDocs] : [wideDocs, setWideDocs];
  const [inspectorOpen, setInspectorOpen] = studioWidth < 900 ? [compactInspector, setCompactInspector] : [wideInspector, setWideInspector];
  const [message, setMessage] = (0, import_react3.useState)(t.ready);
  const [dirty, setDirty] = (0, import_react3.useState)(false);
  const [flowInstance, setFlowInstance] = (0, import_react3.useState)(null);
  const [historyBase, setHistoryBase] = (0, import_react3.useState)(null);
  const [liveState, setLiveState] = (0, import_react3.useState)(null);
  const refreshRef = import_react3.default.useRef(null);
  const scoresRef = import_react3.default.useRef(null);
  const [resident, setResident] = (0, import_react3.useState)(void 0);
  const [residentBusy, setResidentBusy] = (0, import_react3.useState)(false);
  const [residentPromptOpen, setResidentPromptOpen] = (0, import_react3.useState)(false);
  const [gatePickerOpen, setGatePickerOpen] = (0, import_react3.useState)(false);
  const [pendingConnection, setPendingConnection] = (0, import_react3.useState)(null);
  const [feedbackConnectionMode, setFeedbackConnectionMode] = (0, import_react3.useState)(false);
  const [connectionWarning, setConnectionWarning] = (0, import_react3.useState)(null);
  const [assistantOpen, setAssistantOpen] = (0, import_react3.useState)(() => storedBoolean("deepseek-flow:assistant-open", false));
  const [assistantHeight, setAssistantHeight] = (0, import_react3.useState)(() => storedNumber("deepseek-flow:assistant-height", ASSISTANT_DEFAULT));
  const [assistantBusy, setAssistantBusy] = (0, import_react3.useState)(null);
  const [runningDocs, setRunningDocs] = (0, import_react3.useState)(() => /* @__PURE__ */ new Map());
  const [assistModel, setAssistModel] = (0, import_react3.useState)("");
  const [assistProvider, setAssistProvider] = (0, import_react3.useState)(null);
  const [assistEffort, setAssistEffort] = (0, import_react3.useState)("");
  const [assistMenuOpen, setAssistMenuOpen] = (0, import_react3.useState)(false);
  const [assistMenuPage, setAssistMenuPage] = (0, import_react3.useState)(null);
  const [assistModelOptions, setAssistModelOptions] = (0, import_react3.useState)(null);
  const [assistantInstruction, setAssistantInstruction] = (0, import_react3.useState)(() => {
    try {
      return window.localStorage.getItem("deepseek-flow:assistant-instruction") ?? "";
    } catch {
      return "";
    }
  });
  const [validationResult, setValidationResult] = (0, import_react3.useState)(null);
  const [findingFilter, setFindingFilter] = (0, import_react3.useState)(null);
  const [optimizationProposal, setOptimizationProposal] = (0, import_react3.useState)(null);
  const [assistantDraft, setAssistantDraft] = (0, import_react3.useState)("");
  const proposalStoreRef = import_react3.default.useRef(/* @__PURE__ */ new Map());
  const pollsRef = import_react3.default.useRef(/* @__PURE__ */ new Set());
  const lastDraftPayloadRef = import_react3.default.useRef(null);
  const topologyPollRef = import_react3.default.useRef(null);
  const [cancelConfirm, setCancelConfirm] = (0, import_react3.useState)(null);
  const [topologyApplyConfirm, setTopologyApplyConfirm] = (0, import_react3.useState)(false);
  const [topologyApplyBusy, setTopologyApplyBusy] = (0, import_react3.useState)(false);
  const [persistedTopologySignature, setPersistedTopologySignature] = (0, import_react3.useState)("");
  const [deleteFlowConfirm, setDeleteFlowConfirm] = (0, import_react3.useState)(false);
  const [deleteFlowBusy, setDeleteFlowBusy] = (0, import_react3.useState)(false);
  const [hubOpen, setHubOpen] = (0, import_react3.useState)(false);
  const [hubMounted, setHubMounted] = (0, import_react3.useState)(false);
  const [hubBusy, setHubBusy] = (0, import_react3.useState)(false);
  const [switchFlowTarget, setSwitchFlowTarget] = (0, import_react3.useState)(null);
  const [docPathDraft, setDocPathDraft] = (0, import_react3.useState)(null);
  const fileRef = import_react3.default.useRef(null);
  const documentTimerRef = import_react3.default.useRef(null);
  const fitTimerRef = import_react3.default.useRef(null);
  const autoFocusRef = import_react3.default.useRef(null);
  const autoFocusStepIdRef = import_react3.default.useRef(null);
  const documentWriteChainRef = import_react3.default.useRef(Promise.resolve());
  const documentRevisionRef = import_react3.default.useRef(0);
  const persistedRevisionRef = import_react3.default.useRef(/* @__PURE__ */ new Map());
  const persistedFlowRef = import_react3.default.useRef(null);
  const canvasTopologyEditedRef = import_react3.default.useRef(false);
  const agentFinalizeButtonRef = import_react3.default.useRef(null);
  const pendingAgentFinalizeRef = import_react3.default.useRef(null);
  const agentFinalizeBusyRef = import_react3.default.useRef(false);
  const pendingReviews = import_react3.default.useRef(/* @__PURE__ */ new Map());
  const activeAssistRef = import_react3.default.useRef(null);
  const currentIdRef = import_react3.default.useRef(null);
  const dirtyRef = import_react3.default.useRef(false);
  const nodesRef = import_react3.default.useRef([]);
  const edgesRef = import_react3.default.useRef([]);
  const historyRef = import_react3.default.useRef({ past: [], future: [] });
  const studioRef = import_react3.default.useRef(null);
  const canvasShellRef = import_react3.default.useRef(null);
  const panelDragRef = import_react3.default.useRef(null);
  const assistantDragRef = import_react3.default.useRef(null);
  const assistMenuRef = import_react3.default.useRef(null);
  const flowMetaSnapshotRef = import_react3.default.useRef(null);
  const initialLoadRef = import_react3.default.useRef(null);
  const validationStoreRef = import_react3.default.useRef(/* @__PURE__ */ new Map());
  const draftTimerRef = import_react3.default.useRef(null);
  const draftSavedRef = import_react3.default.useRef(false);
  const flushDocumentsRef = import_react3.default.useRef(null);
  const pendingDocumentSnapshotRef = import_react3.default.useRef(null);
  const flowMetaSnapshot = (0, import_react3.useCallback)((items) => JSON.stringify(
    (Array.isArray(items) ? items : []).map((flow) => [flow.id, flow.sessionId ?? null, Number(flow.revision) || 0])
  ), []);
  const markCanvasTopologyEdit = (0, import_react3.useCallback)(() => {
    canvasTopologyEditedRef.current = true;
  }, []);
  const fitWholeFlow = (0, import_react3.useCallback)((duration = 260, options = {}) => {
    if (options.respectLiveRun && autoFocusStepIdRef.current) return;
    flowInstance?.fitView?.({ padding: 0.18, minZoom: GRAPH_MIN_ZOOM, maxZoom: 1.15, duration });
  }, [flowInstance]);
  const beginPanelResize = (0, import_react3.useCallback)((side, event) => {
    if (event.button !== void 0 && event.button !== 0) return;
    event.preventDefault();
    const isLeft = side === "left";
    const wasOpen = isLeft ? documentsOpen : inspectorOpen;
    const remembered = isLeft ? documentWidth : inspectorWidth;
    const fallback = isLeft ? LEFT_PANEL_DEFAULT : RIGHT_PANEL_DEFAULT;
    const startWidth = wasOpen ? remembered : 0;
    const startX = event.clientX;
    const pointerId = event.pointerId;
    let moved = false;
    let lastWidth = startWidth;
    const maximum = Math.max(180, Math.min(isLeft ? 520 : 680, studioWidth * 0.46));
    const setOpen = isLeft ? setDocumentsOpen : setInspectorOpen;
    const setWidth = isLeft ? setDocumentWidth : setInspectorWidth;
    const splitter = event.currentTarget;
    const oldCursor = document.body.style.cursor;
    const oldSelect = document.body.style.userSelect;
    splitter?.classList?.add("is-dragging");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const onMove = (moveEvent) => {
      if (pointerId !== void 0 && moveEvent.pointerId !== void 0 && moveEvent.pointerId !== pointerId) return;
      const delta = isLeft ? moveEvent.clientX - startX : startX - moveEvent.clientX;
      if (Math.abs(delta) > 3) moved = true;
      lastWidth = Math.max(0, Math.min(maximum, startWidth + delta));
      if (lastWidth > 4) setOpen(true);
      setWidth(Math.max(1, lastWidth));
    };
    const onUp = (upEvent) => {
      if (pointerId !== void 0 && upEvent.pointerId !== void 0 && upEvent.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      splitter?.classList?.remove("is-dragging");
      document.body.style.cursor = oldCursor;
      document.body.style.userSelect = oldSelect;
      panelDragRef.current = null;
      if (!moved && !wasOpen) {
        setWidth(Math.max(PANEL_COLLAPSE_THRESHOLD, remembered || fallback));
        setOpen(true);
      } else if (lastWidth < PANEL_COLLAPSE_THRESHOLD) {
        setWidth(Math.max(PANEL_COLLAPSE_THRESHOLD, startWidth || remembered || fallback));
        setOpen(false);
      } else {
        setWidth(lastWidth);
        setOpen(true);
      }
      window.setTimeout(() => fitWholeFlow(180, { respectLiveRun: true }), 0);
    };
    panelDragRef.current = { side, onMove, onUp };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, [documentWidth, documentsOpen, fitWholeFlow, inspectorOpen, inspectorWidth, studioWidth]);
  const panelKeyDown = (0, import_react3.useCallback)((side, event) => {
    const isLeft = side === "left";
    const open = isLeft ? documentsOpen : inspectorOpen;
    const setOpen = isLeft ? setDocumentsOpen : setInspectorOpen;
    const setWidth = isLeft ? setDocumentWidth : setInspectorWidth;
    const delta = event.shiftKey ? 40 : 16;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(!open);
    } else if (event.key === "Home") {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      setOpen(true);
      setWidth((value) => Math.max(PANEL_COLLAPSE_THRESHOLD, value + (isLeft ? direction : -direction) * delta));
    }
  }, [documentsOpen, inspectorOpen, setDocumentsOpen, setInspectorOpen]);
  const beginAssistantResize = (0, import_react3.useCallback)((event) => {
    if (event.button !== void 0 && event.button !== 0) return;
    event.preventDefault();
    const wasOpen = assistantOpen;
    const remembered = assistantHeight;
    const startHeight = wasOpen ? remembered : 44;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    let moved = false;
    let lastHeight = startHeight;
    const maximum = Math.max(180, Math.min(440, (canvasShellRef.current?.getBoundingClientRect().height ?? 720) * 0.54));
    const splitter = event.currentTarget;
    const oldCursor = document.body.style.cursor;
    const oldSelect = document.body.style.userSelect;
    splitter?.classList?.add("is-dragging");
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    const onMove = (moveEvent) => {
      if (pointerId !== void 0 && moveEvent.pointerId !== void 0 && moveEvent.pointerId !== pointerId) return;
      const delta = startY - moveEvent.clientY;
      if (Math.abs(delta) > 3) moved = true;
      lastHeight = Math.max(44, Math.min(maximum, startHeight + delta));
      if (lastHeight >= ASSISTANT_COLLAPSE_THRESHOLD) setAssistantOpen(true);
      setAssistantHeight(lastHeight);
    };
    const onUp = (upEvent) => {
      if (pointerId !== void 0 && upEvent.pointerId !== void 0 && upEvent.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      splitter?.classList?.remove("is-dragging");
      document.body.style.cursor = oldCursor;
      document.body.style.userSelect = oldSelect;
      assistantDragRef.current = null;
      if (!moved && !wasOpen) {
        setAssistantHeight(Math.max(ASSISTANT_COLLAPSE_THRESHOLD, remembered || ASSISTANT_DEFAULT));
        setAssistantOpen(true);
      } else if (lastHeight < ASSISTANT_COLLAPSE_THRESHOLD) {
        setAssistantHeight(Math.max(ASSISTANT_COLLAPSE_THRESHOLD, remembered || ASSISTANT_DEFAULT));
        setAssistantOpen(false);
      } else {
        setAssistantHeight(lastHeight);
        setAssistantOpen(true);
      }
      window.setTimeout(() => fitWholeFlow(180, { respectLiveRun: true }), 0);
    };
    assistantDragRef.current = { onMove, onUp };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, [assistantHeight, assistantOpen, fitWholeFlow]);
  const showFlow = (0, import_react3.useCallback)((flow, options = {}) => {
    if (!flow) return;
    canvasTopologyEditedRef.current = false;
    persistedRevisionRef.current.set(flow.id, Number(flow.revision) || 0);
    persistedFlowRef.current = flow;
    setPersistedTopologySignature(topologySignature(flow));
    currentIdRef.current = flow.id;
    setCurrentId(flow.id);
    setNodes(flowToCanvasNodes(flow, loadPositionOverrides(flow.id)));
    setEdges(flowToCanvasEdges(flow.edges, t));
    historyRef.current = { past: [], future: [] };
    setSelectedEdge(null);
    setTopologyApplyConfirm(false);
    setTopologyApplyBusy(false);
    if (options.resetDocument !== false) {
      setSelected(null);
      setActiveDoc("workflow");
    }
  }, [setEdges, setNodes, t]);
  const restorePersistedDraft = (0, import_react3.useCallback)(async (flow) => {
    if (!flow?.id) return;
    try {
      const draft = await remoteCall(connection, "dflow/draftGet", { sessionId, flowId: flow.id });
      if (!draft || !Array.isArray(draft.nodes) || draft.nodes.length === 0) return;
      const persistedRevision = persistedRevisionRef.current.get(flow.id);
      if (Number.isInteger(persistedRevision) && Number(draft.baseRevision) !== persistedRevision) {
        remoteCall(connection, "dflow/draftClear", { sessionId, flowId: flow.id }).catch(() => {
        });
        return;
      }
      canvasTopologyEditedRef.current = draft.canvasEdited ?? true;
      nodesRef.current = draft.nodes;
      edgesRef.current = draft.edges ?? [];
      setNodes(draft.nodes);
      setEdges(draft.edges ?? []);
      if (draft.activeDoc) {
        setSelected(draft.activeDoc === "workflow" ? null : draft.activeDoc);
        setActiveDoc(draft.activeDoc);
      }
      setDirty(true);
      draftSavedRef.current = true;
      setMessage(t.draftRestored);
    } catch {
    }
  }, [connection, sessionId, setEdges, setNodes, t.draftRestored]);
  const loadFlows = (0, import_react3.useCallback)(async () => {
    try {
      const [items, history] = await Promise.all([
        remoteCall(connection, "dflow/list", { sessionId }),
        remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => [])
      ]);
      const safeItems = Array.isArray(items) ? items : [];
      const safeHistory = Array.isArray(history) ? history : [];
      setFlows(safeItems);
      setAllFlows(safeHistory);
      flowMetaSnapshotRef.current = flowMetaSnapshot(safeItems);
      const activeEntry = safeHistory.find((entry) => entry.active);
      const activeItem = activeEntry ? safeItems.find((item) => item.id === activeEntry.id) : null;
      let first = safeItems.find((item) => item.id === currentIdRef.current) ?? activeItem ?? safeItems[0] ?? null;
      if (!first && activeEntry) {
        try {
          const activated = await remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: activeEntry.id } });
          if (activated?.flow) {
            first = activated.flow;
            const refreshed = await remoteCall(connection, "dflow/list", { sessionId }).catch(() => null);
            if (Array.isArray(refreshed)) {
              setFlows(refreshed);
              flowMetaSnapshotRef.current = flowMetaSnapshot(refreshed);
            }
          }
        } catch (error) {
          console.error("[deepseek-flow] activate persisted history flow failed:", error);
        }
      }
      if (first) {
        showFlow(first, { resetDocument: currentIdRef.current !== first.id });
        await restorePersistedDraft(first);
      } else {
        currentIdRef.current = null;
        persistedFlowRef.current = null;
        setPersistedTopologySignature("");
        setCurrentId(null);
        setNodes([]);
        setEdges([]);
      }
      setDirty(false);
      setMessage(t.ready);
    } catch (error) {
      setMessage(String(error));
    }
  }, [connection, flowMetaSnapshot, restorePersistedDraft, sessionId, setEdges, setNodes, showFlow, t.ready]);
  (0, import_react3.useEffect)(() => {
    if (!initialLoadRef.current) initialLoadRef.current = loadFlows().catch(() => {
    });
  }, [loadFlows]);
  (0, import_react3.useEffect)(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    (async () => {
      try {
        const models = await remoteCall(connection, "dflow/models");
        if (!cancelled) setAssistModelOptions(Array.isArray(models) ? models : []);
      } catch {
        if (!cancelled) setAssistModelOptions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await remoteCall(connection, "dflow/resident");
        if (cancelled) return;
        const enabled = typeof response?.enabled === "boolean" ? response.enabled : null;
        setResident(enabled);
        setResidentPromptOpen(enabled === null);
      } catch {
        if (!cancelled) setResident(void 0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    let polling = false;
    let timer;
    let previous;
    setLiveState(null);
    const poll = async () => {
      if (cancelled || polling || document.hidden) return;
      polling = true;
      window.clearTimeout(timer);
      let delay = 1200;
      try {
        await initialLoadRef.current;
        if (cancelled) return;
        const next = await remoteCall(connection, "dflow/liveState", { sessionId, flowId: currentId });
        if (cancelled) return;
        if (next?.activeFlowId && next.activeFlowId !== currentId && (!currentId || persistedFlowRef.current) || next?.revision > (persistedRevisionRef.current.get(currentId) ?? 0)) {
          await refreshRef.current?.();
        }
        if (cancelled) return;
        const signature = JSON.stringify(next);
        if (signature !== previous) {
          previous = signature;
          setLiveState(next);
        }
        if (next?.run?.status === "running") delay = 650;
      } catch {
        delay = 2500;
      } finally {
        polling = false;
        if (!cancelled && !document.hidden) timer = window.setTimeout(poll, delay);
      }
    };
    poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [connection, currentId, sessionId]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    (async () => {
      try {
        await (initialLoadRef.current ?? Promise.resolve());
        const history = await remoteCall(connection, "dflow/assistHistory", { sessionId });
        if (cancelled || !Array.isArray(history)) return;
        const currentFlowId = currentIdRef.current;
        const seen = /* @__PURE__ */ new Set();
        for (const entry of history) {
          const flowId = entry.flowId ?? currentFlowId;
          if (!flowId) continue;
          const requestId = entry.key.split(":").pop();
          if (entry.mode === "optimize" && entry.target) {
            const key = reviewKey(flowId, entry.target);
            if (seen.has(key) || pendingReviews.current.has(key)) continue;
            seen.add(key);
            if (entry.status === "running") {
              beginReview(key, requestId);
              trackPoll(requestId, (result) => finishReview(flowId, entry.target, requestId, result));
            } else if (entry.status === "done" && entry.result && !decided(key, requestId)) {
              proposalStoreRef.current.set(key, { ...entry.result, target: entry.target, flowId, requestId });
            }
          } else if (entry.mode === "logic" && entry.status === "done" && entry.result) {
            if (validationStoreRef.current.has(flowId)) continue;
            validationStoreRef.current.set(flowId, entry.result);
            if (flowId === currentFlowId) {
              setValidationResult(entry.result);
              setFindingFilter(null);
            }
          } else if (entry.mode === "logic" && entry.status === "running" && flowId === currentFlowId) {
            activeAssistRef.current = { requestId, mode: "logic", cancelled: false };
            setAssistantBusy("logic");
            trackPoll(requestId, (result) => finishValidation(flowId, requestId, result));
          } else if (entry.mode === "topology-apply" && entry.status === "running" && flowId === currentFlowId) {
            setTopologyApplyBusy(true);
            setMessage(t.topologyApplying);
            if (topologyPollRef.current) pollsRef.current.delete(topologyPollRef.current);
            topologyPollRef.current?.();
            topologyPollRef.current = pollAssist(requestId, (finalEntry) => {
              pollsRef.current.delete(topologyPollRef.current);
              topologyPollRef.current = null;
              setTopologyApplyBusy(false);
              if (currentIdRef.current !== flowId) return;
              if (finalEntry.status === "done" && finalEntry.result?.flow) {
                showFlow(finalEntry.result.flow, { resetDocument: false });
                setDirty(false);
                setMessage(finalEntry.result.summary ? `${t.topologyApplied}\uFF1A${finalEntry.result.summary}` : t.topologyApplied);
              } else {
                setMessage(t.topologyApplyFailed + String(finalEntry.error ?? ""));
              }
            });
            pollsRef.current.add(topologyPollRef.current);
          }
        }
        const proposal = proposalStoreRef.current.get(reviewKey(currentFlowId, assistantTargetRef.current));
        if (proposal && typeof proposal.suggestedContent === "string") {
          setOptimizationProposal(proposal);
          setAssistantDraft(proposal.suggestedContent);
        }
      } catch {
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection, sessionId]);
  (0, import_react3.useEffect)(() => {
    const element = studioRef.current;
    if (!element) return void 0;
    const update = () => setStudioWidth(Math.max(320, element.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(update);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  (0, import_react3.useEffect)(() => {
    if (!assistMenuOpen) return void 0;
    const onPointerDown = (event) => {
      if (assistMenuRef.current && !assistMenuRef.current.contains(event.target)) setAssistMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [assistMenuOpen]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:left-open", wideDocs), [wideDocs]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:right-open", wideInspector), [wideInspector]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:left-width", Math.round(documentWidth)), [documentWidth]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:right-width", Math.round(inspectorWidth)), [inspectorWidth]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:assistant-open", assistantOpen), [assistantOpen]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:assistant-height", Math.round(assistantHeight)), [assistantHeight]);
  (0, import_react3.useEffect)(() => keepLayout("deepseek-flow:assistant-instruction", assistantInstruction), [assistantInstruction]);
  (0, import_react3.useEffect)(() => () => {
    if (documentTimerRef.current) {
      clearTimeout(documentTimerRef.current);
      documentTimerRef.current = null;
      flushDocumentsRef.current?.();
    }
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    for (const cancel of pollsRef.current) cancel();
    pollsRef.current.clear();
    if (topologyPollRef.current) topologyPollRef.current();
    if (panelDragRef.current) {
      window.removeEventListener("pointermove", panelDragRef.current.onMove);
      window.removeEventListener("pointerup", panelDragRef.current.onUp);
    }
    if (assistantDragRef.current) {
      window.removeEventListener("pointermove", assistantDragRef.current.onMove);
      window.removeEventListener("pointerup", assistantDragRef.current.onUp);
    }
    const activeAssist = activeAssistRef.current;
    if (activeAssist) {
      activeAssistRef.current = null;
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, [connection, sessionId]);
  (0, import_react3.useEffect)(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  (0, import_react3.useEffect)(() => {
    edgesRef.current = edges;
  }, [edges]);
  (0, import_react3.useEffect)(() => {
    if (!flowInstance || !currentId || nodes.length === 0) return void 0;
    if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    fitTimerRef.current = setTimeout(() => {
      fitTimerRef.current = null;
      fitWholeFlow(320, { respectLiveRun: true });
    }, 150);
    return () => {
      if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    };
  }, [currentId, fitWholeFlow, flowInstance, studioWidth, documentsOpen, inspectorOpen]);
  const currentFlow = (0, import_react3.useMemo)(() => flows.find((f) => f.id === currentId) ?? null, [currentId, flows]);
  const currentDraftFlow = (0, import_react3.useMemo)(
    () => currentFlow ? serializeFlow(currentFlow, nodes, edges) : null,
    [currentFlow, nodes, edges]
  );
  const currentTopologySignature = (0, import_react3.useMemo)(
    () => currentDraftFlow ? topologySignature(currentDraftFlow) : "",
    [currentDraftFlow]
  );
  const topologyDirty = Boolean(currentDraftFlow && currentTopologySignature !== persistedTopologySignature);
  const topologyDelta = (0, import_react3.useMemo)(() => currentDraftFlow ? topologyDiff(persistedFlowRef.current ?? {
    ...currentDraftFlow,
    nodes: [],
    edges: [],
    inputs: [],
    outputs: []
  }, currentDraftFlow) : null, [currentDraftFlow, persistedTopologySignature]);
  const selectedNode = (0, import_react3.useMemo)(() => nodes.find((n) => n.id === selected) ?? null, [nodes, selected]);
  const selectedFlowEdge = (0, import_react3.useMemo)(() => edges.find((edge) => edge.id === selectedEdge) ?? null, [edges, selectedEdge]);
  const snapshot = liveState?.flowId === currentId && liveState?.revision === currentFlow?.revision ? liveState : null;
  const runState = snapshot?.run;
  const scores = snapshot?.rsi;
  const liveRun = (0, import_react3.useMemo)(() => {
    if (!runState || typeof runState !== "object" || !runState.runId) return null;
    const steps = Array.isArray(runState.steps) ? Object.fromEntries(runState.steps.filter((step) => step?.stepId).map((step) => [step.stepId, step])) : runState.steps && typeof runState.steps === "object" ? runState.steps : {};
    return { ...runState, steps };
  }, [runState]);
  const autoFocusStepId = liveRun?.status === "running" && liveRun.currentStepId && liveRun.steps?.[liveRun.currentStepId]?.status === "running" && nodes.some((node) => node.id === liveRun.currentStepId) ? liveRun.currentStepId : null;
  const autoFocusVisit = autoFocusStepId ? liveRun.steps?.[autoFocusStepId]?.startedAt ?? 0 : 0;
  autoFocusStepIdRef.current = autoFocusStepId;
  (0, import_react3.useEffect)(() => {
    if (!autoFocusStepId || !currentId || !flowInstance || hubOpen) return void 0;
    if (fitTimerRef.current) {
      clearTimeout(fitTimerRef.current);
      fitTimerRef.current = null;
    }
    const key = `${currentId}:${liveRun.runId}:${autoFocusStepId}:${autoFocusVisit}:${studioWidth}:${documentsOpen}:${inspectorOpen}`;
    const previous = autoFocusRef.current;
    if (previous?.key === key && previous.flowInstance === flowInstance) return void 0;
    const timer = window.setTimeout(() => {
      if (autoFocusRef.current?.timer === timer) autoFocusRef.current.timer = null;
      flowInstance.focusNode?.(autoFocusStepId, { duration: 520 });
    }, 0);
    autoFocusRef.current = { key, flowInstance, timer };
    return () => window.clearTimeout(timer);
  }, [autoFocusStepId, autoFocusVisit, currentId, documentsOpen, flowInstance, hubOpen, inspectorOpen, liveRun?.runId, studioWidth]);
  const liveStepStatus = (stepId) => liveRun?.steps?.[stepId]?.status ?? null;
  const liveStepLabel = liveRun?.currentStepId ? liveRun.currentStepLabel ?? String(nodes.find((node) => node.id === liveRun.currentStepId)?.data?.label ?? liveRun.currentStepId) : null;
  const liveNote = liveRun?.note ?? liveRun?.steps[liveRun.currentStepId]?.note ?? "";
  const progress = liveProgress(currentFlow?.nodes, liveRun, t.liveRunStepStatus);
  const selectFlow = async (id) => {
    if (id === currentId) return;
    if (topologyDirty) {
      setSwitchFlowTarget(id);
      return;
    }
    if (dirty || documentTimerRef.current) {
      const saved = await save();
      if (!saved) return;
    }
    try {
      const activated = await remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: id } });
      if (!activated?.activated || !activated.flow) {
        setMessage(t.flowNotFound);
        return;
      }
      const items = await remoteCall(connection, "dflow/list", { sessionId }).catch(() => null);
      if (Array.isArray(items)) {
        setFlows(items);
        flowMetaSnapshotRef.current = flowMetaSnapshot(items);
      }
      const history = await remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => null);
      if (Array.isArray(history)) setAllFlows(history);
      showFlow(activated.flow);
      setDirty(false);
    } catch (error) {
      setMessage(String(error));
    }
  };
  const discardAndSwitchFlow = (0, import_react3.useCallback)(async () => {
    const target = switchFlowTarget;
    setSwitchFlowTarget(null);
    if (!target) return;
    if (documentTimerRef.current) {
      clearTimeout(documentTimerRef.current);
      documentTimerRef.current = null;
    }
    ++documentRevisionRef.current;
    pendingDocumentSnapshotRef.current = null;
    const discardedFlowId = currentIdRef.current;
    if (discardedFlowId && discardedFlowId !== target) {
      draftSavedRef.current = false;
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: discardedFlowId }).catch(() => {
      });
    }
    try {
      const activated = await remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: target } });
      if (!activated?.activated || !activated.flow) {
        setMessage(t.flowNotFound);
        return;
      }
      const items = await remoteCall(connection, "dflow/list", { sessionId }).catch(() => null);
      if (Array.isArray(items)) {
        setFlows(items);
        flowMetaSnapshotRef.current = flowMetaSnapshot(items);
      }
      const history = await remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => null);
      if (Array.isArray(history)) setAllFlows(history);
      showFlow(activated.flow);
      setDirty(false);
    } catch (error) {
      setMessage(String(error));
      return;
    }
    setMessage(t.discardedDraftSwitch);
  }, [connection, flowMetaSnapshot, flows, sessionId, setFlows, showFlow, switchFlowTarget, t.discardedDraftSwitch]);
  const finalizeTopologyDirectly = (0, import_react3.useCallback)(async () => {
    if (agentFinalizeBusyRef.current || canvasTopologyEditedRef.current) return;
    const baseFlow = persistedFlowRef.current;
    const flowId = currentIdRef.current;
    if (!baseFlow || !flowId) return;
    agentFinalizeBusyRef.current = true;
    setTopologyApplyConfirm(false);
    setTopologyApplyBusy(true);
    setMessage(t.hiddenFinalizeApplying);
    const pending = pendingAgentFinalizeRef.current;
    try {
      if (documentTimerRef.current) clearTimeout(documentTimerRef.current);
      documentTimerRef.current = null;
      await documentWriteChainRef.current.catch(() => {
      });
      const draftFlow = serializeFlow(baseFlow, nodesRef.current, edgesRef.current);
      const finalized = await remoteCall(connection, "dflow/topologyFinalize", {
        request: {
          sessionId,
          draftFlow,
          ...pending?.requestId ? { requestId: pending.requestId } : {
            source: "external-files",
            expectedRevision: persistedRevisionRef.current.get(flowId)
          }
        }
      });
      if (!finalized?.finalized || !finalized.flow) throw new Error("Hidden finalize did not return a saved flow");
      const saved = finalized.flow;
      setFlows((items) => items.some((item) => item.id === saved.id) ? items.map((item) => item.id === saved.id ? { ...item, ...saved } : item) : [saved, ...items]);
      showFlow(saved, { resetDocument: false });
      setDirty(false);
      setMessage(t.hiddenFinalizeApplied);
    } catch (error) {
      canvasTopologyEditedRef.current = true;
      setMessage(t.hiddenFinalizeFailed + String(error));
    } finally {
      pendingAgentFinalizeRef.current = null;
      agentFinalizeBusyRef.current = false;
      setTopologyApplyBusy(false);
    }
  }, [connection, sessionId, showFlow, t.hiddenFinalizeApplied, t.hiddenFinalizeApplying, t.hiddenFinalizeFailed]);
  (0, import_react3.useEffect)(() => {
    if (!topologyDirty || topologyApplyBusy || canvasTopologyEditedRef.current) return void 0;
    const timer = window.setTimeout(() => agentFinalizeButtonRef.current?.click(), 120);
    return () => window.clearTimeout(timer);
  }, [currentTopologySignature, topologyApplyBusy, topologyDirty]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    let polling = false;
    const poll = async () => {
      const flowId = currentIdRef.current;
      if (cancelled || polling || !flowId || !topologyDirty || topologyApplyBusy || canvasTopologyEditedRef.current) return;
      polling = true;
      try {
        const pending = await remoteCall(connection, "dflow/finalizePending", { sessionId, id: flowId });
        if (cancelled || !pending?.requestId) return;
        pendingAgentFinalizeRef.current = pending;
        agentFinalizeButtonRef.current?.click();
      } catch {
      } finally {
        polling = false;
      }
    };
    poll();
    const timer = window.setInterval(poll, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [connection, sessionId, topologyApplyBusy, topologyDirty]);
  (0, import_react3.useEffect)(() => {
    let cancelled = false;
    let refreshing = false;
    const refreshPersistedFlow = async () => {
      if (refreshing || document.hidden || topologyApplyBusy || pendingDocumentSnapshotRef.current) return;
      refreshing = true;
      const previousId = currentIdRef.current;
      try {
        const [meta, history] = await Promise.all([
          remoteCall(connection, "dflow/revisions", { sessionId }),
          remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => null)
        ]);
        if (cancelled || previousId !== currentIdRef.current || pendingDocumentSnapshotRef.current) return;
        const safeHistory = Array.isArray(history) ? history : null;
        if (safeHistory) setAllFlows(safeHistory);
        const activeEntry = safeHistory?.find((entry) => entry.active) ?? null;
        if (activeEntry && activeEntry.id !== currentIdRef.current) {
          if (dirtyRef.current || topologyDirty) {
            setMessage(t.activeFlowFollowSkipped);
          } else {
            try {
              const items2 = await remoteCall(connection, "dflow/list", { sessionId });
              if (cancelled || !Array.isArray(items2) || currentIdRef.current !== previousId || dirtyRef.current || pendingDocumentSnapshotRef.current) return;
              flowMetaSnapshotRef.current = flowMetaSnapshot(items2);
              setFlows(items2);
              const target = items2.find((item) => item.id === activeEntry.id);
              if (target) {
                showFlow(target, { resetDocument: true });
                setDirty(false);
                setMessage(t.activeFlowFollowed);
              }
              return;
            } catch (error) {
              console.error("[deepseek-flow] follow active DSF flow failed:", error);
            }
          }
        }
        if (!Array.isArray(meta)) return;
        const nextSnapshot = flowMetaSnapshot(meta);
        if (nextSnapshot === flowMetaSnapshotRef.current) return;
        const items = await remoteCall(connection, "dflow/list", { sessionId });
        if (cancelled || !Array.isArray(items) || previousId !== currentIdRef.current || pendingDocumentSnapshotRef.current) return;
        const flowId = currentIdRef.current;
        const baseFlow = persistedFlowRef.current;
        const remoteFlow = items.find((item) => item.id === flowId);
        const knownRevision = persistedRevisionRef.current.get(flowId) ?? 0;
        if (remoteFlow && Number(remoteFlow.revision) < knownRevision) return;
        flowMetaSnapshotRef.current = flowMetaSnapshot(items);
        if (!flowId || !baseFlow || !remoteFlow || (Number(remoteFlow.revision) || 0) === knownRevision) {
          setFlows(items);
          return;
        }
        const draftFlow = serializeFlow(baseFlow, nodesRef.current, edgesRef.current);
        const decision = topologySyncDecision(baseFlow, draftFlow, remoteFlow);
        if (decision === "conflict") {
          setMessage(t.topologySessionConflict);
          return;
        }
        setFlows(items);
        if (decision === "documents-only" && (dirtyRef.current || topologyDirty)) {
          nodesRef.current = refreshCanvasDocuments(nodesRef.current, remoteFlow);
          setNodes(nodesRef.current);
          persistedFlowRef.current = remoteFlow;
          persistedRevisionRef.current.set(flowId, Number(remoteFlow.revision) || 0);
          setPersistedTopologySignature(topologySignature(remoteFlow));
          if (remoteFlow.revisionSource === "rsi") setMessage(`${t.rsiApplied} r${remoteFlow.revision}`);
          else if (remoteFlow.revisionSource === "rollback") setMessage(`${t.rsiRolledBack} r${remoteFlow.revision}`);
          return;
        }
        showFlow(remoteFlow, { resetDocument: false });
        setDirty(false);
        setMessage(remoteFlow.revisionSource === "rsi" ? `${t.rsiApplied} r${remoteFlow.revision}` : remoteFlow.revisionSource === "rollback" ? `${t.rsiRolledBack} r${remoteFlow.revision}` : decision === "already-persisted" ? t.topologyAlreadyPersisted : t.topologySessionSynced);
      } catch {
      } finally {
        refreshing = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshPersistedFlow();
    };
    refreshRef.current = refreshPersistedFlow;
    const timer = window.setInterval(refreshPersistedFlow, 15e3);
    window.addEventListener("focus", refreshPersistedFlow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      refreshRef.current = null;
      window.removeEventListener("focus", refreshPersistedFlow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [connection, flowMetaSnapshot, sessionId, setNodes, showFlow, t.rsiApplied, t.activeFlowFollowed, t.activeFlowFollowSkipped, t.topologyAlreadyPersisted, t.topologySessionConflict, t.topologySessionSynced, topologyApplyBusy, topologyDirty]);
  const selectedConditionInputs = selectedNode?.data?.kind === "condition" ? edges.filter((edge) => edge.target === selectedNode.id && !isFeedbackEdge(edge)).map((edge) => {
    const source = nodes.find((node) => node.id === edge.source);
    return { edgeId: edge.id, sourceId: edge.source, label: source?.data?.label ?? edge.source };
  }) : [];
  const selectedGateRule = selectedNode?.data?.kind === "condition" ? gateRule(selectedNode.data.gateType) : null;
  const selectedGateArityValid = !selectedGateRule || selectedConditionInputs.length >= selectedGateRule.minInputs && selectedConditionInputs.length <= selectedGateRule.maxInputs;
  const persistDocumentSnapshot = (0, import_react3.useCallback)(async (flowSnapshot, nodeSnapshot, edgeSnapshot) => {
    if (!flowSnapshot?.id) return null;
    let editorFlow;
    const pending = pendingDocumentSnapshotRef.current;
    const operation = documentWriteChainRef.current.catch(() => {
    }).then(async () => {
      const persisted = persistedFlowRef.current;
      if (!persisted || persisted.id !== flowSnapshot.id) return null;
      editorFlow = serializeFlow(flowSnapshot, nodeSnapshot, edgeSnapshot);
      const documentOnly = mergeDocumentEdits(persisted, editorFlow, nodeSnapshot);
      if (!persisted.documentBase && !documentsChanged(persisted, documentOnly)) return persisted;
      const persistedRevision = persistedRevisionRef.current.get(documentOnly.id);
      const payload = Number.isInteger(persistedRevision) ? { ...documentOnly, revision: persistedRevision } : documentOnly;
      return remoteCall(connection, "dflow/put", { flow: payload, sessionId });
    });
    documentWriteChainRef.current = operation.then(() => void 0, () => void 0);
    const saved = await operation;
    if (!saved) return null;
    if (currentIdRef.current !== saved.id) return saved;
    persistedFlowRef.current = saved;
    persistedRevisionRef.current.set(saved.id, Number(saved.revision) || 0);
    setPersistedTopologySignature(topologySignature(saved));
    if (pending !== pendingDocumentSnapshotRef.current) return saved;
    pendingDocumentSnapshotRef.current = null;
    setFlows((items) => items.map((item) => item.id === saved.id ? saved : item));
    setDirty(topologySignature(editorFlow) !== topologySignature(saved));
    return saved;
  }, [connection, sessionId]);
  const scheduleDocumentSave = (0, import_react3.useCallback)((flowSnapshot, nodeSnapshot, edgeSnapshot) => {
    if (!flowSnapshot?.id) return;
    if (!persistedFlowRef.current || persistedFlowRef.current.id !== flowSnapshot.id) {
      setMessage(t.topologyApplyFirst);
      return;
    }
    if (documentTimerRef.current) clearTimeout(documentTimerRef.current);
    const editRevision = ++documentRevisionRef.current;
    pendingDocumentSnapshotRef.current = { flowSnapshot, nodeSnapshot, edgeSnapshot, editRevision };
    setMessage(t.autoSaving);
    documentTimerRef.current = setTimeout(() => {
      documentTimerRef.current = null;
      persistDocumentSnapshot(flowSnapshot, nodeSnapshot, edgeSnapshot).then(() => {
        if (documentRevisionRef.current === editRevision) setMessage(t.autoSaved);
      }).catch((error) => {
        if (documentRevisionRef.current === editRevision) setMessage(String(error));
      });
    }, 650);
  }, [persistDocumentSnapshot, t.autoSaved, t.autoSaving, t.topologyApplyFirst]);
  const rememberGraph = (0, import_react3.useCallback)(() => {
    const snapshot2 = graphSnapshot(nodesRef.current, edgesRef.current);
    const history = historyRef.current;
    const previous = history.past.at(-1);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(snapshot2)) {
      history.past.push(snapshot2);
      if (history.past.length > 60) history.past.shift();
    }
    history.future = [];
  }, []);
  const restoreGraph = (0, import_react3.useCallback)((snapshot2) => {
    markCanvasTopologyEdit();
    const latest = pendingDocumentSnapshotRef.current;
    const documents = latest ? mergeDocumentEdits(persistedFlowRef.current, latest.flowSnapshot, latest.nodeSnapshot) : persistedFlowRef.current;
    nodesRef.current = refreshCanvasDocuments(snapshot2.nodes, documents);
    setNodes(nodesRef.current);
    setEdges(snapshot2.edges);
    edgesRef.current = snapshot2.edges;
    if (selected && !snapshot2.nodes.some((node) => node.id === selected)) {
      setSelected(null);
      setActiveDoc("workflow");
    }
    if (selectedEdge && !snapshot2.edges.some((edge) => edge.id === selectedEdge)) setSelectedEdge(null);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, selected, selectedEdge, setEdges, setNodes]);
  const undoGraph = (0, import_react3.useCallback)(() => {
    const history = historyRef.current;
    const previous = history.past.pop();
    if (!previous) return;
    history.future.push(graphSnapshot(nodesRef.current, edgesRef.current));
    restoreGraph(previous);
  }, [restoreGraph]);
  const redoGraph = (0, import_react3.useCallback)(() => {
    const history = historyRef.current;
    const next = history.future.pop();
    if (!next) return;
    history.past.push(graphSnapshot(nodesRef.current, edgesRef.current));
    restoreGraph(next);
  }, [restoreGraph]);
  const showConnectionWarning = (0, import_react3.useCallback)((problem) => {
    const warning = typeof problem === "string" ? problem : connectionProblemMessage(problem, t);
    setMessage(warning || t.invalidConnection);
    setConnectionWarning(warning || t.invalidConnection);
  }, [t]);
  const commitConnection = (0, import_react3.useCallback)((conn, requestedBranch = null) => {
    const problem = connectionProblem(nodesRef.current, edgesRef.current, conn, requestedBranch);
    if (!problem.valid) {
      showConnectionWarning(problem);
      return false;
    }
    const sourceNode = nodesRef.current.find((node) => node.id === conn.source);
    const condition = sourceNode?.data?.kind === "condition";
    const branch = condition ? problem.branch : null;
    const edge = {
      ...conn,
      id: `e-${Math.random().toString(36).slice(2, 9)}`,
      type: "workflow",
      ...conn.feedback === void 0 ? {} : { feedback: conn.feedback },
      ...condition && conn.feedback === void 0 ? {
        sourceHandle: branch,
        label: branchDisplayLabel(branch, t),
        autoLogicLabel: true
      } : {}
    };
    rememberGraph();
    markCanvasTopologyEdit();
    const nextEdges = [...edgesRef.current, edge];
    edgesRef.current = nextEdges;
    setEdges(nextEdges);
    ++documentRevisionRef.current;
    setDirty(true);
    return true;
  }, [markCanvasTopologyEdit, rememberGraph, setEdges, showConnectionWarning, t]);
  const onConnect = (0, import_react3.useCallback)((conn) => {
    const feedback = feedbackConnectionMode || conn.source === conn.target;
    const feedbackConnection = feedback ? { ...conn, feedback: { maxIterations: 3, exitCondition: "" } } : conn;
    const problem = connectionProblem(nodesRef.current, edgesRef.current, feedbackConnection);
    if (feedback) {
      if (!problem.valid) {
        showConnectionWarning(problem);
        return;
      }
      commitConnection(feedbackConnection);
      setSelected(null);
      setSelectedEdge(edgesRef.current.at(-1)?.id ?? null);
      setActiveDoc("edge");
      setFeedbackConnectionMode(false);
      setMessage(t.feedbackConfigureRequired);
      return;
    }
    if (!problem.valid) {
      showConnectionWarning(problem);
      return;
    }
    const sourceNode = nodesRef.current.find((node) => node.id === conn.source);
    if (sourceNode?.data?.kind !== "condition") {
      commitConnection(conn);
      return;
    }
    const gateType = conditionGateType(sourceNode, edgesRef.current.filter((edge) => edge.source === conn.source && !isFeedbackEdge(edge)));
    if (gateType === "ifElse") {
      setPendingConnection({ connection: conn, available: problem.available ?? [] });
      return;
    }
    commitConnection(conn, gateType);
  }, [commitConnection, feedbackConnectionMode, showConnectionWarning, t.feedbackConfigureRequired]);
  const onConnectionRejected = (0, import_react3.useCallback)((conn) => {
    const feedback = feedbackConnectionMode || conn.source === conn.target;
    const candidate = feedback ? { ...conn, feedback: { maxIterations: 3, exitCondition: "" } } : conn;
    showConnectionWarning(connectionProblem(nodesRef.current, edgesRef.current, candidate));
  }, [feedbackConnectionMode, showConnectionWarning]);
  const onReconnect = (0, import_react3.useCallback)((oldEdge, connectionParams) => {
    rememberGraph();
    markCanvasTopologyEdit();
    setEdges((items) => reconnectFlowEdge(oldEdge, connectionParams, items).map((edge) => edge.id === oldEdge.id ? {
      ...edge,
      label: branchDisplayLabel(gateBranchForEdge(connectionParams), t),
      autoLogicLabel: true
    } : edge));
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, setEdges, t]);
  const isValidConnection = (0, import_react3.useCallback)((connectionParams) => {
    const feedback = feedbackConnectionMode || connectionParams.source === connectionParams.target;
    const candidate = feedback ? { ...connectionParams, feedback: { maxIterations: 3, exitCondition: "" } } : connectionParams;
    return connectionProblem(nodesRef.current, edgesRef.current, candidate).valid;
  }, [feedbackConnectionMode]);
  const moveNode = (0, import_react3.useCallback)((id, position) => {
    setNodes((items) => items.map((node) => node.id === id ? { ...node, position } : node));
    try {
      const key = `deepseek-flow:positions:${currentIdRef.current}`;
      const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
      stored[id] = position;
      localStorage.setItem(key, JSON.stringify(stored));
    } catch {
    }
  }, []);
  const createNode = (kind, gateType = null) => {
    rememberGraph();
    markCanvasTopologyEdit();
    const id = `${kind}-${Math.random().toString(36).slice(2, 7)}`;
    const center = flowInstance?.screenCenter?.() ?? { x: 160, y: 120 };
    const cascade = nodes.length % 4;
    const label = text("en").nodeKind[kind] ?? kind;
    const node = {
      id,
      type: "flow",
      position: { x: center.x + cascade * 26, y: center.y + cascade * 26 },
      data: {
        kind,
        label,
        ...kind === "condition" ? { gateType: normalizeGateType(gateType) } : {},
        ...kind === "agent" || kind === "mapAgent" ? { prompt: stepPrompt(label, kind) } : { instructions: stepPrompt(label, kind) }
      }
    };
    const nextNodes = [...nodesRef.current, node];
    nodesRef.current = nextNodes;
    setNodes(nextNodes);
    setSelected(id);
    setSelectedEdge(null);
    setActiveDoc(id);
    openEditor();
    ++documentRevisionRef.current;
    setDirty(true);
  };
  const addNode = (kind) => {
    if (kind === "condition") {
      setGatePickerOpen(true);
      return;
    }
    createNode(kind);
  };
  const patchSelected = (patch) => {
    const topologyKeys = ["label", "gateType", "predicate", "inputPredicates", "order"];
    const changesTopology = Object.keys(patch).some((key) => topologyKeys.includes(key));
    if (changesTopology) markCanvasTopologyEdit();
    const nextNodes = nodes.map((node) => node.id === selected ? { ...node, data: { ...node.data, ...patch } } : node);
    setNodes(nextNodes);
    nodesRef.current = nextNodes;
    setDirty(true);
    if (changesTopology) {
      ++documentRevisionRef.current;
    } else {
      scheduleDocumentSave(currentFlow, nextNodes, edges);
    }
  };
  const patchGateType = (gateType) => {
    if (!selectedNode || selectedNode.data.kind !== "condition") return;
    if (edgesRef.current.some((edge) => edge.source === selectedNode.id && edge.feedback === void 0)) {
      showConnectionWarning(t.gateChangeBlocked);
      return;
    }
    patchSelected({ gateType: normalizeGateType(gateType) });
  };
  const patchDoc = (rel) => {
    if (!currentFlow || !selected) return;
    const docs = { ...currentFlow.docs ?? {} };
    if (rel && rel.trim()) docs[selected] = rel.trim();
    else delete docs[selected];
    const nextFlow = { ...currentFlow, docs };
    setFlows((items) => items.map((flow) => flow.id === currentId ? nextFlow : flow));
    setNodes((items) => items.map((node) => node.id === selected ? { ...node, data: { ...node.data, docPath: docs[selected] ?? "" } } : node));
    setDirty(true);
    scheduleDocumentSave(nextFlow, nodes.map((node) => node.id === selected ? { ...node, data: { ...node.data, docPath: docs[selected] ?? "" } } : node), edges);
  };
  const patchWorkflowContent = (value) => {
    if (!currentFlow) return;
    const nextFlow = { ...currentFlow, workflowContent: value };
    setFlows((items) => items.map((flow) => flow.id === currentId ? nextFlow : flow));
    setDirty(true);
    scheduleDocumentSave(nextFlow, nodes, edges);
  };
  const removeSelected = () => {
    if (selected === null) return;
    rememberGraph();
    markCanvasTopologyEdit();
    setNodes((nds) => nds.filter((n) => n.id !== selected));
    setEdges((eds) => eds.filter((e2) => e2.source !== selected && e2.target !== selected));
    setFlows((items) => items.map((flow) => {
      if (flow.id !== currentId) return flow;
      const docs = { ...flow.docs ?? {} };
      delete docs[selected];
      return { ...flow, docs };
    }));
    setSelected(null);
    setActiveDoc("workflow");
    ++documentRevisionRef.current;
    setDirty(true);
  };
  const removeSelectedEdge = (0, import_react3.useCallback)(() => {
    if (!selectedEdge) return;
    rememberGraph();
    markCanvasTopologyEdit();
    setEdges((items) => items.filter((edge) => edge.id !== selectedEdge));
    setSelectedEdge(null);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, selectedEdge, setEdges]);
  const patchSelectedEdgeFeedback = (0, import_react3.useCallback)((patch) => {
    if (!selectedEdge) return;
    rememberGraph();
    markCanvasTopologyEdit();
    const nextEdges = edgesRef.current.map((edge) => {
      if (edge.id !== selectedEdge) return edge;
      const { sourceHandle, targetHandle, label, autoLogicLabel, ...feedbackEdge } = edge;
      return {
        ...feedbackEdge,
        feedback: {
          ...edge.feedback ?? { maxIterations: 3, exitCondition: "" },
          ...patch
        }
      };
    });
    edgesRef.current = nextEdges;
    setEdges(nextEdges);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, selectedEdge, setEdges]);
  const clearSelectedEdgeFeedback = (0, import_react3.useCallback)(() => {
    if (!selectedEdge) return;
    rememberGraph();
    markCanvasTopologyEdit();
    const nextEdges = edgesRef.current.map((edge) => {
      if (edge.id !== selectedEdge) return edge;
      const { feedback, ...ordinary } = edge;
      return ordinary;
    });
    edgesRef.current = nextEdges;
    setEdges(nextEdges);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, selectedEdge, setEdges]);
  const tidyGraph = (0, import_react3.useCallback)(() => {
    if (nodesRef.current.length === 0) return;
    rememberGraph();
    const next = layoutNodes(nodesRef.current, edgesRef.current);
    setNodes(next);
    nodesRef.current = next;
    ++documentRevisionRef.current;
    setDirty(true);
    setTimeout(() => flowInstance?.fitView?.({ padding: 0.2, duration: 250 }), 0);
  }, [flowInstance, rememberGraph, setNodes]);
  const save = async () => {
    if (currentId === null) return false;
    if (topologyDirty || !persistedFlowRef.current) {
      setTopologyApplyConfirm(true);
      setMessage(t.topologyPending);
      return false;
    }
    if (documentTimerRef.current) clearTimeout(documentTimerRef.current);
    documentTimerRef.current = null;
    ++documentRevisionRef.current;
    setMessage(t.saving);
    try {
      await persistDocumentSnapshot(currentFlow, nodes, edges);
      setDirty(false);
      setMessage(t.saved);
      return true;
    } catch (error) {
      setMessage(String(error));
      return false;
    }
  };
  const onImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const incoming = portableFlow(JSON.parse(await file.text()));
      const existing = flows.find((candidate) => candidate.id === incoming.id) ?? null;
      const flow = { ...existing, ...incoming };
      const importedNodes = flowToCanvasNodes(flow);
      const importedEdges = flowToCanvasEdges(flow.edges, t);
      markCanvasTopologyEdit();
      currentIdRef.current = flow.id;
      setCurrentId(flow.id);
      setFlows((fs) => [flow, ...fs.filter((f) => f.id !== flow.id)]);
      persistedFlowRef.current = existing;
      if (existing) persistedRevisionRef.current.set(flow.id, Number(existing.revision) || 0);
      else persistedRevisionRef.current.delete(flow.id);
      setPersistedTopologySignature(topologySignature(existing ?? {
        ...flow,
        nodes: [],
        edges: [],
        inputs: [],
        outputs: []
      }));
      setNodes(importedNodes);
      setEdges(importedEdges);
      setSelected(null);
      setSelectedEdge(null);
      setActiveDoc("workflow");
      setDirty(true);
      setTopologyApplyConfirm(false);
      setMessage(t.importOk + flow.name);
    } catch (error) {
      setMessage(t.invalidJson + String(error));
    }
    event.target.value = "";
  };
  const exportJson = () => {
    if (currentId === null || currentFlow === null) return;
    const flow = portableFlow(serializeFlow(currentFlow, nodes, edges));
    download(JSON.stringify(flow, null, 2), `${flow.id}.json`, "application/json");
    setMessage(t.exportOk);
  };
  const deleteCurrentFlow = async () => {
    if (!currentFlow || deleteFlowBusy) return;
    setDeleteFlowBusy(true);
    try {
      await remoteCall(connection, "dflow/delete", {
        sessionId,
        id: currentFlow.id,
        ...currentFlow.sessionId ? {} : { shared: true }
      });
      if (documentTimerRef.current) {
        clearTimeout(documentTimerRef.current);
        documentTimerRef.current = null;
      }
      pendingDocumentSnapshotRef.current = null;
      draftSavedRef.current = false;
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: currentFlow.id }).catch(() => {
      });
      ++documentRevisionRef.current;
      setMessage(t.deleteFlowDone + String(currentFlow.name));
      setDeleteFlowConfirm(false);
      await loadFlows();
      remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: null } }).catch(() => {
      });
    } catch (error) {
      setMessage(t.deleteFlowFailed + String(error));
    } finally {
      setDeleteFlowBusy(false);
    }
  };
  const assistantTarget = activeDoc === "workflow" ? "workflow" : activeDoc;
  const assistantDocLabel = assistantTarget === "workflow" ? currentFlow?.workflowDoc ?? "WORKFLOW.md" : currentFlow?.docs?.[assistantTarget] ?? `${assistantTarget}/STEP.md`;
  const selectedReview = reviewKey(currentId, assistantTarget);
  const assistantTargetRef = import_react3.default.useRef(assistantTarget);
  (0, import_react3.useEffect)(() => {
    assistantTargetRef.current = assistantTarget;
  }, [assistantTarget]);
  (0, import_react3.useEffect)(() => {
    setDocPathDraft(null);
  }, [selected, currentId]);
  (0, import_react3.useEffect)(() => {
    flushDocumentsRef.current = () => {
      const pending = pendingDocumentSnapshotRef.current;
      if (pending) persistDocumentSnapshot(pending.flowSnapshot, pending.nodeSnapshot, pending.edgeSnapshot).catch(() => {
      });
    };
  }, [persistDocumentSnapshot]);
  (0, import_react3.useEffect)(() => {
    setValidationResult(currentId ? validationStoreRef.current.get(currentId) ?? null : null);
    setFindingFilter(null);
  }, [currentId]);
  (0, import_react3.useEffect)(() => {
    if (!currentId || !dirty && !topologyDirty || topologyApplyBusy) return void 0;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    const flowId = currentId;
    const savedAtBase = persistedRevisionRef.current.get(flowId);
    draftTimerRef.current = setTimeout(() => {
      draftTimerRef.current = null;
      const draft = {
        nodes: nodesRef.current,
        edges: edgesRef.current,
        activeDoc,
        canvasEdited: canvasTopologyEditedRef.current,
        baseRevision: savedAtBase
      };
      const payload = JSON.stringify(draft);
      if (payload === lastDraftPayloadRef.current) return;
      lastDraftPayloadRef.current = payload;
      draftSavedRef.current = true;
      remoteCall(connection, "dflow/draftSave", { sessionId, flowId, draft }).catch(() => {
      });
    }, 800);
    return () => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [activeDoc, connection, currentId, dirty, nodes, edges, sessionId, topologyApplyBusy, topologyDirty]);
  (0, import_react3.useEffect)(() => {
    if (!currentId || dirty || topologyDirty || topologyApplyBusy || !draftSavedRef.current) return;
    draftSavedRef.current = false;
    lastDraftPayloadRef.current = null;
    remoteCall(connection, "dflow/draftClear", { sessionId, flowId: currentId }).catch(() => {
    });
  }, [connection, currentId, dirty, sessionId, topologyApplyBusy, topologyDirty]);
  (0, import_react3.useEffect)(() => {
    const proposal = proposalStoreRef.current.get(selectedReview);
    if (proposal && typeof proposal.suggestedContent === "string") {
      setOptimizationProposal(proposal);
      setAssistantDraft(proposal.suggestedContent);
    } else {
      setOptimizationProposal(null);
      setAssistantDraft("");
    }
  }, [selectedReview]);
  const contentForDocument = (target) => {
    if (target === "workflow") return String(currentFlow?.workflowContent ?? "");
    const node = nodes.find((candidate) => candidate.id === target);
    return String(node?.data?.prompt ?? node?.data?.instructions ?? "");
  };
  const pollAssist = (agentRequestId, onDone) => {
    const startedAt = Date.now();
    let failures = 0;
    const timer = setInterval(async () => {
      const expired = Date.now() - startedAt > 20 * 6e4;
      try {
        const entries = await remoteCall(connection, "dflow/assistHistory", {
          sessionId,
          key: `${sessionId}:${agentRequestId}`
        });
        const entry = Array.isArray(entries) ? entries[0] : null;
        if (!entry || entry.status === "running") {
          if (expired) {
            clearInterval(timer);
            onDone({ status: "error", error: "result polling timed out" });
          }
          return;
        }
        clearInterval(timer);
        onDone(entry);
      } catch {
        if (++failures >= 10 || expired) {
          clearInterval(timer);
          onDone({ status: "error", error: "result polling failed repeatedly" });
        }
      }
    }, 3e3);
    return () => clearInterval(timer);
  };
  const trackPoll = (requestId, onDone) => {
    const token = { cancel: null };
    token.cancel = pollAssist(requestId, (entry) => {
      pollsRef.current.delete(token.cancel);
      onDone(entry);
    });
    pollsRef.current.add(token.cancel);
  };
  const applyTopologyChanges = async () => {
    if (!currentFlow || !currentDraftFlow || topologyApplyBusy) return;
    setTopologyApplyConfirm(false);
    setTopologyApplyBusy(true);
    setMessage(t.topologyApplying);
    const requestId = newRequestId();
    try {
      const latestItems = await remoteCall(connection, "dflow/list", { sessionId });
      const latestFlow = (Array.isArray(latestItems) ? latestItems : []).find((item) => item.id === currentFlow.id);
      const localBase = persistedFlowRef.current;
      let editBase = currentFlow;
      if (latestFlow && localBase && (Number(latestFlow.revision) || 0) > (persistedRevisionRef.current.get(currentFlow.id) ?? 0)) {
        const liveDraft = serializeFlow(localBase, nodesRef.current, edgesRef.current);
        const decision = topologySyncDecision(localBase, liveDraft, latestFlow);
        if (pendingDocumentSnapshotRef.current) throw new Error(t.documentSessionConflict);
        if (decision === "conflict") throw new Error(t.topologySessionConflict);
        setFlows(latestItems);
        if (decision === "already-persisted" || decision === "remote-advanced-clean") {
          showFlow(latestFlow, { resetDocument: false });
          setTopologyApplyBusy(false);
          setDirty(false);
          setMessage(decision === "already-persisted" ? t.topologyAlreadyPersisted : t.topologySessionSynced);
          return;
        }
        editBase = latestFlow;
        nodesRef.current = refreshCanvasDocuments(nodesRef.current, latestFlow);
        setNodes(nodesRef.current);
        persistedFlowRef.current = latestFlow;
        persistedRevisionRef.current.set(latestFlow.id, Number(latestFlow.revision) || 0);
        setPersistedTopologySignature(topologySignature(latestFlow));
      }
      if (documentTimerRef.current) clearTimeout(documentTimerRef.current);
      documentTimerRef.current = null;
      if (persistedFlowRef.current) {
        await persistDocumentSnapshot(editBase, nodesRef.current, edgesRef.current);
      } else {
        await documentWriteChainRef.current.catch(() => {
        });
      }
      const draftFlow = serializeFlow(editBase, nodesRef.current, edgesRef.current);
      const submittedSignature = topologySignature(draftFlow);
      const baseFlow = persistedFlowRef.current ?? {
        ...draftFlow,
        nodes: [],
        edges: [],
        inputs: [],
        outputs: []
      };
      const accepted = await remoteCall(connection, "dflow/topologyApply", {
        request: {
          sessionId,
          requestId,
          draftFlow,
          baseTopology: topologyProjection(baseFlow),
          ...assistModel ? { model: assistModel, ...assistProvider ? { provider: assistProvider } : {} } : {},
          ...assistEffort ? { reasoningEffort: assistEffort } : {}
        }
      });
      if (!accepted?.accepted) {
        setTopologyApplyBusy(false);
        if (accepted?.flow) {
          const saved = accepted.flow;
          setFlows((items) => items.some((item) => item.id === saved.id) ? items.map((item) => item.id === saved.id ? { ...item, ...saved } : item) : [saved, ...items]);
          showFlow(saved, { resetDocument: false });
          remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: saved.id } }).catch(() => {
          });
        }
        setDirty(false);
        setMessage(accepted?.alreadyPersisted ? t.topologyAlreadyPersisted : t.topologyNoChanges);
        return;
      }
      if (topologyPollRef.current) pollsRef.current.delete(topologyPollRef.current);
      topologyPollRef.current?.();
      topologyPollRef.current = pollAssist(requestId, (entry) => {
        pollsRef.current.delete(topologyPollRef.current);
        topologyPollRef.current = null;
        setTopologyApplyBusy(false);
        if (entry.status !== "done" || !entry.result?.flow) {
          setMessage(t.topologyApplyFailed + String(entry.error ?? ""));
          return;
        }
        const saved = entry.result.flow;
        persistedFlowRef.current = saved;
        persistedRevisionRef.current.set(saved.id, Number(saved.revision) || 0);
        setPersistedTopologySignature(topologySignature(saved));
        setFlows((items) => items.map((item) => item.id === saved.id ? { ...item, ...saved } : item));
        remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: saved.id } }).catch(() => {
        });
        const liveFlow = serializeFlow(
          currentIdRef.current === saved.id ? flows.find((item) => item.id === saved.id) ?? saved : saved,
          nodesRef.current,
          edgesRef.current
        );
        if (currentIdRef.current === saved.id && topologySignature(liveFlow) === submittedSignature) {
          showFlow(saved, { resetDocument: false });
          setDirty(false);
          setMessage(entry.result.summary ? `${t.topologyApplied}\uFF1A${entry.result.summary}` : t.topologyApplied);
        } else if (currentIdRef.current === saved.id) {
          setDirty(true);
          setMessage(t.topologyAppliedWithNewDraft);
        }
      });
      pollsRef.current.add(topologyPollRef.current);
    } catch (error) {
      setTopologyApplyBusy(false);
      setMessage(t.topologyApplyFailed + String(error));
    }
  };
  const runLogicValidation = async () => {
    if (!currentFlow) return;
    const requestId = newRequestId();
    const flow = serializeFlow(currentFlow, nodes, edges);
    const flowId = flow.id;
    activeAssistRef.current = { requestId, mode: "logic", cancelled: false };
    setAssistantOpen(true);
    setAssistantBusy("logic");
    try {
      const accepted = await remoteCall(connection, "dflow/assist", {
        request: { sessionId, requestId, flow, mode: "logic", ...assistModel ? { model: assistModel, ...assistProvider ? { provider: assistProvider } : {} } : {}, ...assistEffort ? { reasoningEffort: assistEffort } : {} }
      });
      if (!accepted?.accepted) throw new Error("assist not accepted");
      trackPoll(requestId, (result) => finishValidation(flowId, requestId, result));
    } catch (error) {
      if (activeAssistRef.current?.requestId === requestId) {
        activeAssistRef.current = null;
        setAssistantBusy(null);
        setMessage(t.assistantFailed + String(error));
      }
    }
  };
  function finishValidation(flowId, requestId, entry) {
    const visible = flowId === currentIdRef.current;
    if (entry.status === "done" && entry.result) {
      validationStoreRef.current.set(flowId, entry.result);
      if (visible) {
        setValidationResult(entry.result);
        setFindingFilter(null);
        setMessage(t.validationComplete);
      }
    } else if (visible) {
      setMessage(entry.status === "cancelled" ? t.assistantCancelled : t.assistantFailed + String(entry.error ?? ""));
    }
    if (activeAssistRef.current?.requestId === requestId) {
      activeAssistRef.current = null;
      setAssistantBusy(null);
    }
  }
  function decided(key, requestId) {
    try {
      return window.localStorage.getItem(`deepseek-flow:decision:${sessionId}:${key}`) === requestId;
    } catch {
      return false;
    }
  }
  function beginReview(key, requestId) {
    pendingReviews.current.set(key, requestId);
    setRunningDocs(new Map(pendingReviews.current));
  }
  function finishReview(flowId, target, requestId, entry) {
    const key = reviewKey(flowId, target);
    if (pendingReviews.current.get(key) !== requestId) return;
    pendingReviews.current.delete(key);
    setRunningDocs(new Map(pendingReviews.current));
    const visible = currentIdRef.current === flowId && assistantTargetRef.current === target;
    if (entry.status === "done" && entry.result) {
      const proposal = { ...entry.result, target, flowId, requestId };
      proposalStoreRef.current.set(key, proposal);
      if (visible) {
        setOptimizationProposal(proposal);
        setAssistantDraft(proposal.suggestedContent);
      }
    } else if (visible) {
      setMessage(entry.status === "cancelled" ? t.assistantCancelled : t.assistantFailed + String(entry.error ?? ""));
    }
  }
  const runDocumentOptimization = async () => {
    if (!currentFlow) return;
    const requestId = newRequestId();
    const target = assistantTarget;
    const flow = serializeFlow(currentFlow, nodes, edges);
    const flowId = flow.id;
    beginReview(selectedReview, requestId);
    setAssistantOpen(true);
    try {
      const accepted = await remoteCall(connection, "dflow/assist", {
        request: { sessionId, requestId, flow, mode: "optimize", target, instruction: assistantInstruction, ...assistModel ? { model: assistModel, ...assistProvider ? { provider: assistProvider } : {} } : {}, ...assistEffort ? { reasoningEffort: assistEffort } : {} }
      });
      if (!accepted?.accepted) throw new Error("assist not accepted");
      trackPoll(requestId, (entry) => finishReview(flowId, target, requestId, entry));
    } catch (error) {
      finishReview(flowId, target, requestId, { status: "error", error });
    }
  };
  const cancelOptimizeFor = async (target) => {
    const flowId = currentId;
    const requestId = runningDocs.get(reviewKey(flowId, target));
    if (!requestId) return;
    await remoteCall(connection, "dflow/assistCancel", { request: { sessionId, requestId } }).catch(() => {
    });
    finishReview(flowId, target, requestId, { status: "cancelled" });
  };
  const cancelAssistant = async () => {
    const active = activeAssistRef.current;
    if (!active) return;
    active.cancelled = true;
    setAssistantBusy("cancelling");
    setMessage(t.assistantCancelled);
    try {
      await remoteCall(connection, "dflow/assistCancel", {
        request: { sessionId, requestId: active.requestId }
      });
    } catch (error) {
      if (activeAssistRef.current?.requestId === active.requestId) setMessage(t.assistantFailed + String(error));
    }
  };
  const closeProposal = () => {
    if (optimizationProposal?.requestId) keepLayout(`deepseek-flow:decision:${sessionId}:${selectedReview}`, optimizationProposal.requestId);
    proposalStoreRef.current.delete(selectedReview);
    setOptimizationProposal(null);
    setAssistantDraft("");
  };
  const discardOptimization = () => {
    closeProposal();
    setMessage(t.discardedSuggestion);
  };
  const acceptOptimization = () => {
    const target = optimizationProposal?.target;
    if (!target || !assistantDraft || !currentFlow || optimizationProposal.flowId !== currentId || target !== assistantTarget) return;
    if (contentForDocument(target) !== String(optimizationProposal.originalContent ?? "")) {
      setMessage(t.staleSuggestion);
      return;
    }
    if (target === "workflow") {
      patchWorkflowContent(assistantDraft);
    } else {
      const targetNode = nodes.find((node) => node.id === target);
      if (!targetNode) return;
      const key = targetNode.data.kind === "agent" || targetNode.data.kind === "mapAgent" ? "prompt" : "instructions";
      const nextNodes = nodes.map((node) => node.id === target ? { ...node, data: { ...node.data, [key]: assistantDraft } } : node);
      setNodes(nextNodes);
      setDirty(true);
      scheduleDocumentSave(currentFlow, nextNodes, edges);
    }
    closeProposal();
    setMessage(t.acceptedSuggestion);
  };
  const focusFinding = (finding) => {
    openEditor();
    const documentId = finding.documentId ?? finding.nodeId ?? "workflow";
    if (documentId === "workflow") setActiveDoc("workflow");
    else if (nodes.some((node) => node.id === documentId)) setActiveDoc(documentId);
    if (finding.nodeId && nodes.some((node) => node.id === finding.nodeId)) {
      setSelected(finding.nodeId);
      setSelectedEdge(null);
      flowInstance?.focusNode?.(finding.nodeId, { duration: 720 });
    } else if (finding.edgeId && edges.some((edge) => edge.id === finding.edgeId)) {
      setSelected(null);
      setSelectedEdge(finding.edgeId);
    }
  };
  (0, import_react3.useEffect)(() => {
    const onKeyDown = (event) => {
      if (hubOpen) return;
      if (event.target?.closest?.("dialog")) return;
      const tag = event.target?.tagName?.toLowerCase();
      const editingText = tag === "input" || tag === "textarea" || tag === "select" || event.target?.isContentEditable;
      const command = event.metaKey || event.ctrlKey;
      if (command && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
        return;
      }
      if (!editingText && command && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redoGraph();
        else undoGraph();
        return;
      }
      if (!editingText && (event.key === "Delete" || event.key === "Backspace")) {
        if (selectedEdge) {
          event.preventDefault();
          removeSelectedEdge();
        } else if (selected) {
          event.preventDefault();
          removeSelected();
        }
        return;
      }
      if (!editingText && event.key === "Escape") {
        if (assistMenuOpen) {
          setAssistMenuOpen(false);
          return;
        }
        if (connectionWarning) {
          setConnectionWarning(null);
          return;
        }
        if (pendingConnection) {
          setPendingConnection(null);
          return;
        }
        if (gatePickerOpen) {
          setGatePickerOpen(false);
          return;
        }
        if (cancelConfirm) {
          setCancelConfirm(null);
          return;
        }
        if (deleteFlowConfirm && !deleteFlowBusy) {
          setDeleteFlowConfirm(false);
          return;
        }
        if (switchFlowTarget) {
          setSwitchFlowTarget(null);
          return;
        }
        if (topologyApplyConfirm && !topologyApplyBusy) {
          setTopologyApplyConfirm(false);
          return;
        }
        setSelected(null);
        setSelectedEdge(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assistMenuOpen, cancelConfirm, connectionWarning, deleteFlowBusy, deleteFlowConfirm, gatePickerOpen, hubOpen, pendingConnection, redoGraph, removeSelectedEdge, save, selected, selectedEdge, switchFlowTarget, topologyApplyBusy, topologyApplyConfirm, undoGraph]);
  const addBar = import_react3.default.createElement(
    "div",
    { className: "df-addbar" },
    import_react3.default.createElement("span", { className: "df-node__kind", style: { alignSelf: "center", color: "var(--df-ink-2)" } }, t.addNode),
    import_react3.default.createElement("button", {
      className: `df-btn${feedbackConnectionMode ? " is-primary" : ""}`,
      title: t.feedbackConnect,
      "aria-pressed": feedbackConnectionMode,
      onClick: () => setFeedbackConnectionMode((value) => !value)
    }, t.feedbackConnect),
    ["input", "agent", "mapAgent", "condition", "merge", "output"].map(
      (kind) => import_react3.default.createElement("button", { key: kind, className: "df-btn", onClick: () => addNode(kind) }, t.nodeKind[kind])
    ),
    import_react3.default.createElement("span", { className: "df-connect-hint" }, t.connectHint)
  );
  const flowGroups = (0, import_react3.useMemo)(() => {
    const groups = /* @__PURE__ */ new Map();
    const keyOf = (entry) => entry.ownerSessionId === null ? "__shared__" : entry.ownerSessionId === sessionId ? "__current__" : entry.ownerSessionId;
    const order = [];
    const catalog = currentFlow && !allFlows.some((entry) => entry.id === currentId) ? [{ id: currentId, ownerSessionId: sessionId, name: currentFlow.name ?? currentId }, ...allFlows] : allFlows;
    for (const entry of catalog) {
      const key = keyOf(entry);
      if (!groups.has(key)) {
        groups.set(key, []);
        order.push(key);
      }
      groups.get(key).push(entry);
    }
    order.sort((a, b) => {
      const rank = (key) => key === "__current__" ? 0 : key === "__shared__" ? 2 : 1;
      return rank(a) - rank(b);
    });
    return order.map((key) => ({ key, entries: groups.get(key) }));
  }, [allFlows, sessionId, currentId, currentFlow]);
  const applyResidentChoice = async (enabled) => {
    if (residentBusy) return;
    setResidentBusy(true);
    try {
      const response = await remoteCall(connection, "dflow/setResident", { request: { enabled } });
      const next = typeof response?.enabled === "boolean" ? response.enabled : enabled;
      setResident(next);
      setResidentPromptOpen(false);
      setMessage(next ? t.residentEnabledMessage : t.residentDisabledMessage);
    } catch (error) {
      setMessage(`${t.residentToggleLabel}: ${String(error?.message ?? error)}`);
    } finally {
      setResidentBusy(false);
    }
  };
  const openEditor = () => {
    if (studioWidth < 900) {
      setCompactDocs(false);
      setCompactInspector(true);
    }
  };
  const hubCall = (0, import_react3.useCallback)((endpoint, request) => remoteCall(connection, `dflow/${endpoint}`, { request }), [connection]);
  const hubUploadFlows = (0, import_react3.useMemo)(() => flows.filter((flow) => flow.sessionId === sessionId), [flows, sessionId]);
  const handleHubInstalled = async (installedFlow) => {
    if (!installedFlow?.id) return;
    const items = await remoteCall(connection, "dflow/list", { sessionId }).catch(() => null);
    if (Array.isArray(items)) {
      setFlows(items);
      flowMetaSnapshotRef.current = flowMetaSnapshot(items);
    }
    const history = await remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => null);
    if (Array.isArray(history)) setAllFlows(history);
    const fresh = (Array.isArray(items) ? items.find((item) => item.id === installedFlow.id) : null) ?? installedFlow;
    if (installedFlow.id === currentIdRef.current) {
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: installedFlow.id }).catch(() => {
      });
      showFlow(fresh);
      setDirty(false);
      setMessage(t.saved);
      return;
    }
    await selectFlow(installedFlow.id);
  };
  const changeHubView = (next) => {
    if (next) setHubMounted(true);
    setHubOpen(next);
  };
  const studioToolbar = import_react3.default.createElement(
    "div",
    { className: "df-toolbar" },
    import_react3.default.createElement(
      "details",
      {
        className: "df-file-menu",
        onBlur: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        },
        onKeyDown: (event) => {
          if (event.key !== "Escape") return;
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
          event.stopPropagation();
        }
      },
      import_react3.default.createElement("summary", { className: "df-btn", "data-df-action": "file-menu" }, t.fileMenu),
      import_react3.default.createElement(
        "div",
        {
          className: "df-file-actions",
          onClick: (event) => {
            if (event.target.closest("button")) event.currentTarget.parentElement.open = false;
          }
        },
        import_react3.default.createElement("button", { className: "df-btn is-ghost", "data-df-action": "import-json", onClick: () => fileRef.current?.click() }, t.importLabel),
        import_react3.default.createElement("input", { ref: fileRef, type: "file", accept: ".json,application/json", className: "df-import-hidden", onChange: onImportFile }),
        import_react3.default.createElement("button", { className: "df-btn is-ghost", "data-df-action": "export-json", onClick: exportJson, disabled: currentId === null }, t.exportLabel),
        import_react3.default.createElement("button", {
          className: "df-btn is-ghost",
          "data-df-action": "delete-flow",
          title: t.deleteFlowLabel,
          "aria-label": t.deleteFlowLabel,
          style: { color: "var(--df-err)" },
          disabled: !persistedFlowRef.current || topologyApplyBusy,
          onClick: () => setDeleteFlowConfirm(true)
        }, t.deleteFlowLabel)
      )
    ),
    import_react3.default.createElement(
      "label",
      null,
      import_react3.default.createElement(
        "select",
        {
          "aria-label": t.flow,
          value: currentId ?? "",
          onChange: (e2) => selectFlow(e2.target.value),
          "data-df-role": "flow-switcher",
          title: t.flowSwitcherTitle
        },
        import_react3.default.createElement(
          "option",
          { value: "", disabled: true },
          allFlows.length === 0 ? t.flowSwitcherEmpty : t.flowSwitcherPlaceholder
        ),
        flowGroups.map((group) => import_react3.default.createElement(
          "optgroup",
          {
            key: group.key,
            label: group.key === "__current__" ? t.flowGroupCurrent : group.key === "__shared__" ? t.flowGroupShared : t.flowGroupHistory
          },
          group.entries.map((entry) => {
            const owned = entry.ownerSessionId === sessionId;
            const shared = entry.ownerSessionId === null && !owned;
            return import_react3.default.createElement(
              "option",
              { key: entry.id, value: entry.id },
              `${entry.skillDisplayName ?? entry.name}${owned || shared ? "" : ` (${t.shared})`}`
            );
          })
        ))
      )
    ),
    import_react3.default.createElement(
      "button",
      {
        type: "button",
        role: "switch",
        "aria-checked": resident === true,
        "aria-label": t.residentToggleLabel,
        "data-df-action": "resident-toggle",
        className: `df-btn df-resident-toggle${resident === true ? " is-on" : ""}`,
        title: t.residentToggleTitle,
        disabled: residentBusy || resident === void 0,
        onClick: () => {
          if (resident === null) setResidentPromptOpen(true);
          else applyResidentChoice(resident !== true);
        }
      },
      import_react3.default.createElement("span", { className: "df-resident-toggle__dot", "aria-hidden": "true" }),
      import_react3.default.createElement(
        "span",
        null,
        studioWidth < 900 ? t.residentShort : `${t.residentToggleLabel} \xB7 ${resident === true ? t.residentOn : resident === false ? t.residentOff : t.residentUndecided}`
      )
    ),
    studioWidth < 980 && import_react3.default.createElement("button", {
      className: "df-btn",
      "aria-pressed": documentsOpen,
      onClick: () => {
        if (studioWidth < 900) setCompactInspector(false);
        setDocumentsOpen((value) => !value);
      }
    }, t.documentsShort),
    studioWidth < 900 && import_react3.default.createElement("button", {
      className: "df-btn",
      "aria-pressed": inspectorOpen,
      onClick: () => {
        setCompactDocs(false);
        setInspectorOpen((value) => !value);
      }
    }, t.editorPanel),
    import_react3.default.createElement(HubViewSwitch, {
      language,
      active: false,
      busy: false,
      compact: studioWidth < 900,
      onChange: changeHubView
    }),
    import_react3.default.createElement("span", { className: "df-toolbar__spacer" }),
    import_react3.default.createElement("button", { className: "df-btn df-iconbtn is-ghost", title: `${t.undo} \xB7 Ctrl/Cmd+Z`, "aria-label": t.undo, onClick: undoGraph }, "\u21B6"),
    import_react3.default.createElement("button", { className: "df-btn df-iconbtn is-ghost", title: `${t.redo} \xB7 Ctrl/Cmd+Shift+Z`, "aria-label": t.redo, onClick: redoGraph }, "\u21B7"),
    import_react3.default.createElement("button", { className: "df-btn is-ghost", title: t.tidy, onClick: tidyGraph, disabled: nodes.length === 0 }, t.tidy),
    import_react3.default.createElement("button", {
      type: "button",
      className: "df-btn is-ghost",
      "data-df-action": "show-versions",
      disabled: !currentFlow?.sessionId || dirty || topologyDirty || topologyApplyBusy,
      onClick: () => setHistoryBase(currentFlow)
    }, currentFlow ? `${t.versions} \xB7 r${currentFlow.revision ?? 0}` : t.versions),
    import_react3.default.createElement("button", { className: "df-btn is-primary", "data-df-action": "save-flow", onClick: save, disabled: currentId === null || !dirty }, t.save)
  );
  const toolbar = hubOpen ? import_react3.default.createElement(
    "div",
    { className: "df-toolbar df-toolbar--hub" },
    import_react3.default.createElement("span", { className: "df-toolbar__brand" }, "DeepSeek Flow"),
    import_react3.default.createElement("span", { className: "df-toolbar__spacer" }),
    import_react3.default.createElement(HubViewSwitch, {
      language,
      active: true,
      busy: hubBusy,
      compact: studioWidth < 900,
      onChange: changeHubView
    })
  ) : studioToolbar;
  const chooseDocument = (id) => {
    openEditor();
    setActiveDoc(id);
    setSelected(id === "workflow" ? null : id);
    setSelectedEdge(null);
    if (id === "workflow") flowInstance?.fitView?.({ padding: 0.18, duration: 680 });
    else flowInstance?.focusNode?.(id, { duration: 720 });
  };
  const documentRail = import_react3.default.createElement(
    "aside",
    { className: `df-docrail${documentsOpen ? "" : " is-collapsed"}` },
    import_react3.default.createElement(
      "div",
      { className: "df-docrail__head" },
      import_react3.default.createElement("div", { className: "df-docrail__title" }, t.documents),
      import_react3.default.createElement("div", { className: "df-docrail__note" }, t.documentFirstNote)
    ),
    documentsOpen && import_react3.default.createElement(
      "div",
      { className: "df-docrail__list" },
      import_react3.default.createElement("div", { className: "df-docgroup" }, t.workflowDoc),
      import_react3.default.createElement(
        "button",
        {
          className: `df-docitem${activeDoc === "workflow" ? " is-active" : ""}`,
          onClick: () => chooseDocument("workflow")
        },
        import_react3.default.createElement("span", { className: "df-docitem__icon" }, "MD"),
        import_react3.default.createElement(
          "span",
          null,
          import_react3.default.createElement("span", { className: "df-docitem__label" }, currentFlow?.workflowDoc ?? "WORKFLOW.md"),
          import_react3.default.createElement("span", { className: "df-docitem__path", title: currentFlow?.docRoot }, currentFlow?.skillName ? `/${currentFlow.skillName}` : t.documentFirst)
        )
      ),
      import_react3.default.createElement("div", { className: "df-docgroup" }, t.stepDocs),
      nodes.map((node, index) => import_react3.default.createElement(
        "button",
        {
          key: node.id,
          className: `df-docitem${activeDoc === node.id ? " is-active" : ""}${liveStepStatus(node.id) === "running" ? " is-run-running" : ""}`,
          "data-run-status": liveStepStatus(node.id) ?? void 0,
          onClick: () => chooseDocument(node.id)
        },
        import_react3.default.createElement("span", { className: "df-docitem__icon" }, String(index + 1).padStart(2, "0")),
        import_react3.default.createElement(
          "span",
          null,
          import_react3.default.createElement("span", { className: "df-docitem__label" }, String(node.data.label ?? node.id)),
          import_react3.default.createElement("span", { className: "df-docitem__path" }, currentFlow?.docs?.[node.id] ?? t.filePath)
        )
      ))
    )
  );
  const inspector = import_react3.default.createElement(
    "aside",
    { className: `df-inspector${inspectorOpen ? "" : " is-collapsed"}` },
    import_react3.default.createElement(
      "div",
      { className: "df-inspector__scroll" },
      activeDoc === "workflow" && currentFlow ? [
        import_react3.default.createElement("h3", { key: "title" }, currentFlow.workflowDoc ?? "WORKFLOW.md"),
        import_react3.default.createElement(
          "details",
          { key: "root", className: "df-path-details" },
          import_react3.default.createElement("summary", null, t.docRoot),
          import_react3.default.createElement("span", { className: "df-pathbox__value" }, currentFlow.docRoot ?? t.none)
        ),
        import_react3.default.createElement(
          "label",
          { key: "content", className: "df-master-editor" },
          t.markdownContent,
          import_react3.default.createElement("textarea", {
            className: "df-markdown-editor",
            value: String(currentFlow.workflowContent ?? ""),
            onChange: (event) => patchWorkflowContent(event.target.value),
            spellCheck: false
          })
        )
      ] : selectedFlowEdge ? [
        import_react3.default.createElement("h3", { key: "title" }, t.edgeProperties),
        import_react3.default.createElement(
          "div",
          { key: "path", className: "df-pathbox" },
          import_react3.default.createElement("span", { className: "df-pathbox__label" }, t.edgeRoute),
          import_react3.default.createElement("span", { className: "df-pathbox__value" }, `${selectedFlowEdge.source} -> ${selectedFlowEdge.target}`)
        ),
        selectedFlowEdge.feedback ? import_react3.default.createElement(
          "div",
          { key: "feedback", className: "df-advanced__content" },
          import_react3.default.createElement("strong", null, t.feedbackLoop),
          import_react3.default.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.feedbackLoopNote),
          import_react3.default.createElement(
            "label",
            null,
            t.feedbackIterations,
            import_react3.default.createElement("input", {
              type: "number",
              min: 1,
              max: 1e3,
              step: 1,
              value: String(selectedFlowEdge.feedback.maxIterations ?? 3),
              onChange: (event) => patchSelectedEdgeFeedback({ maxIterations: Number(event.target.value) })
            })
          ),
          import_react3.default.createElement(
            "label",
            null,
            t.feedbackExitCondition,
            import_react3.default.createElement("textarea", {
              value: String(selectedFlowEdge.feedback.exitCondition ?? ""),
              onChange: (event) => patchSelectedEdgeFeedback({ exitCondition: event.target.value }),
              spellCheck: false
            })
          ),
          selectedFlowEdge.source !== selectedFlowEdge.target && import_react3.default.createElement("button", {
            className: "df-btn is-ghost",
            onClick: clearSelectedEdgeFeedback
          }, t.feedbackMakeOrdinary)
        ) : import_react3.default.createElement(
          "div",
          { key: "ordinary", className: "df-advanced__content" },
          import_react3.default.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.feedbackLoopNote),
          import_react3.default.createElement("button", {
            className: "df-btn",
            onClick: () => patchSelectedEdgeFeedback({ maxIterations: 3, exitCondition: "" })
          }, t.feedbackMake)
        ),
        import_react3.default.createElement("button", { key: "del", className: "df-btn", style: { color: "var(--df-err)" }, onClick: removeSelectedEdge }, t.deleteEdge)
      ] : selectedNode ? [
        import_react3.default.createElement("h3", { key: "title" }, String(selectedNode.data.label ?? selectedNode.id)),
        import_react3.default.createElement(
          "div",
          { key: "path", className: "df-pathbox" },
          import_react3.default.createElement("span", { className: "df-pathbox__label" }, t.filePath),
          import_react3.default.createElement("span", { className: "df-pathbox__value" }, currentFlow?.docs?.[selected] ?? t.none)
        ),
        import_react3.default.createElement(
          "label",
          { key: "markdown" },
          t.markdownContent,
          import_react3.default.createElement("textarea", {
            className: "df-markdown-editor",
            value: String(selectedNode.data.prompt ?? selectedNode.data.instructions ?? ""),
            onChange: (event) => patchSelected(selectedNode.data.kind === "agent" || selectedNode.data.kind === "mapAgent" ? { prompt: event.target.value } : { instructions: event.target.value }),
            spellCheck: false
          })
        ),
        import_react3.default.createElement("h3", { key: "properties", style: { marginTop: 4 } }, t.properties),
        import_react3.default.createElement(
          "label",
          { key: "kind" },
          "kind",
          import_react3.default.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.nodeKind[selectedNode.data.kind] ?? selectedNode.data.kind)
        ),
        import_react3.default.createElement(
          "label",
          { key: "label" },
          "label",
          import_react3.default.createElement("input", { value: String(selectedNode.data.label ?? ""), onChange: (e2) => patchSelected({ label: e2.target.value }) })
        ),
        import_react3.default.createElement(
          "label",
          { key: "doc" },
          t.docFile,
          import_react3.default.createElement("input", {
            value: docPathDraft ?? String(currentFlow?.docs?.[selected] ?? ""),
            placeholder: "01-step/STEP.md",
            onChange: (event) => setDocPathDraft(event.target.value),
            onBlur: () => {
              if (docPathDraft === null) return;
              const next = docPathDraft;
              setDocPathDraft(null);
              if (next !== String(currentFlow?.docs?.[selected] ?? "")) patchDoc(next);
            },
            onKeyDown: (event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.target.blur();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setDocPathDraft(null);
                event.target.blur();
              }
            }
          })
        ),
        selectedNode.data.kind === "condition" && import_react3.default.createElement(
          "label",
          { key: "gateType" },
          t.gateTypeLabel,
          import_react3.default.createElement("select", {
            value: normalizeGateType(selectedNode.data.gateType),
            onChange: (event) => patchGateType(event.target.value)
          }, CONDITION_GATE_TYPES.map((gateType) => import_react3.default.createElement("option", { key: gateType, value: gateType }, t.gateType[gateType])))
        ),
        selectedNode.data.kind === "condition" && import_react3.default.createElement(
          "label",
          { key: "predicate" },
          t.predicate,
          import_react3.default.createElement(
            "select",
            { value: selectedNode.data.predicate ?? "truthy", onChange: (e2) => patchSelected({ predicate: e2.target.value }) },
            LOGIC_PREDICATES.map((p) => import_react3.default.createElement("option", { key: p, value: p }, p))
          )
        ),
        selectedNode.data.kind === "condition" && import_react3.default.createElement(
          "div",
          { key: "logicInputs", className: "df-advanced__content" },
          import_react3.default.createElement("strong", null, t.logicInputs),
          import_react3.default.createElement("span", {
            style: { color: selectedGateArityValid ? "var(--df-ink-2)" : "var(--df-err)", fontSize: 12 }
          }, `${t.logicInputCount}: ${selectedConditionInputs.length} \xB7 ${selectedGateRule.maxInputs === 1 ? t.logicInputUnary : t.logicInputAggregate}`),
          selectedConditionInputs.length === 0 ? import_react3.default.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.logicInputsEmpty) : selectedConditionInputs.map((input) => import_react3.default.createElement(
            "label",
            { key: input.edgeId },
            `${input.label} \xB7 ${input.sourceId}`,
            import_react3.default.createElement("select", {
              value: selectedNode.data.inputPredicates?.[input.sourceId] ?? selectedNode.data.predicate ?? "truthy",
              onChange: (event) => patchSelected({
                inputPredicates: {
                  ...selectedNode.data.inputPredicates ?? {},
                  [input.sourceId]: event.target.value
                }
              })
            }, LOGIC_PREDICATES.map((predicate) => import_react3.default.createElement("option", { key: predicate, value: predicate }, predicate)))
          ))
        ),
        (selectedNode.data.kind === "agent" || selectedNode.data.kind === "mapAgent") && import_react3.default.createElement(
          "details",
          { key: "advanced", className: "df-advanced" },
          import_react3.default.createElement("summary", null, t.advancedHints),
          import_react3.default.createElement(
            "div",
            { className: "df-advanced__content" },
            import_react3.default.createElement(
              "label",
              null,
              t.stage,
              import_react3.default.createElement("input", { value: String(selectedNode.data.stage ?? ""), onChange: (e2) => patchSelected({ stage: e2.target.value }) })
            ),
            import_react3.default.createElement(
              "label",
              null,
              t.provider,
              import_react3.default.createElement("input", { value: String(selectedNode.data.provider ?? ""), onChange: (e2) => patchSelected({ provider: e2.target.value }) })
            ),
            import_react3.default.createElement(
              "label",
              null,
              t.model,
              import_react3.default.createElement("input", { value: String(selectedNode.data.model ?? ""), onChange: (e2) => patchSelected({ model: e2.target.value }) })
            ),
            import_react3.default.createElement(
              "label",
              null,
              t.outputSchema,
              import_react3.default.createElement("textarea", { value: selectedNode.data.outputSchema ? JSON.stringify(selectedNode.data.outputSchema) : "", onChange: (e2) => {
                const raw = e2.target.value.trim();
                try {
                  patchSelected({ outputSchema: raw ? JSON.parse(raw) : void 0 });
                } catch {
                }
              } })
            )
          )
        ),
        import_react3.default.createElement("button", { key: "del", className: "df-btn", style: { color: "var(--df-err)" }, onClick: removeSelected }, t.deleteNode)
      ] : [
        import_react3.default.createElement("h3", { key: "title" }, t.properties),
        import_react3.default.createElement("div", { key: "empty", className: "df-empty" }, t.openDocument)
      ]
    )
  );
  const findings = validationResult?.findings ?? [];
  const visibleFindings = findingFilter ? findings.filter((finding) => finding.level === findingFilter) : findings;
  const counts = validationResult?.summary?.counts ?? { error: 0, warning: 0 };
  const optimizationStale = Boolean(optimizationProposal && (optimizationProposal.flowId !== currentId || optimizationProposal.target !== assistantTarget || contentForDocument(optimizationProposal.target) !== String(optimizationProposal.originalContent ?? "")));
  const findingDocumentLabel = (finding) => {
    const documentId = finding.documentId ?? finding.nodeId ?? "workflow";
    return documentId === "workflow" ? currentFlow?.workflowDoc ?? "WORKFLOW.md" : currentFlow?.docs?.[documentId] ?? `${documentId}/STEP.md`;
  };
  const assistantPanel = import_react3.default.createElement(
    "section",
    {
      className: `df-assistant${assistantOpen ? " is-open" : ""}`,
      style: { height: assistantOpen ? `${assistantHeight}px` : "44px" }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-assistant__head" },
      import_react3.default.createElement("span", { className: "df-assistant__spark", "aria-hidden": true }, "\u2726"),
      import_react3.default.createElement("span", { className: "df-assistant__title" }, t.assistant),
      import_react3.default.createElement(
        "div",
        { className: "df-assist-menu-wrap", ref: assistMenuRef },
        import_react3.default.createElement(
          "button",
          {
            type: "button",
            className: "df-assist-menu-btn",
            title: t.assistModelLabel + " / " + t.assistEffortLabel,
            "data-df-action": "assistant-settings",
            onClick: () => {
              setAssistMenuOpen((open) => !open);
              setAssistMenuPage(null);
            }
          },
          assistModel || t.assistModelFollow,
          assistEffort && import_react3.default.createElement(
            "span",
            null,
            " \xB7 ",
            assistEffort === "off" ? t.assistEffortOff : assistEffort === "high" ? t.assistEffortHigh : t.assistEffortMax
          ),
          import_react3.default.createElement("span", { className: "df-assist-menu-caret", "aria-hidden": true }, "\u25BC")
        ),
        assistMenuOpen && import_react3.default.createElement(
          "div",
          { className: "df-assist-menu" },
          assistMenuPage === null ? [
            import_react3.default.createElement("button", { key: "m", type: "button", className: "df-assist-menu-item", onClick: () => setAssistMenuPage("model") }, t.assistModelLabel, "\uFF1A", assistModel || t.assistModelFollow),
            import_react3.default.createElement("button", { key: "e", type: "button", className: "df-assist-menu-item", onClick: () => setAssistMenuPage("effort") }, t.assistEffortLabel, "\uFF1A", assistEffort === "off" ? t.assistEffortOff : assistEffort === "high" ? t.assistEffortHigh : assistEffort === "max" ? t.assistEffortMax : t.assistEffortFollow)
          ] : assistMenuPage === "model" ? [
            import_react3.default.createElement("button", { key: "back", type: "button", className: "df-assist-menu-back", onClick: () => setAssistMenuPage(null) }, "\u2039 ", t.assistModelLabel),
            import_react3.default.createElement("button", { key: "follow", type: "button", className: "df-assist-menu-item", onClick: () => {
              setAssistModel("");
              setAssistProvider(null);
              setAssistMenuOpen(false);
            } }, t.assistModelFollow),
            ...(assistModelOptions ?? []).map(
              (option) => import_react3.default.createElement("button", {
                key: `${option.provider}/${option.model}`,
                type: "button",
                className: "df-assist-menu-item",
                onClick: () => {
                  setAssistModel(option.model);
                  setAssistProvider(option.provider ?? null);
                  setAssistMenuOpen(false);
                }
              }, option.model)
            )
          ] : [
            import_react3.default.createElement("button", { key: "back", type: "button", className: "df-assist-menu-back", onClick: () => setAssistMenuPage(null) }, "\u2039 ", t.assistEffortLabel),
            [["", t.assistEffortFollow], ["off", t.assistEffortOff], ["high", t.assistEffortHigh], ["max", t.assistEffortMax]].map(
              ([value, label]) => import_react3.default.createElement("button", {
                key: value,
                type: "button",
                className: "df-assist-menu-item",
                onClick: () => {
                  setAssistEffort(value);
                  setAssistMenuOpen(false);
                }
              }, label)
            )
          ]
        )
      ),
      import_react3.default.createElement("span", { className: "df-assistant__target", title: `${t.assistantTarget}: ${assistantDocLabel}` }, assistantDocLabel),
      import_react3.default.createElement(
        "div",
        { className: "df-assistant__actions" },
        import_react3.default.createElement("button", {
          className: `df-btn is-primary${topologyDirty && assistantBusy !== "logic" ? " is-disabled" : ""}`,
          "data-df-action": "logic-validation",
          "aria-disabled": topologyDirty && assistantBusy !== "logic" ? "true" : void 0,
          disabled: assistantBusy === "cancelling" && activeAssistRef.current?.mode === "logic",
          onClick: () => {
            if (assistantBusy === "logic") {
              setCancelConfirm({ mode: "logic" });
              return;
            }
            if (topologyDirty) {
              setMessage(t.topologyPending);
              return;
            }
            runLogicValidation();
          }
        }, assistantBusy === "logic" ? t.cancelValidation : assistantBusy === "cancelling" && activeAssistRef.current?.mode === "logic" ? "\u2026" : t.logicValidation),
        import_react3.default.createElement("button", {
          className: "df-btn",
          "data-df-action": "optimize-document",
          disabled: !currentFlow,
          onClick: () => {
            if (runningDocs.get(selectedReview) !== void 0) {
              setCancelConfirm({ mode: "document" });
              return;
            }
            runDocumentOptimization();
          }
        }, runningDocs.get(selectedReview) !== void 0 ? t.cancelDocOptimize : t.aiOptimize),
        import_react3.default.createElement("button", {
          className: "df-btn df-assistant__toggle",
          title: assistantOpen ? t.collapseAssistant : t.expandAssistant,
          "aria-label": assistantOpen ? t.collapseAssistant : t.expandAssistant,
          onClick: () => setAssistantOpen((open) => !open)
        }, assistantOpen ? "\u2304" : "\u2303")
      )
    ),
    assistantOpen && import_react3.default.createElement(
      "div",
      { className: "df-assistant__body" },
      import_react3.default.createElement(
        "div",
        { className: "df-assistant__control" },
        import_react3.default.createElement(
          "label",
          null,
          t.assistantInstruction,
          import_react3.default.createElement("input", {
            value: assistantInstruction,
            placeholder: t.assistantInstructionHint,
            onChange: (event) => setAssistantInstruction(event.target.value)
          })
        ),
        import_react3.default.createElement(
          "div",
          { className: "df-assistant__summary" },
          validationResult ? [
            import_react3.default.createElement("span", { key: "total" }, `${validationResult.summary?.total ?? findings.length} ${t.issues}`),
            import_react3.default.createElement("button", {
              key: "error",
              type: "button",
              className: `df-count is-error${findingFilter === "error" ? " is-active" : ""}`,
              "data-df-filter": "error",
              "aria-pressed": findingFilter === "error",
              onClick: () => setFindingFilter((value) => value === "error" ? null : "error")
            }, `Error ${counts.error ?? 0}`),
            import_react3.default.createElement("button", {
              key: "warning",
              type: "button",
              className: `df-count is-warning${findingFilter === "warning" ? " is-active" : ""}`,
              "data-df-filter": "warning",
              "aria-pressed": findingFilter === "warning",
              onClick: () => setFindingFilter((value) => value === "warning" ? null : "warning")
            }, `Warn ${counts.warning ?? 0}`)
          ] : import_react3.default.createElement("span", null, t.validationIdle)
        ),
        import_react3.default.createElement(
          "div",
          { className: "df-findings" },
          validationResult && findings.length === 0 ? import_react3.default.createElement("div", { className: "df-empty" }, t.noFindings) : visibleFindings.map((finding, index) => import_react3.default.createElement(
            "button",
            {
              key: `${finding.code}-${finding.nodeId ?? finding.edgeId ?? index}`,
              className: `df-finding is-${finding.level}`,
              "data-df-finding-level": finding.level,
              onClick: () => focusFinding(finding)
            },
            import_react3.default.createElement("span", { className: "df-finding__dot" }),
            import_react3.default.createElement(
              "span",
              null,
              import_react3.default.createElement("span", { className: "df-finding__doc" }, findingDocumentLabel(finding)),
              import_react3.default.createElement("span", { className: "df-finding__message" }, finding.message),
              finding.suggestion && import_react3.default.createElement("span", { className: "df-finding__suggestion" }, finding.suggestion)
            )
          ))
        )
      ),
      import_react3.default.createElement(
        "div",
        { className: "df-assistant__preview" },
        import_react3.default.createElement(
          "div",
          { className: "df-assistant__preview-head" },
          import_react3.default.createElement("span", { className: "df-assistant__preview-title" }, optimizationProposal ? `${t.proposalDecision} \xB7 ${assistantDocLabel} \xB7 ${optimizationStale ? t.staleSuggestion : t.suggestionPreview}` : `${t.proposalDecision} \xB7 ${t.proposalPending}`),
          optimizationProposal && import_react3.default.createElement(
            "span",
            null,
            import_react3.default.createElement("button", { className: "df-btn is-ghost", "data-df-action": "discard-optimization", onClick: discardOptimization }, t.discardSuggestion),
            import_react3.default.createElement("button", { className: "df-btn is-primary", "data-df-action": "accept-optimization", onClick: acceptOptimization, disabled: !assistantDraft || optimizationStale }, t.acceptSuggestion)
          )
        ),
        optimizationProposal ? import_react3.default.createElement("textarea", { value: assistantDraft, onChange: (event) => setAssistantDraft(event.target.value), spellCheck: false }) : import_react3.default.createElement(
          "div",
          { className: "df-assistant__pending" },
          import_react3.default.createElement("span", null, `${t.proposalPending} \xB7 ${t.proposalIdle}`)
        )
      )
    )
  );
  const cancelConfirmDialog = cancelConfirm && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setCancelConfirm(null);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-cancel-confirm-title" },
      import_react3.default.createElement(
        "h3",
        { id: "df-cancel-confirm-title" },
        cancelConfirm.mode === "logic" ? t.cancelConfirmLogic : t.cancelConfirmDoc
      ),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", "data-df-action": "wait-cancel", autoFocus: true, onClick: () => setCancelConfirm(null) }, t.waitMore),
        import_react3.default.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-cancel-agent",
          onClick: () => {
            const mode = cancelConfirm.mode;
            setCancelConfirm(null);
            if (mode === "document") cancelOptimizeFor(assistantTarget);
            else cancelAssistant();
          }
        }, t.confirmCancel)
      )
    )
  );
  const topologyConfirmDialog = topologyApplyConfirm && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget && !topologyApplyBusy) setTopologyApplyConfirm(false);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-topology-apply-title" },
      import_react3.default.createElement("h3", { id: "df-topology-apply-title" }, t.topologyApplyTitle),
      import_react3.default.createElement("p", null, t.topologyApplyWarning),
      topologyDelta && import_react3.default.createElement(
        "div",
        { className: "df-topology-summary" },
        import_react3.default.createElement("span", null, `${t.topologyNodes}: +${topologyDelta.nodes.added.length} / \u2212${topologyDelta.nodes.removed.length} / ~${topologyDelta.nodes.changed.length}`),
        import_react3.default.createElement("span", null, `${t.topologyEdges}: +${topologyDelta.edges.added.length} / \u2212${topologyDelta.edges.removed.length} / ~${topologyDelta.edges.changed.length}`)
      ),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", disabled: topologyApplyBusy, onClick: () => setTopologyApplyConfirm(false) }, t.cancel),
        import_react3.default.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-apply-topology",
          disabled: topologyApplyBusy,
          autoFocus: true,
          onClick: applyTopologyChanges
        }, topologyApplyBusy ? t.topologyApplying : t.topologyApplyConfirm)
      )
    )
  );
  const gatePickerDialog = gatePickerOpen && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setGatePickerOpen(false);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-gate-picker-title" },
      import_react3.default.createElement("h3", { id: "df-gate-picker-title" }, t.chooseGateTitle),
      import_react3.default.createElement("p", null, t.chooseGateIntro),
      import_react3.default.createElement(
        "div",
        { className: "df-gate-grid" },
        CONDITION_GATE_TYPES.map((gateType) => import_react3.default.createElement(
          "button",
          {
            key: gateType,
            type: "button",
            className: "df-gate-choice",
            "data-df-gate-type": gateType,
            onClick: () => {
              setGatePickerOpen(false);
              createNode("condition", gateType);
            }
          },
          import_react3.default.createElement("strong", null, t.gateType[gateType]),
          import_react3.default.createElement("span", null, t.gateDescription[gateType])
        ))
      ),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", onClick: () => setGatePickerOpen(false) }, t.cancel)
      )
    )
  );
  const branchPickerDialog = pendingConnection && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setPendingConnection(null);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-branch-picker-title" },
      import_react3.default.createElement("h3", { id: "df-branch-picker-title" }, t.chooseBranchTitle),
      import_react3.default.createElement("p", null, t.chooseBranchIntro),
      import_react3.default.createElement(
        "div",
        { className: "df-branch-options" },
        ["true", "false"].map((branch) => import_react3.default.createElement("button", {
          key: branch,
          type: "button",
          className: "df-branch-option",
          "data-df-branch": branch,
          disabled: !pendingConnection.available.includes(branch),
          onClick: () => {
            const conn = pendingConnection.connection;
            setPendingConnection(null);
            commitConnection(conn, branch);
          }
        }, t.branchLabel[branch]))
      ),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", onClick: () => setPendingConnection(null) }, t.cancel)
      )
    )
  );
  const connectionWarningDialog = connectionWarning && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setConnectionWarning(null);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-connection-warning-title" },
      import_react3.default.createElement("h3", { id: "df-connection-warning-title" }, t.connectionWarningTitle),
      import_react3.default.createElement("p", null, connectionWarning),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn is-primary", autoFocus: true, onClick: () => setConnectionWarning(null) }, t.dismiss)
      )
    )
  );
  const deleteFlowConfirmDialog = deleteFlowConfirm && currentFlow && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget && !deleteFlowBusy) setDeleteFlowConfirm(false);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-delete-flow-title" },
      import_react3.default.createElement("h3", { id: "df-delete-flow-title" }, t.deleteFlowTitle + String(currentFlow.name ?? currentFlow.id)),
      import_react3.default.createElement("p", null, currentFlow.sessionId ? t.deleteFlowWarningOwned : t.deleteFlowWarningShared),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", autoFocus: true, disabled: deleteFlowBusy, onClick: () => setDeleteFlowConfirm(false) }, t.cancel),
        import_react3.default.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-delete-flow",
          style: { background: "var(--df-err)", borderColor: "var(--df-err)" },
          disabled: deleteFlowBusy,
          onClick: deleteCurrentFlow
        }, deleteFlowBusy ? t.deleteFlowBusyLabel : t.deleteFlowConfirm)
      )
    )
  );
  const switchFlowConfirmDialog = switchFlowTarget && import_react3.default.createElement(
    "div",
    {
      className: "df-confirm-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setSwitchFlowTarget(null);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-switch-flow-title" },
      import_react3.default.createElement("h3", { id: "df-switch-flow-title" }, t.switchFlowTitle),
      import_react3.default.createElement("p", null, t.switchFlowWarning),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", { className: "df-btn", autoFocus: true, onClick: () => setSwitchFlowTarget(null) }, t.cancel),
        import_react3.default.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-switch-flow",
          onClick: discardAndSwitchFlow
        }, t.switchFlowConfirm)
      )
    )
  );
  const residentPromptDialog = residentPromptOpen && import_react3.default.createElement(
    "div",
    {
      className: "df-resident-backdrop",
      role: "presentation",
      onPointerDown: (event) => {
        if (event.target === event.currentTarget && !residentBusy) setResidentPromptOpen(false);
      }
    },
    import_react3.default.createElement(
      "div",
      { className: "df-confirm df-resident-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-resident-title" },
      import_react3.default.createElement("h3", { id: "df-resident-title" }, t.residentTitle),
      import_react3.default.createElement("p", null, t.residentDescription),
      import_react3.default.createElement(
        "div",
        { className: "df-confirm__actions" },
        import_react3.default.createElement("button", {
          className: "df-btn",
          "data-df-action": "resident-decline",
          disabled: residentBusy,
          onClick: () => applyResidentChoice(false)
        }, t.residentDisable),
        import_react3.default.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "resident-enable",
          autoFocus: true,
          disabled: residentBusy,
          onClick: () => applyResidentChoice(true)
        }, t.residentEnable)
      )
    )
  );
  const topologyApplyButton = topologyDirty && import_react3.default.createElement(
    "div",
    { className: "df-topology-apply" },
    import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "df-btn is-primary",
        "data-df-action": "apply-topology",
        disabled: topologyApplyBusy,
        onClick: () => setTopologyApplyConfirm(true)
      },
      import_react3.default.createElement("span", { className: "df-topology-apply__icon", "aria-hidden": true }, topologyApplyBusy ? "\u25CC" : "\u2713"),
      import_react3.default.createElement("span", null, topologyApplyBusy ? t.topologyApplying : t.topologyApply),
      topologyDelta?.count > 0 && import_react3.default.createElement("span", { className: "df-topology-apply__count" }, topologyDelta.count)
    )
  );
  const hiddenAgentFinalizeButton = import_react3.default.createElement("button", {
    ref: agentFinalizeButtonRef,
    type: "button",
    hidden: true,
    tabIndex: -1,
    "aria-hidden": "true",
    "data-df-action": "agent-finalize-topology",
    onClick: finalizeTopologyDirectly
  });
  const panelBudget = studioWidth <= 620 ? 0 : Math.max(0, studioWidth - 340 - 18);
  let effectiveDocumentWidth = documentsOpen ? Math.min(documentWidth, studioWidth * 0.42) : 0;
  let effectiveInspectorWidth = inspectorOpen ? Math.min(inspectorWidth, studioWidth * 0.46) : 0;
  const desiredTotal = effectiveDocumentWidth + effectiveInspectorWidth;
  if (desiredTotal > panelBudget && desiredTotal > 0) {
    const factor = panelBudget / desiredTotal;
    effectiveDocumentWidth *= factor;
    effectiveInspectorWidth *= factor;
  }
  const studioStyle = {
    gridTemplateColumns: hubOpen ? "minmax(0,1fr)" : `${Math.round(effectiveDocumentWidth)}px 9px minmax(0,1fr) 9px ${Math.round(effectiveInspectorWidth)}px`
  };
  const leftSplitter = import_react3.default.createElement("div", {
    className: `df-splitter df-splitter--left${documentsOpen ? "" : " is-collapsed"}`,
    role: "separator",
    tabIndex: 0,
    title: t.resizeDocs,
    "aria-label": t.resizeDocs,
    "aria-orientation": "vertical",
    "aria-valuemin": 0,
    "aria-valuenow": Math.round(effectiveDocumentWidth),
    onPointerDown: (event) => beginPanelResize("left", event),
    onDoubleClick: () => setDocumentsOpen((open) => !open),
    onKeyDown: (event) => panelKeyDown("left", event)
  });
  const rightSplitter = import_react3.default.createElement("div", {
    className: `df-splitter df-splitter--right${inspectorOpen ? "" : " is-collapsed"}`,
    role: "separator",
    tabIndex: 0,
    title: t.resizeEditor,
    "aria-label": t.resizeEditor,
    "aria-orientation": "vertical",
    "aria-valuemin": 0,
    "aria-valuenow": Math.round(effectiveInspectorWidth),
    onPointerDown: (event) => beginPanelResize("right", event),
    onDoubleClick: () => setInspectorOpen((open) => !open),
    onKeyDown: (event) => panelKeyDown("right", event)
  });
  const assistantSplitter = import_react3.default.createElement("div", {
    className: `df-assistant-splitter${assistantOpen ? "" : " is-collapsed"}`,
    role: "separator",
    tabIndex: 0,
    title: t.resizeAssistant,
    "aria-label": t.resizeAssistant,
    "aria-orientation": "horizontal",
    "aria-valuemin": 44,
    "aria-valuenow": assistantOpen ? Math.round(assistantHeight) : 44,
    onPointerDown: beginAssistantResize,
    onDoubleClick: () => setAssistantOpen((open) => !open),
    onKeyDown: (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setAssistantOpen((open) => !open);
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        setAssistantOpen(true);
        setAssistantHeight((height) => Math.max(ASSISTANT_COLLAPSE_THRESHOLD, height + (event.key === "ArrowUp" ? 16 : -16)));
      }
    }
  });
  const hasScores = Boolean(scores && (scores.latest || scores.accepted || scores.candidate));
  const scoreDialog = hasScores && import_react3.default.createElement(
    "dialog",
    {
      key: currentId,
      ref: scoresRef,
      className: "df-confirm df-scores",
      "aria-label": t.evaluations,
      onKeyDown: dismissDialog
    },
    import_react3.default.createElement("h3", null, t.evaluations),
    import_react3.default.createElement("p", null, scores.benchmark),
    import_react3.default.createElement("p", null, `${scores.loss} \u2264 ${scores.target}`),
    scores.accepted && import_react3.default.createElement(
      "p",
      null,
      `${t.acceptedScore}: r${scores.accepted.revision} \xB7 ${scores.accepted.passed ? t.passed : t.failedScore} \xB7 loss ${scores.accepted.loss}`
    ),
    scores.candidate && import_react3.default.createElement(
      "p",
      null,
      `${t.candidateScore}: r${scores.candidate.revision} \xB7 ${t.awaitingRun}`
    ),
    import_react3.default.createElement("ol", null, (scores.recent ?? []).slice().reverse().map((item, i) => import_react3.default.createElement(
      "li",
      { key: i },
      import_react3.default.createElement(
        "strong",
        null,
        `r${item.revision} \xB7 ${item.source === "user_feedback" ? t.userFeedback : item.passed && item.loss <= scores.target ? t.passed : t.failedScore} \xB7 loss ${item.loss}`
      ),
      import_react3.default.createElement("time", null, new Date(item.at).toLocaleString()),
      import_react3.default.createElement("p", null, item.feedback ?? item.note)
    ))),
    import_react3.default.createElement(
      "form",
      { method: "dialog", className: "df-confirm__actions" },
      import_react3.default.createElement("button", { className: "df-btn", type: "submit" }, t.closeScores)
    )
  );
  const liveBar = currentId && import_react3.default.createElement(
    "div",
    {
      className: `df-livebar${liveRun ? ` is-${liveRun.status}` : ""}`,
      "data-df-live": liveRun ? liveRun.status : "idle",
      role: "status",
      "aria-live": "polite"
    },
    import_react3.default.createElement("span", { className: "df-livebar__dot" }),
    import_react3.default.createElement("span", { className: "df-livebar__label" }, t.liveRun),
    liveRun ? import_react3.default.createElement(
      "span",
      { className: "df-livebar__step", title: liveStepLabel ?? "" },
      `${t.liveRunStatus?.[liveRun.status] ?? liveRun.status}${liveStepLabel ? ` \xB7 ${liveStepLabel}` : ""}`
    ) : import_react3.default.createElement("span", { className: "df-livebar__note", title: "flow_progress(step_id, status=running)" }, t.liveRunHint),
    liveRun && import_react3.default.createElement(
      "span",
      { className: "df-livebar__meter", title: progress.detail },
      import_react3.default.createElement("progress", {
        value: progress.resolved,
        max: progress.total || 1,
        "aria-label": t.liveCount,
        "aria-valuetext": progress.detail
      }),
      `${progress.resolved}/${progress.total}`
    ),
    liveRun && import_react3.default.createElement("span", { className: "df-livebar__note", title: liveNote }, liveNote),
    hasScores && import_react3.default.createElement("button", {
      type: "button",
      className: "df-livebar__btn",
      "data-df-action": "show-scores",
      title: t.evaluations,
      "aria-haspopup": "dialog",
      onClick: () => scoresRef.current?.showModal()
    }, `RSI \xB7 ${scores.candidate ? `${t.candidateScore} r${scores.candidate.revision}` : scores.accepted ? `${t.acceptedScore} r${scores.accepted.revision}` : t.rsiIdle}`),
    liveRun?.currentStepId && import_react3.default.createElement("button", {
      type: "button",
      className: "df-livebar__btn",
      onClick: () => {
        const stepId = liveRun.currentStepId;
        setSelected(stepId);
        setSelectedEdge(null);
        setActiveDoc(stepId);
        flowInstance?.focusNode?.(stepId, { duration: 520 });
        setMessage(`${t.liveRunCurrent}: ${liveStepLabel ?? stepId}`);
      }
    }, t.liveRunFocus)
  );
  return import_react3.default.createElement(
    "div",
    { className: `df-studio${hubOpen ? " is-hub" : ""}`, ref: studioRef, style: studioStyle },
    toolbar,
    import_react3.default.createElement(
      "div",
      { className: "df-studio-body", hidden: hubOpen },
      import_react3.default.createElement("div", { className: "df-run-strip" }, liveBar),
      documentRail,
      leftSplitter,
      import_react3.default.createElement(
        "div",
        { className: "df-canvas-shell", ref: canvasShellRef },
        hiddenAgentFinalizeButton,
        switchFlowConfirmDialog,
        deleteFlowConfirmDialog,
        cancelConfirmDialog,
        topologyConfirmDialog,
        gatePickerDialog,
        branchPickerDialog,
        connectionWarningDialog,
        scoreDialog,
        import_react3.default.createElement(
          "div",
          { className: "df-canvas-stage" },
          import_react3.default.createElement(GraphCanvas, {
            nodes,
            edges,
            copy: t,
            run: liveRun,
            selectedNode: selected,
            selectedEdge,
            onInit: setFlowInstance,
            onNodeDragStart: rememberGraph,
            onNodeMove: moveNode,
            onNodeSelect: (id) => {
              openEditor();
              setSelected(id);
              setSelectedEdge(null);
              setActiveDoc(id);
            },
            onEdgeSelect: (id) => {
              openEditor();
              setSelected(null);
              setSelectedEdge(id);
              setActiveDoc("edge");
              setMessage(t.edgeSelected);
            },
            onPaneClick: () => {
              setSelected(null);
              setSelectedEdge(null);
            },
            onConnect,
            onConnectionRejected,
            onReconnect,
            isValidConnection,
            fitLabel: t.fitAll,
            zoomInLabel: t.zoomIn,
            zoomOutLabel: t.zoomOut
          }),
          flows.length === 0 && import_react3.default.createElement(
            "div",
            { className: "df-empty-flow", "aria-live": "polite" },
            import_react3.default.createElement(
              "div",
              { className: "df-empty-flow__card" },
              import_react3.default.createElement("strong", null, allFlows.length > 0 ? t.noFlowWithHistory : t.noFlow),
              import_react3.default.createElement("span", null, allFlows.length > 0 ? t.emptyFlowHintWithHistory : t.emptyFlowHint)
            )
          ),
          topologyApplyButton
        ),
        addBar,
        assistantSplitter,
        assistantPanel
      ),
      residentPromptDialog,
      rightSplitter,
      inspector,
      import_react3.default.createElement(
        "footer",
        { className: "df-footer" },
        import_react3.default.createElement("span", { className: "df-status", title: message, role: "status" }, message),
        import_react3.default.createElement("span", { className: "df-titlebar__rev" }, `DeepSeek Flow \xB7 ${CLIENT_REV}`)
      ),
      historyBase && import_react3.default.createElement(VersionHistory, {
        connection,
        sessionId,
        current: historyBase,
        t,
        onClose: () => setHistoryBase(null),
        onRestore: (saved) => {
          if (currentIdRef.current !== saved.id) return;
          setFlows((items) => items.map((item) => item.id === saved.id ? saved : item));
          showFlow(saved);
          setDirty(false);
          setMessage(t.saved);
          refreshRef.current?.();
        }
      })
    ),
    hubMounted && import_react3.default.createElement(HubPanel, {
      hidden: !hubOpen,
      call: hubCall,
      language,
      sessionId,
      initialFlowId: currentId,
      flows: hubUploadFlows,
      onBusyChange: setHubBusy,
      onInstalled: handleHubInstalled,
      // Installing makes the imported flow active in this Session. Never let
      // that happen while the current flow still has unsaved documents, a
      // debounce timer or an unapplied topology draft.
      beforeInstall: () => !(dirty || topologyDirty || documentTimerRef.current)
    })
  );
}
function DeepSeekFlowView({ connection, sessionId, language: initialLanguage, locale }) {
  const [language, setLanguage] = (0, import_react3.useState)(initialLanguage);
  (0, import_react3.useEffect)(() => {
    if (!locale || typeof locale.subscribe !== "function") return void 0;
    const update = () => setLanguage(localeLanguage(locale));
    update();
    return locale.subscribe(update);
  }, [locale]);
  const rootRef = import_react3.default.useRef(null);
  (0, import_react3.useLayoutEffect)(() => {
    const scrollBody = rootRef.current?.closest?.("[data-conversation-scroll]");
    if (!scrollBody) return void 0;
    const previousImmersive = scrollBody.getAttribute("data-deepseek-flow-immersive");
    const composerSeat = scrollBody.querySelector(":scope > [data-composer-seat]");
    const previousAriaHidden = composerSeat?.getAttribute("aria-hidden") ?? null;
    const previousInert = composerSeat?.inert ?? false;
    scrollBody.setAttribute("data-deepseek-flow-immersive", "true");
    if (composerSeat) {
      composerSeat.setAttribute("aria-hidden", "true");
      composerSeat.inert = true;
    }
    return () => {
      if (previousImmersive === null) scrollBody.removeAttribute("data-deepseek-flow-immersive");
      else scrollBody.setAttribute("data-deepseek-flow-immersive", previousImmersive);
      if (composerSeat) {
        if (previousAriaHidden === null) composerSeat.removeAttribute("aria-hidden");
        else composerSeat.setAttribute("aria-hidden", previousAriaHidden);
        composerSeat.inert = previousInert;
      }
    };
  }, [sessionId]);
  return import_react3.default.createElement(
    "div",
    { className: "deepseek-flow-root", ref: rootRef, "data-df-immersive-view": "true" },
    import_react3.default.createElement(
      "main",
      { className: "df-main" },
      import_react3.default.createElement(Studio, { key: sessionId, connection, sessionId, language })
    )
  );
}
function apply(ctx) {
  ctx.inject?.(["inputTriggers", "sessions", "remote", "remote.skills"], (scope) => {
    scope.effect(() => scope.inputTriggers.registerSource(flowSkillSource(scope)), "deepseek-flow: live skills");
  });
  ctx.effect(() => {
    const tag = document.createElement("style");
    tag.dataset.plugin = "deepseek-flow";
    tag.textContent = styles;
    document.head.append(tag);
    return () => {
      tag.remove();
    };
  }, "deepseek-flow: styles");
  ctx.slots.inject("conversation.view", () => ctx.slots.register({
    name: "conversation.view",
    id: "deepseek-flow",
    order: 20,
    label: () => text(localeLanguage(ctx.locale)).view,
    inject: (sessionId) => ({
      connection: ctx.connection,
      sessionId: String(sessionId),
      language: localeLanguage(ctx.locale),
      locale: ctx.locale
    })
  }, DeepSeekFlowView));
}

return module.exports; } });
