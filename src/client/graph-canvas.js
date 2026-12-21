import React, { useState, useEffect, useMemo, useCallback } from "react";
import { gateBranchForEdge, normalizeGateType } from "../../lib/condition-gates.js";
import { isFeedbackEdge } from "../../lib/graph-analysis.js";
import { branchDisplayLabel } from "./graph-model.js";

function FlowNode({ data, selected, copy, runStatus }) {
  const kind = data.kind ?? "agent";
  const kindLabel = kind === "condition"
    ? `${copy.nodeKind[kind]} · ${copy.gateType[normalizeGateType(data.gateType)]}`
    : copy.nodeKind[kind] ?? kind;
  const preview = String(data.prompt ?? data.instructions ?? "").replace(/^# [^\n]*\n+/, "").trim();
  const children = [
    React.createElement("div", { key: "kind", className: "df-node__kind" }, kindLabel),
    React.createElement("div", { key: "label", className: "df-node__label" }, String(data.label ?? kind)),
    preview ? React.createElement("div", { key: "prompt", className: "df-node__prompt" }, preview) : null,
    data.docPath ? React.createElement("div", { key: "file", className: "df-node__file" }, String(data.docPath)) : null,
    runStatus
      ? React.createElement("span", { key: "run", className: `df-node__run is-${runStatus}` }, String(copy.liveRunStepStatus?.[runStatus] ?? runStatus))
      : null
  ];
  return React.createElement("div", { className: `df-node df-node--${kind}${selected ? " is-selected" : ""}` }, children);
}

const GRAPH_NODE_WIDTH = 208;
const GRAPH_NODE_HEIGHT = 116;
export const GRAPH_MIN_ZOOM = 0.1;
const GRAPH_MAX_ZOOM = 2.5;

function runStepMap(run) {
  const steps = run?.steps;
  if (!steps) return new Map();
  if (Array.isArray(steps)) return new Map(steps.filter((step) => step?.stepId).map((step) => [step.stepId, step]));
  if (typeof steps === "object") return new Map(Object.entries(steps));
  return new Map();
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

// 连接目标命中：整个节点框都是可释放区域（松手位置只选目标，箭头仍吸附到左侧输入点）。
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
  const bend = reverse
    ? Math.max(108, Math.abs(end.x - start.x) * 0.56) + lane * 28
    : Math.max(54, Math.abs(end.x - start.x) * 0.46) + lane * 16;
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
    path: reverse
      ? `M ${start.x} ${start.y} C ${start.x + bend} ${start.y + lift}, ${end.x - bend} ${end.y + lift}, ${end.x} ${end.y}`
      : `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`
  };
}

export function GraphCanvas({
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
  const rootRef = React.useRef(null);
  const cleanupRef = React.useRef(null);
  const viewportRef = React.useRef({ x: 32, y: 32, zoom: 0.8 });
  const viewportAnimationRef = React.useRef(null);
  const markerIdRef = React.useRef(`df-arrow-${Math.random().toString(36).slice(2, 10)}`);
  const [viewport, setViewport] = useState({ x: 32, y: 32, zoom: 0.8 });
  const [panning, setPanning] = useState(false);
  const [draggingNode, setDraggingNode] = useState(null);
  // 拖拽期间的位置只存在本地：每帧只重渲染画布自身，松手才一次性提交给父组件，
  // 避免整个 Studio（序列化、拓扑签名、检查器）跟着每个 pointermove 重算。
  const [liveDrag, setLiveDrag] = useState(null);
  const [connectionDraft, setConnectionDraft] = useState(null);
  const renderNodes = useMemo(() => liveDrag
    ? nodes.map((node) => node.id === liveDrag.id ? { ...node, position: liveDrag.position } : node)
    : nodes, [nodes, liveDrag]);
  const runSteps = useMemo(() => runStepMap(run), [run]);
  const runIsActive = run?.status === "running";
  // fitView/focusNode 读取 ref 而不是闭包里的 nodes，从而保持引用稳定：
  // onInit 只触发一次，父组件不必因节点增删而反复 setState。
  const nodesRef = React.useRef(renderNodes);
  useEffect(() => {
    nodesRef.current = renderNodes;
  }, [renderNodes]);
  const byId = useMemo(() => new Map(renderNodes.map((node) => [node.id, node])), [renderNodes]);

  const updateViewport = useCallback((value) => {
    setViewport((current) => {
      const next = typeof value === "function" ? value(current) : value;
      viewportRef.current = next;
      return next;
    });
  }, []);

  const cancelViewportAnimation = useCallback(() => {
    const active = viewportAnimationRef.current;
    if (!active) return;
    cancelAnimationFrame(active.frame);
    viewportAnimationRef.current = null;
  }, []);

  const animateViewport = useCallback((target, duration = 0) => {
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

  const stopGesture = useCallback(() => {
    cancelViewportAnimation();
    cleanupRef.current?.();
    cleanupRef.current = null;
    setPanning(false);
    setDraggingNode(null);
    setLiveDrag(null);
  }, [cancelViewportAnimation]);

  useEffect(() => stopGesture, [stopGesture]);

  const fitView = useCallback((options = {}) => {
    const rect = rootRef.current?.getBoundingClientRect();
    const nodes = nodesRef.current;
    if (!rect || nodes.length === 0) return;
    const requestedIds = new Set((options.nodes ?? []).map((node) => typeof node === "string" ? node : node?.id).filter(Boolean));
    const visibleNodes = requestedIds.size > 0 ? nodes.filter((node) => requestedIds.has(node.id)) : nodes;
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

  const focusNode = useCallback((id, options = {}) => {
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

  // 当前视口中心的世界坐标：父组件用它把新建流程框放到用户正在看的位置。
  const screenCenter = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 160, y: 120 };
    const view = viewportRef.current;
    return {
      x: Math.round((rect.width / 2 - view.x) / view.zoom - GRAPH_NODE_WIDTH / 2),
      y: Math.round((rect.height / 2 - view.y) / view.zoom - GRAPH_NODE_HEIGHT / 2)
    };
  }, []);

  useEffect(() => {
    onInit?.({ fitView, focusNode, screenCenter });
  }, [fitView, focusNode, onInit, screenCenter]);

  const screenToWorld = useCallback((clientX, clientY) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - viewport.x) / viewport.zoom,
      y: (clientY - rect.top - viewport.y) / viewport.zoom
    };
  }, [viewport]);

  const zoomAtCenter = useCallback((factor) => {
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

  const beginPan = useCallback((event) => {
    if (event.button !== 0 || event.target.closest?.(".df-graph__node,.df-graph__controls")) return;
    event.preventDefault();
    stopGesture();
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = viewportRef.current;
    setPanning(true);
    let moved = false;
    // 走 updateViewport 保证 viewportRef 与 state 同步：后续 fitView 动画
    // 从 ref 取起点，漏同步会造成视图突跳。
    const move = (next) => {
      const dx = next.clientX - startX;
      const dy = next.clientY - startY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      updateViewport({ x: origin.x + dx, y: origin.y + dy, zoom: origin.zoom });
    };
    // 只有「原地单击空白处」才取消选中；单纯平移视图不打断当前选中。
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

  const beginNodeDrag = useCallback((node, event) => {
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

  const beginConnection = useCallback((source, event) => {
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

  // 画布滚轮/手势：原生 non-passive 监听，preventDefault 才真正生效。
  // 画布内滚轮统一用于以指针为中心缩放；不区分鼠标或触控板，也不拿滚轮平移。
  useEffect(() => {
    const canvas = rootRef.current;
    if (!canvas) return undefined;
    const onCanvasWheel = (event) => {
      event.preventDefault();
      cancelViewportAnimation();
      const deltaY = Number.isFinite(event.deltaY) ? event.deltaY : 0;
      const deltaX = Number.isFinite(event.deltaX) ? event.deltaX : 0;
      // Use the dominant axis so a tilt wheel, Shift+wheel or a horizontal
      // trackpad swipe still zooms instead of silently doing nothing.
      const delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
      if (!delta) return;
      const rect = canvas.getBoundingClientRect();
      const cursorX = event.clientX - rect.left;
      const cursorY = event.clientY - rect.top;
      // deltaMode: 0 = pixel, 1 = line, 2 = page. Normalize so a wheel notch
      // feels the same across browsers/trackpads; ctrl/meta pinch is the same
      // path because the factor only depends on normalized deltaY.
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
      const factor = Math.exp(-delta * unit * 0.0012);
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
    // A running gate has not selected either branch yet. A feedback arrow
    // requires a later visit to its target, not just two green endpoints.
    const traversed = !isFeedbackEdge(edge) || (run?.history ?? []).some((event, index, history) =>
      event.stepId === edge.target && event.status === "running" &&
      history.slice(0, index).some((prior) => prior.stepId === edge.source && ["done", "failed"].includes(prior.status)));
    const reached = traversed && (sourceRun === "done" || (isFeedbackEdge(edge) && sourceRun === "failed"));
    const edgeRunActive = runIsActive && reached && targetRun === "running";
    const edgeRunDone = reached && targetRun === "done";
    const edgeRunFailed = reached && targetRun === "failed";
    const edgeRunClass = edgeRunActive ? " is-run-active" : edgeRunFailed ? " is-run-failed" : edgeRunDone ? " is-run-done" : "";
    const displayLabel = isFeedbackEdge(edge)
      ? `${copy.feedbackEdgeLabel} ${edge.feedback?.maxIterations ?? "?"}`
      : edge.autoLogicLabel
        ? branchDisplayLabel(gateBranchForEdge(edge), copy)
        : edge.label;
    edgeElements.push(
      React.createElement("g", { key: edge.id, className: "df-graph__edge-group", "data-edge-id": edge.id },
        React.createElement("path", {
          className: `df-graph__edge${isFeedbackEdge(edge) ? " is-feedback" : ""}${selected ? " is-selected" : ""}${edgeRunClass}`,
          d: geometry.path,
          markerEnd: `url(#${markerIdRef.current})`
        }),
        React.createElement("path", {
          className: "df-graph__edge-hit",
          d: geometry.path,
          onPointerDown: (event) => event.stopPropagation(),
          onClick: (event) => {
            event.stopPropagation();
            onEdgeSelect?.(edge.id);
          }
        }),
        displayLabel ? React.createElement("g", { transform: `translate(${geometry.label.x} ${geometry.label.y})` },
          React.createElement("rect", { className: "df-graph__label-bg", x: -18, y: -10, width: 36, height: 20, rx: 7 }),
          React.createElement("text", { className: "df-graph__label", x: 0, y: 1 }, String(displayLabel))
        ) : null
      )
    );
  }
  if (connectionDraft) {
    const bend = Math.max(54, Math.abs(connectionDraft.end.x - connectionDraft.start.x) * 0.46);
    edgeElements.push(React.createElement("path", {
      key: "connection-draft",
      className: "df-graph__connection",
      d: `M ${connectionDraft.start.x} ${connectionDraft.start.y} C ${connectionDraft.start.x + bend} ${connectionDraft.start.y}, ${connectionDraft.end.x - bend} ${connectionDraft.end.y}, ${connectionDraft.end.x} ${connectionDraft.end.y}`
    }));
  }

  return React.createElement("div", {
    ref: rootRef,
    className: `df-canvas${panning ? " is-panning" : ""}`,
    onPointerDown: beginPan
  },
    React.createElement("div", {
      className: `df-graph__stage${viewport.zoom < 0.72 ? " is-overview" : ""}`,
      style: {
        transform: `translate(${viewport.x}px,${viewport.y}px) scale(${viewport.zoom})`,
        "--df-node-title": `${clamp(12 / viewport.zoom, 14, 32)}px`,
        "--df-node-meta": `${clamp(9 / viewport.zoom, 10, 17)}px`
      }
    },
      React.createElement("svg", { className: "df-graph__edges", width: 1, height: 1, "aria-label": "Workflow arrows" },
        React.createElement("defs", null,
          React.createElement("marker", {
            id: markerIdRef.current,
            markerWidth: 10,
            markerHeight: 10,
            refX: 9,
            refY: 5,
            orient: "auto",
            markerUnits: "strokeWidth",
            viewBox: "0 0 10 10"
          }, React.createElement("path", { d: "M 0 0 L 10 5 L 0 10 Z", fill: "var(--df-brand)" }))
        ),
        edgeElements
      ),
      renderNodes.map((node) => {
        const runStatus = runSteps.get(node.id)?.status ?? null;
        return React.createElement("div", {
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
          React.createElement(FlowNode, { data: node.data, selected: selectedNode === node.id, copy, runStatus }),
          React.createElement("button", {
            type: "button",
            className: "df-graph__handle df-graph__handle--target",
            "data-df-target-id": node.id,
            "aria-label": `Connect into ${String(node.data.label ?? node.id)}`,
            onPointerDown: (event) => event.stopPropagation()
          }),
          React.createElement("button", {
            type: "button",
            className: "df-graph__handle df-graph__handle--source",
            "data-df-source-id": node.id,
            "aria-label": `Connect from ${String(node.data.label ?? node.id)}`,
            onPointerDown: (event) => beginConnection(node.id, event)
          })
        );
      })
    ),
    React.createElement("div", { className: "df-graph__controls" },
      React.createElement("button", { type: "button", title: zoomInLabel, "aria-label": zoomInLabel, onClick: () => zoomAtCenter(1.2) }, "+"),
      React.createElement("button", { type: "button", title: zoomOutLabel, "aria-label": zoomOutLabel, onClick: () => zoomAtCenter(1 / 1.2) }, "−"),
      React.createElement("button", { type: "button", title: fitLabel, "aria-label": fitLabel, onClick: () => fitView({}) }, "⊙")
    )
  );
}
