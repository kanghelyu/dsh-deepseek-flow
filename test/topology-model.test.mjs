import assert from "node:assert/strict";
import test from "node:test";
import {
  applyReviewedTopology,
  documentsChanged,
  mergeDocumentEdits,
  refreshCanvasDocuments,
  topologyDiff,
  topologyProjection,
  topologySignature,
  topologySyncDecision
} from "../lib/topology-model.js";

function flowFixture() {
  return {
    id: "topology-flow",
    name: "Topology flow",
    revision: 4,
    workflowDoc: "WORKFLOW.md",
    workflowContent: "# Saved workflow",
    docs: { input: "01-input/STEP.md", output: "02-output/STEP.md" },
    nodes: [
      { id: "input", kind: "input", position: { x: 0, y: 0 }, data: { label: "Input", instructions: "# Saved input" } },
      { id: "output", kind: "output", position: { x: 240, y: 0 }, data: { label: "Output", instructions: "# Saved output" } }
    ],
    edges: [{ id: "e1", source: "input", target: "output" }],
    inputs: ["input"],
    outputs: ["output"]
  };
}

test("topology signatures ignore Markdown and node positions, but detect boxes, arrows and labels", () => {
  const saved = flowFixture();
  const markdownOnly = structuredClone(saved);
  markdownOnly.workflowContent = "# Changed workflow";
  markdownOnly.nodes[0].data.instructions = "# Changed input";
  markdownOnly.nodes[0].position.x = 48;
  assert.equal(topologySignature(markdownOnly), topologySignature(saved));

  const moved = structuredClone(markdownOnly);
  moved.nodes[1].data.label = "Renamed output";
  moved.edges.push({ id: "e2", source: "input", target: "output", label: "manual" });
  const diff = topologyDiff(saved, moved);
  assert.equal(diff.changed, true);
  assert.deepEqual(diff.nodes.changed, ["output"]);
  assert.deepEqual(diff.edges.added, ["e2"]);
});

test("topology signatures preserve bounded feedback policy and reviewed topology", () => {
  const flow = flowFixture();
  flow.edges.push({ id: "retry", source: "output", target: "input", feedback: { maxIterations: 2, exitCondition: "accepted" } });
  const changed = structuredClone(flow);
  changed.edges.at(-1).feedback.maxIterations = 3;
  assert.notEqual(topologySignature(flow), topologySignature(changed));
  const rebuilt = applyReviewedTopology(flow, flow, topologyProjection(changed));
  assert.deepEqual(rebuilt.edges.at(-1).feedback, { maxIterations: 3, exitCondition: "accepted" });
});

test("Markdown auto-save keeps persisted topology and documents for draft-removed nodes", () => {
  const saved = flowFixture();
  const editor = structuredClone(saved);
  editor.workflowContent = "# Edited workflow";
  editor.docs = { input: "custom/STEP.md" };
  const canvasNodes = [{
    ...editor.nodes[0],
    position: { x: 999, y: 999 },
    data: { ...editor.nodes[0].data, kind: "input", instructions: "# Edited input" }
  }];
  const merged = mergeDocumentEdits(saved, editor, canvasNodes);
  assert.deepEqual(topologyProjection(merged), topologyProjection(saved));
  assert.equal(merged.workflowContent, "# Edited workflow");
  assert.equal(merged.nodes[0].data.instructions, "# Edited input");
  assert.equal(merged.nodes[0].position.x, 0);
  assert.equal(merged.docs.input, "custom/STEP.md");
  assert.equal(merged.docs.output, "02-output/STEP.md");
});

test("reviewed topology preserves latest existing Markdown and initializes new boxes safely", () => {
  const current = flowFixture();
  current.workflowContent = "# Latest workflow edit";
  current.nodes[1].data.instructions = "# Latest output edit";
  const draft = structuredClone(current);
  draft.nodes.splice(1, 0, {
    id: "check",
    kind: "agent",
    position: { x: 120, y: 0 },
    data: { label: "Check", prompt: "# Draft check" }
  });
  draft.edges = [
    { id: "e1", source: "input", target: "check" },
    { id: "e2", source: "check", target: "output" }
  ];
  const reviewed = topologyProjection(draft);
  const rebuilt = applyReviewedTopology(current, draft, reviewed);
  assert.deepEqual(rebuilt.nodes.map((node) => node.position), draft.nodes.map((node) => node.position));
  assert.equal(rebuilt.workflowContent, "# Latest workflow edit");
  assert.equal(rebuilt.nodes.find((node) => node.id === "output").data.instructions, "# Latest output edit");
  assert.equal(rebuilt.nodes.find((node) => node.id === "check").data.prompt, "# Draft check");
  assert.deepEqual(rebuilt.edges.map((edge) => edge.id), ["e1", "e2"]);
});

test("Session-saved topology is adopted without a redundant canvas review", () => {
  const base = flowFixture();
  const remote = structuredClone(base);
  remote.revision = 5;
  remote.nodes[1].data.label = "Main Session update";
  const matchingDraft = structuredClone(remote);
  matchingDraft.revision = 4;
  assert.equal(topologySyncDecision(base, matchingDraft, remote), "already-persisted");
  assert.equal(topologySyncDecision(base, base, remote), "remote-advanced-clean");

  const localDraft = structuredClone(base);
  localDraft.nodes[0].data.label = "Local canvas update";
  assert.equal(topologySyncDecision(base, localDraft, remote), "conflict");

  const documentOnly = structuredClone(base);
  documentOnly.revision = 6;
  documentOnly.workflowContent = "# New Markdown";
  assert.equal(topologySyncDecision(base, localDraft, documentOnly), "documents-only");
});

test("RSI refreshes stale canvas and undo documents while keeping unsaved topology", () => {
  const saved = flowFixture();
  const incoming = structuredClone(saved);
  incoming.nodes[0].data.instructions = "# Read revised inputs";
  incoming.docs.input = "new-input/STEP.md";
  const canvas = [
    { id: "input", position: { x: 51, y: 39 }, data: { ...saved.nodes[0].data, kind: "input", label: "Draft label" } },
    { id: "new", data: { label: "Check", kind: "agent", prompt: "Preserve my new step" } }
  ];
  const latest = refreshCanvasDocuments(canvas, incoming);
  assert.equal(latest[0].data.label, "Draft label");
  assert.equal(latest[0].data.instructions, "# Read revised inputs");
  assert.equal(latest[0].data.docPath, "new-input/STEP.md");
  assert.equal(latest[1].data.prompt, "Preserve my new step");
  assert.deepEqual(latest[0].position, canvas[0].position);
  assert.equal(latest.length, 2);
  assert.equal(documentsChanged(incoming, mergeDocumentEdits(incoming, incoming, latest)), false);
  assert.equal(documentsChanged(incoming, mergeDocumentEdits(incoming, incoming, canvas)), true);
  assert.equal(documentsChanged(incoming, { ...incoming, workflowContent: "# Changed" }), true);
  assert.equal(documentsChanged(incoming, { ...incoming, docs: saved.docs }), true);
});
