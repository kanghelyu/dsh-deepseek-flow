import assert from "node:assert/strict";
import test from "node:test";
import {
  branchDisplayLabel,
  connectionProblem,
  connectionProblemMessage,
  flowToCanvasEdges,
  flowToCanvasNodes,
  portableFlow,
  layoutNodes,
  logicSnapshot,
  reconnectFlowEdge,
  serializeFlow
} from "../src/client/graph-model.js";

const copy = {
  branchLabel: {
    true: "是",
    false: "否",
    and: "与",
    or: "或",
    not: "非"
  },
  duplicateConnection: "重复",
  ifElseFull: "分支已满",
  notFull: "非门已满",
  branchUsed: "分支已使用",
  gateMismatch: "门不匹配",
  invalidConnection: "无效连接"
};

function canvasNode(id, kind = "agent", gateType) {
  return {
    id,
    type: "flow",
    position: { x: 0, y: 0 },
    data: { kind, label: id, ...(gateType ? { gateType } : {}) }
  };
}

test("flow conversion infers legacy gates and localizes automatic edge labels", () => {
  const flow = {
    id: "logic",
    nodes: [
      { id: "condition", kind: "condition", data: { label: "route" } },
      { id: "target", kind: "agent", data: { label: "target" } }
    ],
    edges: [{ id: "edge", source: "condition", target: "target", sourceHandle: "or" }],
    docs: { condition: "condition/STEP.md" }
  };

  const nodes = flowToCanvasNodes(flow);
  const edges = flowToCanvasEdges(flow.edges, copy);

  assert.equal(nodes[0].data.gateType, "or");
  assert.equal(nodes[0].data.docPath, "condition/STEP.md");
  assert.equal(edges[0].label, "或");
  assert.equal(edges[0].autoLogicLabel, true);
  assert.equal(branchDisplayLabel("true", copy), "是");
});

test("serialization removes view-only fields and preserves gate semantics", () => {
  const nodes = [{
    id: "condition",
    type: "flow",
    position: { x: 10, y: 20 },
    data: {
      kind: "condition",
      gateType: "ifElse",
      label: "ready?",
      docPath: "condition/STEP.md",
      language: "zh"
    }
  }];
  const edges = [{
    id: "yes",
    source: "condition",
    target: "output",
    sourceHandle: "true",
    label: "是",
    autoLogicLabel: true
  }];

  const serialized = serializeFlow({ id: "flow", docs: {} }, nodes, edges);

  assert.deepEqual(serialized.nodes[0].data, { gateType: "ifElse", label: "ready?" });
  assert.deepEqual(serialized.edges[0], {
    id: "yes",
    source: "condition",
    target: "output",
    sourceHandle: "true"
  });
});

test("feedback serialization retains retry policy and keeps layout deterministic", () => {
  const feedback = { id: "retry", source: "b", target: "a", feedback: { maxIterations: 3, exitCondition: "approved" } };
  const serialized = serializeFlow({ id: "loop", docs: {} }, [canvasNode("a"), canvasNode("b")], [
    { id: "forward", source: "a", target: "b" },
    feedback
  ]);
  assert.deepEqual(serialized.edges.at(-1), feedback);
  const laidOut = layoutNodes([canvasNode("a"), canvasNode("b")], serialized.edges);
  assert.deepEqual(laidOut.map((node) => node.position), [{ x: 70, y: 90 }, { x: 315, y: 90 }]);
});

test("connection validation centralizes duplicates, branch limits, and warnings", () => {
  const nodes = [
    canvasNode("condition", "condition", "ifElse"),
    canvasNode("yes"),
    canvasNode("no"),
    canvasNode("extra")
  ];
  const yesEdge = { id: "yes-edge", source: "condition", target: "yes", sourceHandle: "true" };

  assert.equal(connectionProblem(nodes, [yesEdge], { source: "condition", target: "yes" }).code, "duplicateConnection");
  assert.equal(connectionProblem(nodes, [yesEdge], { source: "condition", target: "no" }, "true").code, "branchUsed");
  assert.equal(connectionProblem(nodes, [yesEdge], { source: "condition", target: "no" }, "false").valid, true);

  const full = connectionProblem(nodes, [
    yesEdge,
    { id: "no-edge", source: "condition", target: "no", sourceHandle: "false" }
  ], { source: "condition", target: "extra" });
  assert.equal(full.code, "ifElseFull");
  assert.equal(connectionProblemMessage(full, copy), "分支已满");

  const feedback = connectionProblem(nodes, [
    yesEdge,
    { id: "no-edge", source: "condition", target: "no", sourceHandle: "false" }
  ], {
    source: "condition",
    target: "extra",
    feedback: { maxIterations: 2, exitCondition: "done" }
  });
  assert.equal(feedback.valid, true);
});

test("graph helpers keep reconnects immutable and layout deterministic", () => {
  const edges = [{ id: "edge", source: "a", target: "b" }];
  const reconnected = reconnectFlowEdge(edges[0], { source: "a", target: "c" }, edges);
  assert.notEqual(reconnected, edges);
  assert.equal(edges[0].target, "b");
  assert.equal(reconnected[0].target, "c");

  const laidOut = layoutNodes(
    [canvasNode("a"), canvasNode("b"), canvasNode("c")],
    [{ id: "ab", source: "a", target: "b" }, { id: "bc", source: "b", target: "c" }]
  );
  assert.deepEqual(laidOut.map((node) => node.position), [
    { x: 70, y: 90 },
    { x: 315, y: 90 },
    { x: 560, y: 90 }
  ]);
});

test("logic snapshots contain semantic content without canvas-only metadata", () => {
  const snapshot = JSON.parse(logicSnapshot({
    workflowContent: "# Flow",
    docs: { condition: "condition/STEP.md" },
    nodes: [{ id: "condition", kind: "condition", data: { label: "Ready?", gateType: "ifElse", instructions: "Check it" } }],
    edges: [{ id: "yes", source: "condition", target: "output", sourceHandle: "true" }]
  }));

  assert.equal(snapshot.nodes[0].gateType, "ifElse");
  assert.equal(snapshot.nodes[0].content, "Check it");
  assert.equal(snapshot.edges[0].sourceHandle, "true");
});

test("portable JSON excludes machine-specific state and round-trips branch handles", () => {
  const original = {
    id: "portable", name: "Review", workflowContent: "# Document", docs: { route: "route/STEP.md" },
    nodes: [{ id: "route", kind: "condition", data: { gateType: "ifElse" } }, { id: "ship", kind: "output" }],
    edges: [{ id: "e", source: "route", target: "ship", branch: "true" }],
    docRoot: "/private/path", sessionId: "private", skillPath: "/private/SKILL.md", revision: 99,
    documentBase: { workflow: "private" }, workflowStructureSignature: "private"
  };
  const flow = portableFlow(original);
  const json = serializeFlow(flow, flowToCanvasNodes(flow), flowToCanvasEdges(flow.edges, copy));
  assert.equal(json.edges[0].sourceHandle, "true");
  assert.equal(json.revision, undefined);
  assert.equal(json.workflowContent, original.workflowContent);
  assert.deepEqual(json.docs, original.docs);
  assert.doesNotMatch(JSON.stringify(json), /private/);
  assert.equal(original.revision, 99);
  assert.throws(() => portableFlow({ ...original, nodes: [null] }), /nodes and edges/);
  assert.throws(() => portableFlow({ ...original, edges: [null] }), /nodes and edges/);
});
