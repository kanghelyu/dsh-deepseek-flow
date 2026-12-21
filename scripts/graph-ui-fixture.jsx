// Browser-only fixture for scripts/graph-ui-smoke.mjs. Mounts the real
// GraphCanvas so wheel zoom, pan drag and focusNode can be exercised in Edge.
import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import { GraphCanvas } from "../src/client/graph-canvas.js";
import { styles } from "../src/client/styles.js";

const style = document.createElement("style");
style.textContent = styles + `
:root{--dsw-alias-border-l1:#d0d5dd;--dsw-alias-border-l2:#98a2b3;--dsw-alias-bg-base:#f5f6f8;--dsw-alias-bg-layer-1:#ffffff;--dsw-alias-bg-layer-2:#f2f4f7;--dsw-alias-brand-primary:#4d6bfe;--dsw-alias-state-business-primary:#4d6bfe;--dsw-alias-label-primary-inverse:#ffffff;--dsw-alias-label-primary:#101828;--dsw-alias-label-secondary:#475467;--dsw-alias-state-success-primary:#067647;--dsw-alias-state-warn-primary:#b54708;--dsw-alias-state-error-primary:#b42318}
html,body{margin:0;width:100%;background:#f5f6f8}
#root{width:100%;height:1800px}
#graph-fixture{width:1000px;height:700px;display:flex;padding:20px;box-sizing:border-box}
`;
document.head.append(style);

const copy = {
  nodeKind: { input: "Input", output: "Output", agent: "Agent", mapAgent: "Map Agent", condition: "Condition", merge: "Merge" },
  gateType: { ifElse: "IF / ELSE", and: "AND", or: "OR", not: "NOT", nand: "NAND", nor: "NOR", xor: "XOR", xnor: "XNOR" },
  liveRunStepStatus: { running: "Running", done: "Done", failed: "Failed" },
  feedbackEdgeLabel: "Retry",
  branchLabel: { true: "Yes", false: "No" }
};

const baseNodes = [
  { id: "start", type: "flow", position: { x: 0, y: 0 }, data: { label: "Start", kind: "input" } },
  { id: "middle", type: "flow", position: { x: 520, y: 330 }, data: { label: "Middle", kind: "agent", prompt: "Do the middle work" } },
  { id: "end", type: "flow", position: { x: 1080, y: 0 }, data: { label: "End", kind: "output" } }
];
const edges = [
  { id: "edge-1", source: "start", target: "middle" },
  { id: "edge-2", source: "middle", target: "end" }
];

function App() {
  const [nodes, setNodes] = useState(baseNodes);
  const [run, setRun] = useState(null);
  const onInit = useCallback((api) => { window.__graph.api = api; }, []);
  window.__graph.setState = (next) => {
    if (next.nodes) setNodes(next.nodes);
    if (next.run !== undefined) setRun(next.run);
  };
  return React.createElement("div", { id: "graph-fixture" },
    React.createElement(GraphCanvas, {
      nodes, edges, copy, run, onInit,
      fitLabel: "Fit all", zoomInLabel: "Zoom in", zoomOutLabel: "Zoom out"
    })
  );
}

window.__graph = { api: null, setState: null, baseNodes };
createRoot(document.getElementById("root")).render(React.createElement(App));
