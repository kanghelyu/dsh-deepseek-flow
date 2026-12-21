// DeepSeekFlow Client — 流程图编辑器（每个 session 独立视图）
// 挂载点：conversation.view slot（Chat 旁的视图入口），inject 提供当前 sessionId
// 主题：全部使用 dsw alias token（--dsw-alias-*），明暗主题自动跟随 webui

import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback } from "react";
import {
  CONDITION_GATE_TYPES,
  conditionGateType,
  gateBranchForEdge,
  normalizeGateType
} from "../../lib/condition-gates.js";
import { stepPrompt } from "../../lib/step-prompts.js";
import { isFeedbackEdge } from "../../lib/graph-analysis.js";
import { LOGIC_PREDICATES, gateRule } from "../../lib/logic-semantics.js";
import {
  documentsChanged,
  mergeDocumentEdits,
  refreshCanvasDocuments,
  topologyDiff,
  topologyProjection,
  topologySignature,
  topologySyncDecision
} from "../../lib/topology-model.js";
import { GraphCanvas, GRAPH_MIN_ZOOM } from "./graph-canvas.js";
import { browserLanguage, localeLanguage, text } from "./i18n.js";
import {
  branchDisplayLabel,
  connectionProblem,
  connectionProblemMessage,
  flowToCanvasEdges,
  flowToCanvasNodes,
  graphSnapshot,
  liveProgress,
  layoutNodes,
  portableFlow,
  reconnectFlowEdge,
  serializeFlow
} from "./graph-model.js";
import { styles } from "./styles.js";
import { flowSkillSource } from "./skill-menu.js";
import { HubPanel, HubViewSwitch } from "./hub-panel.js";


function loadPositionOverrides(flowId) {
  try {
    return JSON.parse(localStorage.getItem(`deepseek-flow:positions:${flowId}`) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

const inject = ["slots", "connection", "locale"];
const CLIENT_REV = "__DEEPSEEK_FLOW_CLIENT_REV__";


// ============ API ============
async function remoteCall(connection, endpoint, args = {}) {
  const result = await connection.rpc.call("/api", endpoint, { args });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function newRequestId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    // Older embedded WebViews may not expose crypto.randomUUID.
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


// Canvas rendering and graph transformations live in focused, independently testable modules.
const PANEL_COLLAPSE_THRESHOLD = 108;
const LEFT_PANEL_DEFAULT = 264;
const RIGHT_PANEL_DEFAULT = 380;
const ASSISTANT_DEFAULT = 240;
const ASSISTANT_COLLAPSE_THRESHOLD = 118;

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
    // Private browsing or a locked-down WebView can reject persistence.
  }
}

// Step IDs (including "workflow" and "input") repeat across skills.
const reviewKey = (flowId, target) => JSON.stringify([flowId, target]);

// ============ Studio ============
// Keep Escape local to the modal even while Harness handles Agent shortcuts.
function dismissDialog(event, busy = false) {
  if (event.key !== "Escape" || event.nativeEvent?.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  if (!busy) event.currentTarget.close();
}

function VersionHistory({ connection, sessionId, current, t, onRestore, onClose }) {
  const dialog = React.useRef(null);
  const [versions, setVersions] = useState(null);
  const [revision, setRevision] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const request = useCallback((options) => remoteCall(connection, "dflow/versions", {
    request: { sessionId, flowId: current.id, ...options }
  }), [connection, sessionId, current.id]);

  useEffect(() => {
    let closed = false;
    dialog.current.showModal();
    request({}).then((list) => {
      if (closed) return;
      setVersions(list);
      setRevision(list[0]?.revision ?? null);
    }).catch((reason) => { if (!closed) setError(String(reason)); });
    return () => { closed = true; };
  }, [request]);

  useEffect(() => {
    if (revision === null) return;
    let stale = false;
    setPreview(null);
    setError("");
    request({ revision }).then((flow) => {
      if (!stale) setPreview(flow);
    }).catch((reason) => { if (!stale) setError(String(reason)); });
    return () => { stale = true; };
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
  return React.createElement("dialog", {
    ref: dialog, className: "df-confirm df-versions", "aria-label": t.versions, onClose,
    onKeyDown: (event) => dismissDialog(event, saving),
    onCancel: (event) => { if (saving) event.preventDefault(); }
  },
    React.createElement("h3", null, `${t.versions} · ${current.name} · r${current.revision}`),
    error && React.createElement("p", { role: "alert" }, error),
    React.createElement("p", null, t.versionRetention),
    versions?.length === 0 && React.createElement("p", null, t.noVersions),
    versions?.length > 0 && React.createElement("select", {
      value: revision, disabled: saving, "aria-label": t.versions,
      onChange: (event) => setRevision(Number(event.target.value))
    }, versions.map((item) => {
      const label = item.original ? (item.revision === 1 ? t.originalVersion : t.earliestVersion)
        : item.source === "rsi" ? t.candidateScore : item.source === "restore" ? t.restoredVersion
          : item.source === "rollback" ? t.rsiRolledBack : "";
      const date = Number.isFinite(Date.parse(item.updatedAt)) ? new Date(item.updatedAt).toLocaleString() : "";
      return React.createElement("option", { key: item.revision, value: item.revision },
        [`r${item.revision}`, label, date, item.name].filter(Boolean).join(" · "));
    })),
    preview && React.createElement("div", { className: "df-versions__docs" },
      React.createElement("pre", null, preview.workflowContent),
      preview.nodes.map((node) => React.createElement("details", { key: node.id },
        React.createElement("summary", null, preview.docs?.[node.id] ?? node.id),
        React.createElement("pre", null, node.data?.prompt ?? node.data?.instructions)))),
    React.createElement("div", { className: "df-confirm__actions" },
      React.createElement("button", { className: "df-btn", onClick: onClose, disabled: saving }, t.closeScores),
      React.createElement("button", {
        className: "df-btn is-primary", "data-df-action": "restore-version", onClick: restore,
        disabled: saving || !preview || preview.revision !== revision
      }, t.restoreVersion))
  );
}

function Studio({ connection, sessionId, language }) {
  const t = useMemo(() => text(language), [language]);
  const [flows, setFlows] = useState([]);
  // 全部历史工作流（跨 Session + 共享模板）的轻量元数据，供下拉菜单分组展示。
  const [allFlows, setAllFlows] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [activeDoc, setActiveDoc] = useState("workflow");
  const [wideDocs, setWideDocs] = useState(() => storedBoolean("deepseek-flow:left-open", window.innerWidth > 1040));
  const [wideInspector, setWideInspector] = useState(() => storedBoolean("deepseek-flow:right-open", window.innerWidth > 1040));
  const [documentWidth, setDocumentWidth] = useState(() => storedNumber("deepseek-flow:left-width", LEFT_PANEL_DEFAULT));
  const [inspectorWidth, setInspectorWidth] = useState(() => storedNumber("deepseek-flow:right-width", RIGHT_PANEL_DEFAULT));
  const [studioWidth, setStudioWidth] = useState(() => Math.max(640, Number(window.innerWidth) || 1200));
  // Use the actual tab width, which can be much smaller than the browser.
  // Narrow layouts must not overwrite the user's desktop panel preferences.
  const [compactDocs, setCompactDocs] = useState(false);
  const [compactInspector, setCompactInspector] = useState(false);
  const [documentsOpen, setDocumentsOpen] = studioWidth < 980
    ? [compactDocs, setCompactDocs] : [wideDocs, setWideDocs];
  const [inspectorOpen, setInspectorOpen] = studioWidth < 900
    ? [compactInspector, setCompactInspector] : [wideInspector, setWideInspector];
  const [message, setMessage] = useState(t.ready);
  const [dirty, setDirty] = useState(false);
  const [flowInstance, setFlowInstance] = useState(null);
  const [historyBase, setHistoryBase] = useState(null);
  const [liveState, setLiveState] = useState(null);
  const refreshRef = React.useRef(null);
  const scoresRef = React.useRef(null);
  // 常驻 skill：undefined=加载中/未知；null=尚未首次选择；true/false=已持久化选择。
  const [resident, setResident] = useState(undefined);
  const [residentBusy, setResidentBusy] = useState(false);
  const [residentPromptOpen, setResidentPromptOpen] = useState(false);
  const [gatePickerOpen, setGatePickerOpen] = useState(false);
  const [pendingConnection, setPendingConnection] = useState(null);
  const [feedbackConnectionMode, setFeedbackConnectionMode] = useState(false);
  const [connectionWarning, setConnectionWarning] = useState(null);
  const [assistantOpen, setAssistantOpen] = useState(() => storedBoolean("deepseek-flow:assistant-open", false));
  const [assistantHeight, setAssistantHeight] = useState(() => storedNumber("deepseek-flow:assistant-height", ASSISTANT_DEFAULT));
  const [assistantBusy, setAssistantBusy] = useState(null);
  // 需求：busy 按文档隔离（per-target），切文档后按钮回到初始态，可并发发起其他文档的优化。
  const [runningDocs, setRunningDocs] = useState(() => new Map());
  const [assistModel, setAssistModel] = useState("");
  // 模型选择必须连同 provider 一起传给 Host：不同 provider 下同名模型不是同一个东西，
  // 只传模型名会让 Host 错误地落到会话默认 provider 上。
  const [assistProvider, setAssistProvider] = useState(null);
  const [assistEffort, setAssistEffort] = useState("");
  const [assistMenuOpen, setAssistMenuOpen] = useState(false);
  const [assistMenuPage, setAssistMenuPage] = useState(null);
  const [assistModelOptions, setAssistModelOptions] = useState(null);
  const [assistantInstruction, setAssistantInstruction] = useState(() => {
    try {
      return window.localStorage.getItem("deepseek-flow:assistant-instruction") ?? "";
    } catch {
      return "";
    }
  });
  const [validationResult, setValidationResult] = useState(null);
  const [findingFilter, setFindingFilter] = useState(null);
  const [optimizationProposal, setOptimizationProposal] = useState(null);
  const [assistantDraft, setAssistantDraft] = useState("");
  // 需求 6：每个文档的优化方案独立保留（切文档不丢、并发互不覆盖）。
  const proposalStoreRef = React.useRef(new Map());
  // 所有活动轮询的取消函数集合：单槽 ref 会让并发任务的轮询互相取消（按钮卡死），
  // 也会让「历史恢复」派生的轮询在卸载后泄漏成每 3 秒一次的空转。
  const pollsRef = React.useRef(new Set());
  // 上次落盘的草稿负载：内容没变就不发 RPC、不写盘。
  const lastDraftPayloadRef = React.useRef(null);
  const topologyPollRef = React.useRef(null);
  const [cancelConfirm, setCancelConfirm] = useState(null);
  const [topologyApplyConfirm, setTopologyApplyConfirm] = useState(false);
  const [topologyApplyBusy, setTopologyApplyBusy] = useState(false);
  const [persistedTopologySignature, setPersistedTopologySignature] = useState("");
  const [deleteFlowConfirm, setDeleteFlowConfirm] = useState(false);
  const [deleteFlowBusy, setDeleteFlowBusy] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [hubMounted, setHubMounted] = useState(false);
  const [hubBusy, setHubBusy] = useState(false);
  // 带未应用拓扑草稿时切换工作流需要显式丢弃确认。
  const [switchFlowTarget, setSwitchFlowTarget] = useState(null);
  // 文档路径输入采用「草稿 + 失焦/回车提交」：避免逐键触发整条保存链路和目录搬运。
  const [docPathDraft, setDocPathDraft] = useState(null);
  const fileRef = React.useRef(null);
  const documentTimerRef = React.useRef(null);
  const fitTimerRef = React.useRef(null);
  const autoFocusRef = React.useRef(null);
  const autoFocusStepIdRef = React.useRef(null);
  const documentWriteChainRef = React.useRef(Promise.resolve());
  const documentRevisionRef = React.useRef(0);
  const persistedRevisionRef = React.useRef(new Map());
  const persistedFlowRef = React.useRef(null);
  const canvasTopologyEditedRef = React.useRef(false);
  const agentFinalizeButtonRef = React.useRef(null);
  const pendingAgentFinalizeRef = React.useRef(null);
  const agentFinalizeBusyRef = React.useRef(false);
  const pendingReviews = React.useRef(new Map());
  const activeAssistRef = React.useRef(null);
  const currentIdRef = React.useRef(null);
  const dirtyRef = React.useRef(false);
  const nodesRef = React.useRef([]);
  const edgesRef = React.useRef([]);
  const historyRef = React.useRef({ past: [], future: [] });
  const studioRef = React.useRef(null);
  const canvasShellRef = React.useRef(null);
  const panelDragRef = React.useRef(null);
  const assistantDragRef = React.useRef(null);
  const assistMenuRef = React.useRef(null);
  // 后台轻量同步：记录最近一次已知的 flow 元数据签名，revision 无变化就不拉全量文档。
  const flowMetaSnapshotRef = React.useRef(null);
  // 初始加载承诺：历史恢复必须等它完成，否则 showFlow 的重置会盖掉恢复的结果（切屏丢失的根因之一）。
  const initialLoadRef = React.useRef(null);
  // 逻辑校验结果按 flowId 存取：切走再切回、拓扑应用后都不再凭空消失。
  const validationStoreRef = React.useRef(new Map());
  // 未应用画布草稿：防抖落盘到 Host ui-state，重启/切屏都可恢复。
  const draftTimerRef = React.useRef(null);
  const draftSavedRef = React.useRef(false);
  const flushDocumentsRef = React.useRef(null);
  const pendingDocumentSnapshotRef = React.useRef(null);

  // flow 元数据签名：id + 归属 + revision，用于后台轻量同步的变更判断。
  const flowMetaSnapshot = useCallback((items) => JSON.stringify(
    (Array.isArray(items) ? items : []).map((flow) => [flow.id, flow.sessionId ?? null, Number(flow.revision) || 0])
  ), []);

  const markCanvasTopologyEdit = useCallback(() => {
    canvasTopologyEditedRef.current = true;
  }, []);

  const fitWholeFlow = useCallback((duration = 260, options = {}) => {
    // Panel resizing is an automatic camera action: while a run is active it
    // must yield to following the current step instead of fitting the whole graph.
    if (options.respectLiveRun && autoFocusStepIdRef.current) return;
    flowInstance?.fitView?.({ padding: 0.18, minZoom: GRAPH_MIN_ZOOM, maxZoom: 1.15, duration });
  }, [flowInstance]);

  const beginPanelResize = useCallback((side, event) => {
    if (event.button !== undefined && event.button !== 0) return;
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
      if (pointerId !== undefined && moveEvent.pointerId !== undefined && moveEvent.pointerId !== pointerId) return;
      const delta = isLeft ? moveEvent.clientX - startX : startX - moveEvent.clientX;
      if (Math.abs(delta) > 3) moved = true;
      lastWidth = Math.max(0, Math.min(maximum, startWidth + delta));
      if (lastWidth > 4) setOpen(true);
      setWidth(Math.max(1, lastWidth));
    };
    const onUp = (upEvent) => {
      if (pointerId !== undefined && upEvent.pointerId !== undefined && upEvent.pointerId !== pointerId) return;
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

  const panelKeyDown = useCallback((side, event) => {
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

  const beginAssistantResize = useCallback((event) => {
    if (event.button !== undefined && event.button !== 0) return;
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
      if (pointerId !== undefined && moveEvent.pointerId !== undefined && moveEvent.pointerId !== pointerId) return;
      const delta = startY - moveEvent.clientY;
      if (Math.abs(delta) > 3) moved = true;
      lastHeight = Math.max(44, Math.min(maximum, startHeight + delta));
      if (lastHeight >= ASSISTANT_COLLAPSE_THRESHOLD) setAssistantOpen(true);
      setAssistantHeight(lastHeight);
    };
    const onUp = (upEvent) => {
      if (pointerId !== undefined && upEvent.pointerId !== undefined && upEvent.pointerId !== pointerId) return;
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

  const showFlow = useCallback((flow, options = {}) => {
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
    // 校验结果与优化方案按 flow/文档存取（validationStoreRef / proposalStoreRef +
    // 下方 [currentId, assistantTarget] 恢复 effect），不再在每次加载时清空：
    // 切屏回来、拓扑应用、后台同步都不该让用户没保存的 AI 结果凭空消失。
    setTopologyApplyConfirm(false);
    setTopologyApplyBusy(false);
    if (options.resetDocument !== false) {
      setSelected(null);
      setActiveDoc("workflow");
    }
  }, [setEdges, setNodes, t]);

  const restorePersistedDraft = useCallback(async (flow) => {
    if (!flow?.id) return;
    try {
      const draft = await remoteCall(connection, "dflow/draftGet", { sessionId, flowId: flow.id });
      if (!draft || !Array.isArray(draft.nodes) || draft.nodes.length === 0) return;
      const persistedRevision = persistedRevisionRef.current.get(flow.id);
      if (Number.isInteger(persistedRevision) && Number(draft.baseRevision) !== persistedRevision) {
        // 基线已前进：草稿大概率已被应用或过期，静默丢弃，避免「应用修改」必然撞 revision 冲突。
        remoteCall(connection, "dflow/draftClear", { sessionId, flowId: flow.id }).catch(() => {});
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
      // 草稿恢复失败不阻塞编辑器。
    }
  }, [connection, sessionId, setEdges, setNodes, t.draftRestored]);

  const loadFlows = useCallback(async () => {
    try {
      // 历史列表与当前列表并行拉取：allFlows 是轻量元数据（不读 Markdown），
      // 数据源为磁盘存储，重启 dsh web / 重启电脑后依然完整。
      const [items, history] = await Promise.all([
        remoteCall(connection, "dflow/list", { sessionId }),
        remoteCall(connection, "dflow/allFlows", { sessionId }).catch(() => [])
      ]);
      const safeItems = Array.isArray(items) ? items : [];
      const safeHistory = Array.isArray(history) ? history : [];
      setFlows(safeItems);
      setAllFlows(safeHistory);
      flowMetaSnapshotRef.current = flowMetaSnapshot(safeItems);
      // 优先恢复本 Session 的激活指针；如果它指向历史/共享工作流，先 activate
      // 导入副本，这样新 Session 在 Studio 里也能直接看到并继续编辑上次的内容。
      const activeEntry = safeHistory.find((entry) => entry.active);
      const activeItem = activeEntry ? safeItems.find((item) => item.id === activeEntry.id) : null;
      let first = safeItems.find((item) => item.id === currentIdRef.current) ?? activeItem ?? safeItems[0] ?? null;
      if (!first && activeEntry) {
        try {
          const activated = await remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: activeEntry.id } });
          if (activated?.flow) {
            first = activated.flow;
            // 导入后刷新当前 Session 列表，使该副本出现在下拉中。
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

  useEffect(() => {
    // 初始加载承诺：历史恢复等它落定后再执行，消除「showFlow 重置 vs 结果恢复」的竞态。
    if (!initialLoadRef.current) initialLoadRef.current = loadFlows().catch(() => {});
  }, [loadFlows]);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await remoteCall(connection, "dflow/resident");
        if (cancelled) return;
        const enabled = typeof response?.enabled === "boolean" ? response.enabled : null;
        setResident(enabled);
        setResidentPromptOpen(enabled === null);
      } catch {
        if (!cancelled) setResident(undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection]);

  useEffect(() => {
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
        if ((next?.activeFlowId && next.activeFlowId !== currentId && (!currentId || persistedFlowRef.current)) ||
            next?.revision > (persistedRevisionRef.current.get(currentId) ?? 0)) {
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
        // Keep the last good projection on a transient RPC failure.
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

  useEffect(() => {
    // 需求 1：从 Host 恢复本 Session 的 assist 结果（切视图/卸载后回来，方案和校验结果不丢）。
    // 先等初始加载完成：showFlow 的结构性重置必须先落定，恢复的结果才不会被覆盖。
    let cancelled = false;
    (async () => {
      try {
        await (initialLoadRef.current ?? Promise.resolve());
        const history = await remoteCall(connection, "dflow/assistHistory", { sessionId });
        if (cancelled || !Array.isArray(history)) return;
        const currentFlowId = currentIdRef.current;
        const seen = new Set();
        for (const entry of history) {
          const flowId = entry.flowId ?? currentFlowId;
          if (!flowId) continue;
          const requestId = entry.key.split(":").pop();
          if (entry.mode === "optimize" && entry.target) {
            const key = reviewKey(flowId, entry.target);
            // History arrives newest first. Never resurrect older proposals.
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
                setMessage(finalEntry.result.summary ? `${t.topologyApplied}：${finalEntry.result.summary}` : t.topologyApplied);
              } else {
                setMessage(t.topologyApplyFailed + String(finalEntry.error ?? ""));
              }
            });
            pollsRef.current.add(topologyPollRef.current);
          }
        }
        // Completed topology changes were loaded from the current document
        // store. An old review result must never change the active workflow.
        const proposal = proposalStoreRef.current.get(reviewKey(currentFlowId, assistantTargetRef.current));
        if (proposal && typeof proposal.suggestedContent === "string") {
          setOptimizationProposal(proposal);
          setAssistantDraft(proposal.suggestedContent);
        }
      } catch {
        // 历史恢复失败不阻塞编辑器。
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection, sessionId]);

  useEffect(() => {
    const element = studioRef.current;
    if (!element) return undefined;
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

  // 助手模型菜单：点击菜单外任意位置关闭（此前只有再点一次按钮才能关）。
  useEffect(() => {
    if (!assistMenuOpen) return undefined;
    const onPointerDown = (event) => {
      if (assistMenuRef.current && !assistMenuRef.current.contains(event.target)) setAssistMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [assistMenuOpen]);

  useEffect(() => keepLayout("deepseek-flow:left-open", wideDocs), [wideDocs]);
  useEffect(() => keepLayout("deepseek-flow:right-open", wideInspector), [wideInspector]);
  useEffect(() => keepLayout("deepseek-flow:left-width", Math.round(documentWidth)), [documentWidth]);
  useEffect(() => keepLayout("deepseek-flow:right-width", Math.round(inspectorWidth)), [inspectorWidth]);
  useEffect(() => keepLayout("deepseek-flow:assistant-open", assistantOpen), [assistantOpen]);
  useEffect(() => keepLayout("deepseek-flow:assistant-height", Math.round(assistantHeight)), [assistantHeight]);
  useEffect(() => keepLayout("deepseek-flow:assistant-instruction", assistantInstruction), [assistantInstruction]);

  useEffect(() => () => {
    // 卸载（切视图/切会话）时立刻冲刷 650ms 防抖窗口内的文档修改，而不是静默丢弃。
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
      // 需求 1：切换视图不中断后台请求——不再主动 cancel；Host 侧会暂存结果，
      // 重新挂载时通过 dflow/assistHistory 恢复。
      activeAssistRef.current = null;
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, [connection, sessionId]);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  useEffect(() => {
    // 只在切换工作流时整图居中：新增/删除流程框后视图不应突然缩放跳动，
    // 用户此刻往往正在检查器里编辑。
    if (!flowInstance || !currentId || nodes.length === 0) return undefined;
    if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    fitTimerRef.current = setTimeout(() => {
      fitTimerRef.current = null;
      // 布局变化同样不能盖掉正在运行步骤的自动聚焦；没有活动步骤时才整图适配。
      fitWholeFlow(320, { respectLiveRun: true });
    }, 150);
    return () => {
      if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    };
  }, [currentId, fitWholeFlow, flowInstance, studioWidth, documentsOpen, inspectorOpen]);

  // 拓扑派生值全部 memo 化：这些计算要做多次 JSON 序列化，
  // 若在每次渲染（包括拖拽、消息更新）都重算，大图会明显掉帧。
  const currentFlow = useMemo(() => flows.find((f) => f.id === currentId) ?? null, [currentId, flows]);
  const currentDraftFlow = useMemo(
    () => currentFlow ? serializeFlow(currentFlow, nodes, edges) : null,
    [currentFlow, nodes, edges]
  );
  const currentTopologySignature = useMemo(
    () => currentDraftFlow ? topologySignature(currentDraftFlow) : "",
    [currentDraftFlow]
  );
  const topologyDirty = Boolean(currentDraftFlow && currentTopologySignature !== persistedTopologySignature);
  const topologyDelta = useMemo(() => currentDraftFlow
    ? topologyDiff(persistedFlowRef.current ?? {
        ...currentDraftFlow,
        nodes: [],
        edges: [],
        inputs: [],
        outputs: []
      }, currentDraftFlow)
    : null, [currentDraftFlow, persistedTopologySignature]);
  const selectedNode = useMemo(() => nodes.find((n) => n.id === selected) ?? null, [nodes, selected]);
  const selectedFlowEdge = useMemo(() => edges.find((edge) => edge.id === selectedEdge) ?? null, [edges, selectedEdge]);
  const snapshot = liveState?.flowId === currentId && liveState?.revision === currentFlow?.revision ? liveState : null;
  const runState = snapshot?.run;
  const scores = snapshot?.rsi;
  const liveRun = useMemo(() => {
    if (!runState || typeof runState !== "object" || !runState.runId) return null;
    const steps = Array.isArray(runState.steps)
      ? Object.fromEntries(runState.steps.filter((step) => step?.stepId).map((step) => [step.stepId, step]))
      : (runState.steps && typeof runState.steps === "object" ? runState.steps : {});
    return { ...runState, steps };
  }, [runState]);
  // Follow only a step that is actually running and present in this graph.
  // A finished run keeps its last currentStepId; it must not pull the camera.
  const autoFocusStepId = liveRun?.status === "running"
    && liveRun.currentStepId
    && liveRun.steps?.[liveRun.currentStepId]?.status === "running"
    && nodes.some((node) => node.id === liveRun.currentStepId)
    ? liveRun.currentStepId
    : null;
  // A retry or feedback loop can run the same step id again within one run.
  // Count its running visits so the camera follows every visit, not just the first.
  const autoFocusVisit = autoFocusStepId && Array.isArray(liveRun.history)
    ? liveRun.history.reduce((count, event) => count
      + (event?.stepId === autoFocusStepId && event?.status === "running" ? 1 : 0), 0)
    : 0;
  autoFocusStepIdRef.current = autoFocusStepId;
  useEffect(() => {
    if (!autoFocusStepId || !currentId || !flowInstance || hubOpen) return undefined;
    // The flow-switch/layout fit effect is declared above and runs first;
    // cancel its pending timer so it cannot override the active-step camera.
    if (fitTimerRef.current) {
      clearTimeout(fitTimerRef.current);
      fitTimerRef.current = null;
    }
    // Re-focus when the step, run, flow or panel layout changes, or when the
    // graph instance is replaced. Repeated live polls for the same running
    // step keep the same key, so they never fight a user's manual pan/zoom.
    const key = `${currentId}:${liveRun.runId}:${autoFocusStepId}:${autoFocusVisit}:${studioWidth}:${documentsOpen}:${inspectorOpen}`;
    const previous = autoFocusRef.current;
    if (previous?.key === key && previous.flowInstance === flowInstance) return undefined;
    const timer = window.setTimeout(() => {
      if (autoFocusRef.current?.timer === timer) autoFocusRef.current.timer = null;
      flowInstance.focusNode?.(autoFocusStepId, { duration: 520 });
    }, 0);
    autoFocusRef.current = { key, flowInstance, timer };
    return () => window.clearTimeout(timer);
  }, [autoFocusStepId, autoFocusVisit, currentId, documentsOpen, flowInstance, hubOpen, inspectorOpen, liveRun?.runId, studioWidth]);
  const liveStepStatus = (stepId) => liveRun?.steps?.[stepId]?.status ?? null;
  const liveStepLabel = liveRun?.currentStepId
    ? (liveRun.currentStepLabel ?? String(nodes.find((node) => node.id === liveRun.currentStepId)?.data?.label ?? liveRun.currentStepId))
    : null;

  const liveNote = liveRun?.note ?? liveRun?.steps[liveRun.currentStepId]?.note ?? "";
  const progress = liveProgress(currentFlow?.nodes, liveRun, t.liveRunStepStatus);
  const selectFlow = async (id) => {
    if (id === currentId) return;
    // 有未应用的拓扑草稿时切换会丢草稿，必须先让用户显式选择「丢弃并切换」，
    // 而不是顺手把拓扑送审或静默丢弃。
    if (topologyDirty) {
      setSwitchFlowTarget(id);
      return;
    }
    if (dirty || documentTimerRef.current) {
      const saved = await save();
      if (!saved) return;
    }
    // 任何选择都走 activate：当前 Session 已有则只更新指针；历史/共享则导入
    // 为独立副本。之后刷新列表确保下拉中的 active 标记与 owner 信息正确。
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

  const discardAndSwitchFlow = useCallback(async () => {
    const target = switchFlowTarget;
    setSwitchFlowTarget(null);
    if (!target) return;
    if (documentTimerRef.current) {
      clearTimeout(documentTimerRef.current);
      documentTimerRef.current = null;
    }
    ++documentRevisionRef.current;
    pendingDocumentSnapshotRef.current = null;
    // 用户显式丢弃：被离开工作流的未应用草稿一并清除（这是唯一主动删草稿的路径之一）。
    const discardedFlowId = currentIdRef.current;
    if (discardedFlowId && discardedFlowId !== target) {
      draftSavedRef.current = false;
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: discardedFlowId }).catch(() => {});
    }
    // 历史工作流切换同样走 activate（导入副本 + 持久化激活指针）。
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

  const finalizeTopologyDirectly = useCallback(async () => {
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
      await documentWriteChainRef.current.catch(() => {});
      const draftFlow = serializeFlow(baseFlow, nodesRef.current, edgesRef.current);
      const finalized = await remoteCall(connection, "dflow/topologyFinalize", {
        request: {
          sessionId,
          draftFlow,
          ...(pending?.requestId
            ? { requestId: pending.requestId }
            : {
                source: "external-files",
                expectedRevision: persistedRevisionRef.current.get(flowId)
              })
        }
      });
      if (!finalized?.finalized || !finalized.flow) throw new Error("Hidden finalize did not return a saved flow");
      const saved = finalized.flow;
      setFlows((items) => items.some((item) => item.id === saved.id)
        ? items.map((item) => item.id === saved.id ? { ...item, ...saved } : item)
        : [saved, ...items]);
      showFlow(saved, { resetDocument: false });
      setDirty(false);
      setMessage(t.hiddenFinalizeApplied);
    } catch (error) {
      // Stop automatic retries. The visible Apply action remains available and
      // follows the normal main-Session review path.
      canvasTopologyEditedRef.current = true;
      setMessage(t.hiddenFinalizeFailed + String(error));
    } finally {
      pendingAgentFinalizeRef.current = null;
      agentFinalizeBusyRef.current = false;
      setTopologyApplyBusy(false);
    }
  }, [connection, sessionId, showFlow, t.hiddenFinalizeApplied, t.hiddenFinalizeApplying, t.hiddenFinalizeFailed]);

  // Primary path: topology that appeared without any canvas edit event came
  // from an external file/session refresh, so the invisible direct-finalize
  // action is safe to press automatically. User canvas edits set the ref first
  // and continue through the visible review button.
  useEffect(() => {
    if (!topologyDirty || topologyApplyBusy || canvasTopologyEditedRef.current) return undefined;
    const timer = window.setTimeout(() => agentFinalizeButtonRef.current?.click(), 120);
    return () => window.clearTimeout(timer);
  }, [currentTopologySignature, topologyApplyBusy, topologyDirty]);

  // Secondary path: an Agent that directly edited workflow files can enqueue
  // the same invisible action. Requests survive until Studio is opened.
  useEffect(() => {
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
        // A missed poll is harmless; the one-time request remains queued.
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

  useEffect(() => {
    let cancelled = false;
    let refreshing = false;
    // 后台同步走「轻量 revision 轮询」：dflow/revisions 只回 id/revision，
    // 元数据没变就不拉全量文档；页签隐藏时完全静默，回到可见立即补一次。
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
              // The agent already activated this flow. Never write the pointer
              // back from a poll that could have observed an older selection.
              const items = await remoteCall(connection, "dflow/list", { sessionId });
              if (cancelled || !Array.isArray(items) || currentIdRef.current !== previousId ||
                  dirtyRef.current || pendingDocumentSnapshotRef.current) return;
              flowMetaSnapshotRef.current = flowMetaSnapshot(items);
              setFlows(items);
              const target = items.find((item) => item.id === activeEntry.id);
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
        setMessage(remoteFlow.revisionSource === "rsi" ? `${t.rsiApplied} r${remoteFlow.revision}`
          : remoteFlow.revisionSource === "rollback" ? `${t.rsiRolledBack} r${remoteFlow.revision}`
          : decision === "already-persisted" ? t.topologyAlreadyPersisted : t.topologySessionSynced);
      } catch {
        // Background synchronization is opportunistic; normal load/apply paths
        // keep their explicit error handling.
      } finally {
        refreshing = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshPersistedFlow();
    };
    refreshRef.current = refreshPersistedFlow;
    const timer = window.setInterval(refreshPersistedFlow, 15000);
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

  const selectedConditionInputs = selectedNode?.data?.kind === "condition"
    ? edges
        .filter((edge) => edge.target === selectedNode.id && !isFeedbackEdge(edge))
        .map((edge) => {
          const source = nodes.find((node) => node.id === edge.source);
          return { edgeId: edge.id, sourceId: edge.source, label: source?.data?.label ?? edge.source };
        })
    : [];
  const selectedGateRule = selectedNode?.data?.kind === "condition"
    ? gateRule(selectedNode.data.gateType)
    : null;
  const selectedGateArityValid = !selectedGateRule
    || (selectedConditionInputs.length >= selectedGateRule.minInputs
      && selectedConditionInputs.length <= selectedGateRule.maxInputs);

  const persistDocumentSnapshot = useCallback(async (flowSnapshot, nodeSnapshot, edgeSnapshot) => {
    if (!flowSnapshot?.id) return null;
    let editorFlow;
    const pending = pendingDocumentSnapshotRef.current;
    const operation = documentWriteChainRef.current.catch(() => {}).then(async () => {
      const persisted = persistedFlowRef.current;
      if (!persisted || persisted.id !== flowSnapshot.id) return null;
      editorFlow = serializeFlow(flowSnapshot, nodeSnapshot, edgeSnapshot);
      const documentOnly = mergeDocumentEdits(persisted, editorFlow, nodeSnapshot);
      if (!persisted.documentBase && !documentsChanged(persisted, documentOnly)) return persisted;
      const persistedRevision = persistedRevisionRef.current.get(documentOnly.id);
      const payload = Number.isInteger(persistedRevision)
        ? { ...documentOnly, revision: persistedRevision }
        : documentOnly;
      return remoteCall(connection, "dflow/put", { flow: payload, sessionId });
    });
    documentWriteChainRef.current = operation.then(() => undefined, () => undefined);
    const saved = await operation;
    if (!saved) return null;
    if (currentIdRef.current !== saved.id) return saved;
    persistedFlowRef.current = saved;
    persistedRevisionRef.current.set(saved.id, Number(saved.revision) || 0);
    setPersistedTopologySignature(topologySignature(saved));
    // A slow write may finish while a second edit is in the debounce window.
    // Advance the base token without replacing the text still being typed.
    if (pending !== pendingDocumentSnapshotRef.current) return saved;
    pendingDocumentSnapshotRef.current = null;
    setFlows((items) => items.map((item) => item.id === saved.id ? saved : item));
    setDirty(topologySignature(editorFlow) !== topologySignature(saved));
    return saved;
  }, [connection, sessionId]);

  const scheduleDocumentSave = useCallback((flowSnapshot, nodeSnapshot, edgeSnapshot) => {
    if (!flowSnapshot?.id) return;
    if (!persistedFlowRef.current || persistedFlowRef.current.id !== flowSnapshot.id) {
      setMessage(t.topologyApplyFirst);
      return;
    }
    if (documentTimerRef.current) clearTimeout(documentTimerRef.current);
    const editRevision = ++documentRevisionRef.current;
    // 记录待冲刷快照：视图卸载时立即落盘，防抖窗口不再是丢失窗口。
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

  const rememberGraph = useCallback(() => {
    const snapshot = graphSnapshot(nodesRef.current, edgesRef.current);
    const history = historyRef.current;
    const previous = history.past.at(-1);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(snapshot)) {
      history.past.push(snapshot);
      if (history.past.length > 60) history.past.shift();
    }
    history.future = [];
  }, []);

  const restoreGraph = useCallback((snapshot) => {
    markCanvasTopologyEdit();
    const latest = pendingDocumentSnapshotRef.current;
    const documents = latest
      ? mergeDocumentEdits(persistedFlowRef.current, latest.flowSnapshot, latest.nodeSnapshot)
      : persistedFlowRef.current;
    nodesRef.current = refreshCanvasDocuments(snapshot.nodes, documents);
    setNodes(nodesRef.current);
    setEdges(snapshot.edges);
    edgesRef.current = snapshot.edges;
    if (selected && !snapshot.nodes.some((node) => node.id === selected)) {
      setSelected(null);
      setActiveDoc("workflow");
    }
    if (selectedEdge && !snapshot.edges.some((edge) => edge.id === selectedEdge)) setSelectedEdge(null);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, selected, selectedEdge, setEdges, setNodes]);

  const undoGraph = useCallback(() => {
    const history = historyRef.current;
    const previous = history.past.pop();
    if (!previous) return;
    history.future.push(graphSnapshot(nodesRef.current, edgesRef.current));
    restoreGraph(previous);
  }, [restoreGraph]);

  const redoGraph = useCallback(() => {
    const history = historyRef.current;
    const next = history.future.pop();
    if (!next) return;
    history.past.push(graphSnapshot(nodesRef.current, edgesRef.current));
    restoreGraph(next);
  }, [restoreGraph]);

  const showConnectionWarning = useCallback((problem) => {
    const warning = typeof problem === "string" ? problem : connectionProblemMessage(problem, t);
    setMessage(warning || t.invalidConnection);
    setConnectionWarning(warning || t.invalidConnection);
  }, [t]);

  const commitConnection = useCallback((conn, requestedBranch = null) => {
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
      ...(conn.feedback === undefined ? {} : { feedback: conn.feedback }),
      ...(condition && conn.feedback === undefined ? {
        sourceHandle: branch,
        label: branchDisplayLabel(branch, t),
        autoLogicLabel: true
      } : {})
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

  const onConnect = useCallback((conn) => {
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

  const onConnectionRejected = useCallback((conn) => {
    const feedback = feedbackConnectionMode || conn.source === conn.target;
    const candidate = feedback ? { ...conn, feedback: { maxIterations: 3, exitCondition: "" } } : conn;
    showConnectionWarning(connectionProblem(nodesRef.current, edgesRef.current, candidate));
  }, [feedbackConnectionMode, showConnectionWarning]);

  const onReconnect = useCallback((oldEdge, connectionParams) => {
    rememberGraph();
    markCanvasTopologyEdit();
    setEdges((items) => reconnectFlowEdge(oldEdge, connectionParams, items).map((edge) => edge.id === oldEdge.id
      ? {
          ...edge,
          label: branchDisplayLabel(gateBranchForEdge(connectionParams), t),
          autoLogicLabel: true
        }
      : edge));
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, setEdges, t]);

  const isValidConnection = useCallback((connectionParams) => {
    const feedback = feedbackConnectionMode || connectionParams.source === connectionParams.target;
    const candidate = feedback ? { ...connectionParams, feedback: { maxIterations: 3, exitCondition: "" } } : connectionParams;
    return connectionProblem(nodesRef.current, edgesRef.current, candidate).valid;
  }, [feedbackConnectionMode]);

  const moveNode = useCallback((id, position) => {
    setNodes((items) => items.map((node) => node.id === id ? { ...node, position } : node));
    // 位置是查看状态（与面板宽度同级）：拖拽结束时静默持久化一次，
    // 不参与拓扑事务，也不把文档保存状态弄脏。key 必须取当前 flow id——
    // 旧实现闭包捕获了初始 currentId(null)，导致所有位置都写进同一个废桶。
    try {
      const key = `deepseek-flow:positions:${currentIdRef.current}`;
      const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
      stored[id] = position;
      localStorage.setItem(key, JSON.stringify(stored));
    } catch {
      // 存储不可用时忽略
    }
  }, []);

  const createNode = (kind, gateType = null) => {
    rememberGraph();
    markCanvasTopologyEdit();
    const id = `${kind}-${Math.random().toString(36).slice(2, 7)}`;
    // 新流程框落在用户正在看的视口中心（连续新建时阶梯错开），
    // 不再随机出现在左上角、需要用户到处找。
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
        ...(kind === "condition" ? { gateType: normalizeGateType(gateType) } : {}),
        ...(kind === "agent" || kind === "mapAgent" ? { prompt: stepPrompt(label, kind) } : { instructions: stepPrompt(label, kind) })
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
    if (edgesRef.current.some((edge) => edge.source === selectedNode.id && edge.feedback === undefined)) {
      showConnectionWarning(t.gateChangeBlocked);
      return;
    }
    patchSelected({ gateType: normalizeGateType(gateType) });
  };

  // 文档驱动：把选中节点绑定到 docRoot 下的 MD 文件（空值解除绑定）。
  const patchDoc = (rel) => {
    if (!currentFlow || !selected) return;
    const docs = { ...(currentFlow.docs ?? {}) };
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
    setEdges((eds) => eds.filter((e) => e.source !== selected && e.target !== selected));
    setFlows((items) => items.map((flow) => {
      if (flow.id !== currentId) return flow;
      const docs = { ...(flow.docs ?? {}) };
      delete docs[selected];
      return { ...flow, docs };
    }));
    setSelected(null);
    setActiveDoc("workflow");
    ++documentRevisionRef.current;
    setDirty(true);
  };

  const removeSelectedEdge = useCallback(() => {
    if (!selectedEdge) return;
    rememberGraph();
    markCanvasTopologyEdit();
    setEdges((items) => items.filter((edge) => edge.id !== selectedEdge));
    setSelectedEdge(null);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, selectedEdge, setEdges]);

  const patchSelectedEdgeFeedback = useCallback((patch) => {
    if (!selectedEdge) return;
    rememberGraph();
    markCanvasTopologyEdit();
    const nextEdges = edgesRef.current.map((edge) => {
      if (edge.id !== selectedEdge) return edge;
      const { sourceHandle, targetHandle, label, autoLogicLabel, ...feedbackEdge } = edge;
      return {
        ...feedbackEdge,
        feedback: {
          ...(edge.feedback ?? { maxIterations: 3, exitCondition: "" }),
          ...patch
        }
      };
    });
    edgesRef.current = nextEdges;
    setEdges(nextEdges);
    ++documentRevisionRef.current;
    setDirty(true);
  }, [markCanvasTopologyEdit, rememberGraph, selectedEdge, setEdges]);

  const clearSelectedEdgeFeedback = useCallback(() => {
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

  const tidyGraph = useCallback(() => {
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
      // Import opens a draft. Publishing it is a separate, reviewed change.
      // Never activate a same-ID workflow in another Session just by opening a file.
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
      // 共享模板没有 sessionId，需要显式走 shared 通道删除。
      await remoteCall(connection, "dflow/delete", {
        sessionId,
        id: currentFlow.id,
        ...(currentFlow.sessionId ? {} : { shared: true })
      });
      if (documentTimerRef.current) {
        clearTimeout(documentTimerRef.current);
        documentTimerRef.current = null;
      }
      pendingDocumentSnapshotRef.current = null;
      draftSavedRef.current = false;
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: currentFlow.id }).catch(() => {});
      ++documentRevisionRef.current;
      setMessage(t.deleteFlowDone + String(currentFlow.name));
      setDeleteFlowConfirm(false);
      await loadFlows();
      // 删除的是激活工作流时清空指针，避免下次打开选中已删除的 id。
      remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: null } }).catch(() => {});
    } catch (error) {
      setMessage(t.deleteFlowFailed + String(error));
    } finally {
      setDeleteFlowBusy(false);
    }
  };

  const assistantTarget = activeDoc === "workflow" ? "workflow" : activeDoc;
  const assistantDocLabel = assistantTarget === "workflow"
    ? (currentFlow?.workflowDoc ?? "WORKFLOW.md")
    : (currentFlow?.docs?.[assistantTarget] ?? `${assistantTarget}/STEP.md`);
  const selectedReview = reviewKey(currentId, assistantTarget);
  const assistantTargetRef = React.useRef(assistantTarget);
  useEffect(() => {
    assistantTargetRef.current = assistantTarget;
  }, [assistantTarget]);

  useEffect(() => {
    // 路径草稿跟随选中节点/工作流：切走即放弃未提交的半截路径。
    setDocPathDraft(null);
  }, [selected, currentId]);

  useEffect(() => {
    // 卸载冲刷用：始终持有「按最新快照持久化」的可调用闭包。
    flushDocumentsRef.current = () => {
      const pending = pendingDocumentSnapshotRef.current;
      if (pending) persistDocumentSnapshot(pending.flowSnapshot, pending.nodeSnapshot, pending.edgeSnapshot).catch(() => {});
    };
  }, [persistDocumentSnapshot]);

  useEffect(() => {
    // 校验结果按 flow 恢复：切走再切回、重启后重新挂载都能看到上一次的结果。
    setValidationResult(currentId ? validationStoreRef.current.get(currentId) ?? null : null);
    setFindingFilter(null);
  }, [currentId]);

  useEffect(() => {
    // 未应用草稿防抖落盘（800ms）：切视图/重启后由 restorePersistedDraft 恢复。
    if (!currentId || (!dirty && !topologyDirty) || topologyApplyBusy) return undefined;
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
      remoteCall(connection, "dflow/draftSave", { sessionId, flowId, draft }).catch(() => {});
    }, 800);
    return () => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [activeDoc, connection, currentId, dirty, nodes, edges, sessionId, topologyApplyBusy, topologyDirty]);

  useEffect(() => {
    // 一切提交干净（保存/应用/定稿完成）后自动清草稿；仅在本会话确实保存过草稿时触发，
    // 避免挂载瞬间把等待恢复的草稿误删。
    if (!currentId || dirty || topologyDirty || topologyApplyBusy || !draftSavedRef.current) return;
    draftSavedRef.current = false;
    lastDraftPayloadRef.current = null;
    remoteCall(connection, "dflow/draftClear", { sessionId, flowId: currentId }).catch(() => {});
  }, [connection, currentId, dirty, sessionId, topologyApplyBusy, topologyDirty]);

  useEffect(() => {
    // 需求 6：切换文档时恢复该文档自己的方案槽（不存在则清空显示）。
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

  // 轮询 Host 侧 assist 结果（fire-and-forget 模式：请求在 Host 独立执行，Client 断开不影响）。
  // 三重保险避免「卡着一直循环」：单条 key 查询（不拉全量历史）、连续失败上限、总时长上限。
  const pollAssist = (agentRequestId, onDone) => {
    const startedAt = Date.now();
    let failures = 0;
    const timer = setInterval(async () => {
      const expired = Date.now() - startedAt > 20 * 60_000;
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
        // 偶发失败下一轮重试；连续 10 次或超时则终止，绝不无限空转。
        if (++failures >= 10 || expired) {
          clearInterval(timer);
          onDone({ status: "error", error: "result polling failed repeatedly" });
        }
      }
    }, 3000);
    return () => clearInterval(timer);
  };

  // 登记/自动注销一个轮询；卸载时统一清空。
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
      // Reconcile a main-Session write before touching Markdown or opening an
      // Agent review. This also closes the short window before background sync.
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
      // Commit only existing Markdown first. Its payload is merged onto the
      // persisted graph, so this cannot smuggle the topology draft past review.
      if (persistedFlowRef.current) {
        await persistDocumentSnapshot(editBase, nodesRef.current, edgesRef.current);
      } else {
        await documentWriteChainRef.current.catch(() => {});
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
          ...(assistModel ? { model: assistModel, ...(assistProvider ? { provider: assistProvider } : {}) } : {}),
          ...(assistEffort ? { reasoningEffort: assistEffort } : {})
        }
      });
      if (!accepted?.accepted) {
        setTopologyApplyBusy(false);
        if (accepted?.flow) {
          const saved = accepted.flow;
          setFlows((items) => items.some((item) => item.id === saved.id)
            ? items.map((item) => item.id === saved.id ? { ...item, ...saved } : item)
            : [saved, ...items]);
          showFlow(saved, { resetDocument: false });
          // 应用成功即视为「本 Session 正在使用」：更新激活指针，供下次自动选中。
          remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: saved.id } }).catch(() => {});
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
        // 拓扑应用完成：同样更新激活指针。
        remoteCall(connection, "dflow/activate", { request: { sessionId, flowId: saved.id } }).catch(() => {});
        const liveFlow = serializeFlow(
          currentIdRef.current === saved.id ? (flows.find((item) => item.id === saved.id) ?? saved) : saved,
          nodesRef.current,
          edgesRef.current
        );
        if (currentIdRef.current === saved.id && topologySignature(liveFlow) === submittedSignature) {
          showFlow(saved, { resetDocument: false });
          setDirty(false);
          setMessage(entry.result.summary ? `${t.topologyApplied}：${entry.result.summary}` : t.topologyApplied);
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
        request: { sessionId, requestId, flow, mode: "logic", ...(assistModel ? { model: assistModel, ...(assistProvider ? { provider: assistProvider } : {}) } : {}), ...(assistEffort ? { reasoningEffort: assistEffort } : {}) }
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
        request: { sessionId, requestId, flow, mode: "optimize", target, instruction: assistantInstruction, ...(assistModel ? { model: assistModel, ...(assistProvider ? { provider: assistProvider } : {}) } : {}), ...(assistEffort ? { reasoningEffort: assistEffort } : {}) }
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
    await remoteCall(connection, "dflow/assistCancel", { request: { sessionId, requestId } }).catch(() => {});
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

  useEffect(() => {
    const onKeyDown = (event) => {
      // The embedded Hub has its own inputs and actions. Studio shortcuts
      // (save, undo, delete) must never act on the hidden workflow while the
      // user is browsing, publishing or typing in the Hub.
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
        // ESC 分层退出：先关最上层的弹窗/菜单，全部关完才清空画布选中，
        // 避免开着分支选择器按 ESC 时把背后的节点选中状态也悄悄清掉。
        if (assistMenuOpen) { setAssistMenuOpen(false); return; }
        if (connectionWarning) { setConnectionWarning(null); return; }
        if (pendingConnection) { setPendingConnection(null); return; }
        if (gatePickerOpen) { setGatePickerOpen(false); return; }
        if (cancelConfirm) { setCancelConfirm(null); return; }
        if (deleteFlowConfirm && !deleteFlowBusy) { setDeleteFlowConfirm(false); return; }
        if (switchFlowTarget) { setSwitchFlowTarget(null); return; }
        if (topologyApplyConfirm && !topologyApplyBusy) { setTopologyApplyConfirm(false); return; }
        setSelected(null);
        setSelectedEdge(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assistMenuOpen, cancelConfirm, connectionWarning, deleteFlowBusy, deleteFlowConfirm, gatePickerOpen, hubOpen, pendingConnection, redoGraph, removeSelectedEdge, save, selected, selectedEdge, switchFlowTarget, topologyApplyBusy, topologyApplyConfirm, undoGraph]);

  const addBar = React.createElement("div", { className: "df-addbar" },
    React.createElement("span", { className: "df-node__kind", style: { alignSelf: "center", color: "var(--df-ink-2)" } }, t.addNode),
    React.createElement("button", {
      className: `df-btn${feedbackConnectionMode ? " is-primary" : ""}`,
      title: t.feedbackConnect,
      "aria-pressed": feedbackConnectionMode,
      onClick: () => setFeedbackConnectionMode((value) => !value)
    }, t.feedbackConnect),
    ["input", "agent", "mapAgent", "condition", "merge", "output"].map((kind) =>
      React.createElement("button", { key: kind, className: "df-btn", onClick: () => addNode(kind) }, t.nodeKind[kind])
    ),
    React.createElement("span", { className: "df-connect-hint" }, t.connectHint)
  );

  // 下拉菜单分组：当前 Session 在前，其后按来源 Session 分组的历史工作流，共享模板最后。
  // 全部来自 dflow/allFlows（磁盘存储），重启后依然完整。
  const flowGroups = useMemo(() => {
    const groups = new Map();
    const keyOf = (entry) => entry.ownerSessionId === null
      ? "__shared__"
      : (entry.ownerSessionId === sessionId ? "__current__" : entry.ownerSessionId);
    const order = [];
    const catalog = currentFlow && !allFlows.some((entry) => entry.id === currentId)
      ? [{ id: currentId, ownerSessionId: sessionId, name: currentFlow.name ?? currentId }, ...allFlows]
      : allFlows;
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

  const hubCall = useCallback((endpoint, request) => remoteCall(connection, `dflow/${endpoint}`, { request }), [connection]);
  const hubUploadFlows = useMemo(() => flows.filter((flow) => flow.sessionId === sessionId), [flows, sessionId]);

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
      // The Hub never overwrites a dirty current workflow: beforeInstall blocks
      // that case. Replace the in-memory copy and discard any stale local draft
      // so a reload cannot resurrect an older revision over the new package.
      remoteCall(connection, "dflow/draftClear", { sessionId, flowId: installedFlow.id }).catch(() => {});
      showFlow(fresh);
      setDirty(false);
      setMessage(t.saved);
      return;
    }
    await selectFlow(installedFlow.id);
  };

  // Mount the Hub lazily on first open, then keep it mounted (hidden) while
  // the user works in Studio so an in-progress upload draft survives a quick
  // check back in the editor.
  const changeHubView = (next) => {
    if (next) setHubMounted(true);
    setHubOpen(next);
  };
  const studioToolbar = React.createElement("div", { className: "df-toolbar" },
    React.createElement("details", {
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
      React.createElement("summary", { className: "df-btn", "data-df-action": "file-menu" }, t.fileMenu),
      React.createElement("div", {
        className: "df-file-actions",
        onClick: (event) => {
          if (event.target.closest("button")) event.currentTarget.parentElement.open = false;
        }
      },
        React.createElement("button", { className: "df-btn is-ghost", "data-df-action": "import-json", onClick: () => fileRef.current?.click() }, t.importLabel),
        React.createElement("input", { ref: fileRef, type: "file", accept: ".json,application/json", className: "df-import-hidden", onChange: onImportFile }),
        React.createElement("button", { className: "df-btn is-ghost", "data-df-action": "export-json", onClick: exportJson, disabled: currentId === null }, t.exportLabel),
        React.createElement("button", {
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
    React.createElement("label", null,
      React.createElement("select", {
        "aria-label": t.flow,
        value: currentId ?? "",
        onChange: (e) => selectFlow(e.target.value),
        "data-df-role": "flow-switcher",
        title: t.flowSwitcherTitle
      },
        React.createElement("option", { value: "", disabled: true },
          allFlows.length === 0 ? t.flowSwitcherEmpty : t.flowSwitcherPlaceholder
        ),
        flowGroups.map((group) => React.createElement(
          "optgroup",
          {
            key: group.key,
            label: group.key === "__current__"
              ? t.flowGroupCurrent
              : group.key === "__shared__"
                ? t.flowGroupShared
                : t.flowGroupHistory
          },
          group.entries.map((entry) => {
            const owned = entry.ownerSessionId === sessionId;
            const shared = entry.ownerSessionId === null && !owned;
            return React.createElement("option", { key: entry.id, value: entry.id },
              `${entry.skillDisplayName ?? entry.name}${owned || shared ? "" : ` (${t.shared})`}`
            );
          })
        ))
      )
    ),
    React.createElement("button", {
      type: "button",
      role: "switch",
      "aria-checked": resident === true,
      "aria-label": t.residentToggleLabel,
      "data-df-action": "resident-toggle",
      className: `df-btn df-resident-toggle${resident === true ? " is-on" : ""}`,
      title: t.residentToggleTitle,
      disabled: residentBusy || resident === undefined,
      onClick: () => {
        if (resident === null) setResidentPromptOpen(true);
        else applyResidentChoice(resident !== true);
      }
    },
      React.createElement("span", { className: "df-resident-toggle__dot", "aria-hidden": "true" }),
      React.createElement("span", null,
        studioWidth < 900 ? t.residentShort : `${t.residentToggleLabel} · ${resident === true ? t.residentOn : resident === false ? t.residentOff : t.residentUndecided}`)
    ),
    studioWidth < 980 && React.createElement("button", {
      className: "df-btn", "aria-pressed": documentsOpen, onClick: () => {
        if (studioWidth < 900) setCompactInspector(false);
        setDocumentsOpen((value) => !value);
      }
    }, t.documentsShort),
    studioWidth < 900 && React.createElement("button", {
      className: "df-btn", "aria-pressed": inspectorOpen, onClick: () => {
        setCompactDocs(false);
        setInspectorOpen((value) => !value);
      }
    }, t.editorPanel),
    React.createElement(HubViewSwitch, {
      language, active: false, busy: false, compact: studioWidth < 900, onChange: changeHubView
    }),
    React.createElement("span", { className: "df-toolbar__spacer" }),
    React.createElement("button", { className: "df-btn df-iconbtn is-ghost", title: `${t.undo} · Ctrl/Cmd+Z`, "aria-label": t.undo, onClick: undoGraph }, "↶"),
    React.createElement("button", { className: "df-btn df-iconbtn is-ghost", title: `${t.redo} · Ctrl/Cmd+Shift+Z`, "aria-label": t.redo, onClick: redoGraph }, "↷"),
    React.createElement("button", { className: "df-btn is-ghost", title: t.tidy, onClick: tidyGraph, disabled: nodes.length === 0 }, t.tidy),
    React.createElement("button", {
      type: "button", className: "df-btn is-ghost", "data-df-action": "show-versions",
      disabled: !currentFlow?.sessionId || dirty || topologyDirty || topologyApplyBusy,
      onClick: () => setHistoryBase(currentFlow)
    }, currentFlow ? `${t.versions} · r${currentFlow.revision ?? 0}` : t.versions),
    React.createElement("button", { className: "df-btn is-primary", "data-df-action": "save-flow", onClick: save, disabled: currentId === null || !dirty }, t.save)
  );
  const toolbar = hubOpen
    ? React.createElement("div", { className: "df-toolbar df-toolbar--hub" },
        React.createElement("span", { className: "df-toolbar__brand" }, "DeepSeek Flow"),
        React.createElement("span", { className: "df-toolbar__spacer" }),
        React.createElement(HubViewSwitch, {
          language, active: true, busy: hubBusy, compact: studioWidth < 900, onChange: changeHubView
        })
      )
    : studioToolbar;

  const chooseDocument = (id) => {
    openEditor();
    setActiveDoc(id);
    setSelected(id === "workflow" ? null : id);
    setSelectedEdge(null);
    if (id === "workflow") flowInstance?.fitView?.({ padding: 0.18, duration: 680 });
    else flowInstance?.focusNode?.(id, { duration: 720 });
  };

  const documentRail = React.createElement("aside", { className: `df-docrail${documentsOpen ? "" : " is-collapsed"}` },
    React.createElement("div", { className: "df-docrail__head" },
      React.createElement("div", { className: "df-docrail__title" }, t.documents),
      React.createElement("div", { className: "df-docrail__note" }, t.documentFirstNote)
    ),
    documentsOpen && React.createElement("div", { className: "df-docrail__list" },
      React.createElement("div", { className: "df-docgroup" }, t.workflowDoc),
      React.createElement("button", {
        className: `df-docitem${activeDoc === "workflow" ? " is-active" : ""}`,
        onClick: () => chooseDocument("workflow")
      },
        React.createElement("span", { className: "df-docitem__icon" }, "MD"),
        React.createElement("span", null,
          React.createElement("span", { className: "df-docitem__label" }, currentFlow?.workflowDoc ?? "WORKFLOW.md"),
          React.createElement("span", { className: "df-docitem__path", title: currentFlow?.docRoot }, currentFlow?.skillName ? `/${currentFlow.skillName}` : t.documentFirst)
        )
      ),
      React.createElement("div", { className: "df-docgroup" }, t.stepDocs),
      nodes.map((node, index) => React.createElement("button", {
        key: node.id,
        className: `df-docitem${activeDoc === node.id ? " is-active" : ""}${liveStepStatus(node.id) === "running" ? " is-run-running" : ""}`,
        "data-run-status": liveStepStatus(node.id) ?? undefined,
        onClick: () => chooseDocument(node.id)
      },
        React.createElement("span", { className: "df-docitem__icon" }, String(index + 1).padStart(2, "0")),
        React.createElement("span", null,
          React.createElement("span", { className: "df-docitem__label" }, String(node.data.label ?? node.id)),
          React.createElement("span", { className: "df-docitem__path" }, currentFlow?.docs?.[node.id] ?? t.filePath)
        )
      ))
    )
  );

  const inspector = React.createElement("aside", { className: `df-inspector${inspectorOpen ? "" : " is-collapsed"}` },
    React.createElement("div", { className: "df-inspector__scroll" },
    activeDoc === "workflow" && currentFlow
      ? [
          React.createElement("h3", { key: "title" }, currentFlow.workflowDoc ?? "WORKFLOW.md"),
          React.createElement("details", { key: "root", className: "df-path-details" },
            React.createElement("summary", null, t.docRoot),
            React.createElement("span", { className: "df-pathbox__value" }, currentFlow.docRoot ?? t.none)
          ),
          React.createElement("label", { key: "content", className: "df-master-editor" }, t.markdownContent,
            React.createElement("textarea", {
              className: "df-markdown-editor",
              value: String(currentFlow.workflowContent ?? ""),
              onChange: (event) => patchWorkflowContent(event.target.value),
              spellCheck: false
            })
          )
        ]
      : selectedFlowEdge
      ? [
          React.createElement("h3", { key: "title" }, t.edgeProperties),
          React.createElement("div", { key: "path", className: "df-pathbox" },
            React.createElement("span", { className: "df-pathbox__label" }, t.edgeRoute),
            React.createElement("span", { className: "df-pathbox__value" }, `${selectedFlowEdge.source} -> ${selectedFlowEdge.target}`)
          ),
          selectedFlowEdge.feedback
            ? React.createElement("div", { key: "feedback", className: "df-advanced__content" },
                React.createElement("strong", null, t.feedbackLoop),
                React.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.feedbackLoopNote),
                React.createElement("label", null, t.feedbackIterations,
                  React.createElement("input", {
                    type: "number",
                    min: 1,
                    max: 1000,
                    step: 1,
                    value: String(selectedFlowEdge.feedback.maxIterations ?? 3),
                    onChange: (event) => patchSelectedEdgeFeedback({ maxIterations: Number(event.target.value) })
                  })
                ),
                React.createElement("label", null, t.feedbackExitCondition,
                  React.createElement("textarea", {
                    value: String(selectedFlowEdge.feedback.exitCondition ?? ""),
                    onChange: (event) => patchSelectedEdgeFeedback({ exitCondition: event.target.value }),
                    spellCheck: false
                  })
                ),
                selectedFlowEdge.source !== selectedFlowEdge.target && React.createElement("button", {
                  className: "df-btn is-ghost",
                  onClick: clearSelectedEdgeFeedback
                }, t.feedbackMakeOrdinary)
              )
            : React.createElement("div", { key: "ordinary", className: "df-advanced__content" },
                React.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.feedbackLoopNote),
                React.createElement("button", {
                  className: "df-btn",
                  onClick: () => patchSelectedEdgeFeedback({ maxIterations: 3, exitCondition: "" })
                }, t.feedbackMake)
              ),
          React.createElement("button", { key: "del", className: "df-btn", style: { color: "var(--df-err)" }, onClick: removeSelectedEdge }, t.deleteEdge)
        ]
      : selectedNode
      ? [
          React.createElement("h3", { key: "title" }, String(selectedNode.data.label ?? selectedNode.id)),
          React.createElement("div", { key: "path", className: "df-pathbox" },
            React.createElement("span", { className: "df-pathbox__label" }, t.filePath),
            React.createElement("span", { className: "df-pathbox__value" }, currentFlow?.docs?.[selected] ?? t.none)
          ),
          React.createElement("label", { key: "markdown" }, t.markdownContent,
            React.createElement("textarea", {
              className: "df-markdown-editor",
              value: String(selectedNode.data.prompt ?? selectedNode.data.instructions ?? ""),
              onChange: (event) => patchSelected(selectedNode.data.kind === "agent" || selectedNode.data.kind === "mapAgent"
                ? { prompt: event.target.value }
                : { instructions: event.target.value }),
              spellCheck: false
            })
          ),
          React.createElement("h3", { key: "properties", style: { marginTop: 4 } }, t.properties),
          React.createElement("label", { key: "kind" }, "kind",
            React.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.nodeKind[selectedNode.data.kind] ?? selectedNode.data.kind)
          ),
          React.createElement("label", { key: "label" }, "label",
            React.createElement("input", { value: String(selectedNode.data.label ?? ""), onChange: (e) => patchSelected({ label: e.target.value }) })
          ),
          React.createElement("label", { key: "doc" }, t.docFile,
            React.createElement("input", {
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
          selectedNode.data.kind === "condition" &&
            React.createElement("label", { key: "gateType" }, t.gateTypeLabel,
              React.createElement("select", {
                value: normalizeGateType(selectedNode.data.gateType),
                onChange: (event) => patchGateType(event.target.value)
              }, CONDITION_GATE_TYPES.map((gateType) => React.createElement("option", { key: gateType, value: gateType }, t.gateType[gateType])))
            ),
          selectedNode.data.kind === "condition" &&
            React.createElement("label", { key: "predicate" }, t.predicate,
              React.createElement("select", { value: selectedNode.data.predicate ?? "truthy", onChange: (e) => patchSelected({ predicate: e.target.value }) },
                LOGIC_PREDICATES.map((p) => React.createElement("option", { key: p, value: p }, p))
              )
            ),
          selectedNode.data.kind === "condition" &&
            React.createElement("div", { key: "logicInputs", className: "df-advanced__content" },
              React.createElement("strong", null, t.logicInputs),
              React.createElement("span", {
                style: { color: selectedGateArityValid ? "var(--df-ink-2)" : "var(--df-err)", fontSize: 12 }
              }, `${t.logicInputCount}: ${selectedConditionInputs.length} · ${selectedGateRule.maxInputs === 1 ? t.logicInputUnary : t.logicInputAggregate}`),
              selectedConditionInputs.length === 0
                ? React.createElement("span", { style: { color: "var(--df-ink-2)", fontSize: 12 } }, t.logicInputsEmpty)
                : selectedConditionInputs.map((input) => React.createElement("label", { key: input.edgeId }, `${input.label} · ${input.sourceId}`,
                    React.createElement("select", {
                      value: selectedNode.data.inputPredicates?.[input.sourceId] ?? selectedNode.data.predicate ?? "truthy",
                      onChange: (event) => patchSelected({
                        inputPredicates: {
                          ...(selectedNode.data.inputPredicates ?? {}),
                          [input.sourceId]: event.target.value
                        }
                      })
                    }, LOGIC_PREDICATES.map((predicate) => React.createElement("option", { key: predicate, value: predicate }, predicate)))
                  ))
            ),
          (selectedNode.data.kind === "agent" || selectedNode.data.kind === "mapAgent") &&
            React.createElement("details", { key: "advanced", className: "df-advanced" },
              React.createElement("summary", null, t.advancedHints),
              React.createElement("div", { className: "df-advanced__content" },
                React.createElement("label", null, t.stage,
                  React.createElement("input", { value: String(selectedNode.data.stage ?? ""), onChange: (e) => patchSelected({ stage: e.target.value }) })
                ),
                React.createElement("label", null, t.provider,
                  React.createElement("input", { value: String(selectedNode.data.provider ?? ""), onChange: (e) => patchSelected({ provider: e.target.value }) })
                ),
                React.createElement("label", null, t.model,
                  React.createElement("input", { value: String(selectedNode.data.model ?? ""), onChange: (e) => patchSelected({ model: e.target.value }) })
                ),
                React.createElement("label", null, t.outputSchema,
                  React.createElement("textarea", { value: selectedNode.data.outputSchema ? JSON.stringify(selectedNode.data.outputSchema) : "", onChange: (e) => {
                    const raw = e.target.value.trim();
                    try {
                      patchSelected({ outputSchema: raw ? JSON.parse(raw) : undefined });
                    } catch {
                      // 无效 JSON 暂不应用
                    }
                  } })
                )
              )
            ),
          React.createElement("button", { key: "del", className: "df-btn", style: { color: "var(--df-err)" }, onClick: removeSelected }, t.deleteNode)
        ]
      : [
          React.createElement("h3", { key: "title" }, t.properties),
          React.createElement("div", { key: "empty", className: "df-empty" }, t.openDocument)
        ]
    )
  );

  const findings = validationResult?.findings ?? [];
  const visibleFindings = findingFilter
    ? findings.filter((finding) => finding.level === findingFilter)
    : findings;
  const counts = validationResult?.summary?.counts ?? { error: 0, warning: 0 };
  const optimizationStale = Boolean(optimizationProposal
    && (optimizationProposal.flowId !== currentId || optimizationProposal.target !== assistantTarget ||
      contentForDocument(optimizationProposal.target) !== String(optimizationProposal.originalContent ?? "")));
  const findingDocumentLabel = (finding) => {
    const documentId = finding.documentId ?? finding.nodeId ?? "workflow";
    return documentId === "workflow"
      ? (currentFlow?.workflowDoc ?? "WORKFLOW.md")
      : (currentFlow?.docs?.[documentId] ?? `${documentId}/STEP.md`);
  };
  const assistantPanel = React.createElement("section", {
    className: `df-assistant${assistantOpen ? " is-open" : ""}`,
    style: { height: assistantOpen ? `${assistantHeight}px` : "44px" }
  },
    React.createElement("div", { className: "df-assistant__head" },
      React.createElement("span", { className: "df-assistant__spark", "aria-hidden": true }, "✦"),
      React.createElement("span", { className: "df-assistant__title" }, t.assistant),
      React.createElement("div", { className: "df-assist-menu-wrap", ref: assistMenuRef },
        React.createElement("button", {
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
          assistEffort && React.createElement("span", null, " · ",
            assistEffort === "off" ? t.assistEffortOff : assistEffort === "high" ? t.assistEffortHigh : t.assistEffortMax),
          React.createElement("span", { className: "df-assist-menu-caret", "aria-hidden": true }, "▼")
        ),
        assistMenuOpen && React.createElement("div", { className: "df-assist-menu" },
          assistMenuPage === null
            ? [
                React.createElement("button", { key: "m", type: "button", className: "df-assist-menu-item", onClick: () => setAssistMenuPage("model") }, t.assistModelLabel, "：", assistModel || t.assistModelFollow),
                React.createElement("button", { key: "e", type: "button", className: "df-assist-menu-item", onClick: () => setAssistMenuPage("effort") }, t.assistEffortLabel, "：", assistEffort === "off" ? t.assistEffortOff : assistEffort === "high" ? t.assistEffortHigh : assistEffort === "max" ? t.assistEffortMax : t.assistEffortFollow)
              ]
            : assistMenuPage === "model"
              ? [
                  React.createElement("button", { key: "back", type: "button", className: "df-assist-menu-back", onClick: () => setAssistMenuPage(null) }, "‹ ", t.assistModelLabel),
                  React.createElement("button", { key: "follow", type: "button", className: "df-assist-menu-item", onClick: () => { setAssistModel(""); setAssistProvider(null); setAssistMenuOpen(false); } }, t.assistModelFollow),
                  ...(assistModelOptions ?? []).map((option) =>
                    React.createElement("button", {
                      key: `${option.provider}/${option.model}`,
                      type: "button",
                      className: "df-assist-menu-item",
                      onClick: () => { setAssistModel(option.model); setAssistProvider(option.provider ?? null); setAssistMenuOpen(false); }
                    }, option.model)
                  )
                ]
              : [
                  React.createElement("button", { key: "back", type: "button", className: "df-assist-menu-back", onClick: () => setAssistMenuPage(null) }, "‹ ", t.assistEffortLabel),
                  [["", t.assistEffortFollow], ["off", t.assistEffortOff], ["high", t.assistEffortHigh], ["max", t.assistEffortMax]].map(([value, label]) =>
                    React.createElement("button", {
                      key: value,
                      type: "button",
                      className: "df-assist-menu-item",
                      onClick: () => { setAssistEffort(value); setAssistMenuOpen(false); }
                    }, label)
                  )
                ]
        )
      ),
      React.createElement("span", { className: "df-assistant__target", title: `${t.assistantTarget}: ${assistantDocLabel}` }, assistantDocLabel),
      React.createElement("div", { className: "df-assistant__actions" },
        React.createElement("button", {
          className: `df-btn is-primary${topologyDirty && assistantBusy !== "logic" ? " is-disabled" : ""}`,
          "data-df-action": "logic-validation",
          "aria-disabled": topologyDirty && assistantBusy !== "logic" ? "true" : undefined,
          disabled: assistantBusy === "cancelling" && activeAssistRef.current?.mode === "logic",
          onClick: () => {
            if (assistantBusy === "logic") { setCancelConfirm({ mode: "logic" }); return; }
            if (topologyDirty) { setMessage(t.topologyPending); return; }
            runLogicValidation();
          }
        }, assistantBusy === "logic" ? t.cancelValidation
          : assistantBusy === "cancelling" && activeAssistRef.current?.mode === "logic" ? "…"
          : t.logicValidation),
        React.createElement("button", {
          className: "df-btn",
          "data-df-action": "optimize-document",
          disabled: !currentFlow,
          onClick: () => {
            if (runningDocs.get(selectedReview) !== undefined) { setCancelConfirm({ mode: "document" }); return; }
            runDocumentOptimization();
          }
        }, runningDocs.get(selectedReview) !== undefined ? t.cancelDocOptimize : t.aiOptimize),
        React.createElement("button", {
          className: "df-btn df-assistant__toggle",
          title: assistantOpen ? t.collapseAssistant : t.expandAssistant,
          "aria-label": assistantOpen ? t.collapseAssistant : t.expandAssistant,
          onClick: () => setAssistantOpen((open) => !open)
        }, assistantOpen ? "⌄" : "⌃")
      )
    ),
    assistantOpen && React.createElement("div", { className: "df-assistant__body" },
      React.createElement("div", { className: "df-assistant__control" },
        React.createElement("label", null, t.assistantInstruction,
          React.createElement("input", {
            value: assistantInstruction,
            placeholder: t.assistantInstructionHint,
            onChange: (event) => setAssistantInstruction(event.target.value)
          })
        ),
        React.createElement("div", { className: "df-assistant__summary" },
          validationResult
            ? [
                React.createElement("span", { key: "total" }, `${validationResult.summary?.total ?? findings.length} ${t.issues}`),
                React.createElement("button", {
                  key: "error",
                  type: "button",
                  className: `df-count is-error${findingFilter === "error" ? " is-active" : ""}`,
                  "data-df-filter": "error",
                  "aria-pressed": findingFilter === "error",
                  onClick: () => setFindingFilter((value) => value === "error" ? null : "error")
                }, `Error ${counts.error ?? 0}`),
                React.createElement("button", {
                  key: "warning",
                  type: "button",
                  className: `df-count is-warning${findingFilter === "warning" ? " is-active" : ""}`,
                  "data-df-filter": "warning",
                  "aria-pressed": findingFilter === "warning",
                  onClick: () => setFindingFilter((value) => value === "warning" ? null : "warning")
                }, `Warn ${counts.warning ?? 0}`)
              ]
            : React.createElement("span", null, t.validationIdle)
        ),
        React.createElement("div", { className: "df-findings" },
          validationResult && findings.length === 0
            ? React.createElement("div", { className: "df-empty" }, t.noFindings)
            : visibleFindings.map((finding, index) => React.createElement("button", {
                key: `${finding.code}-${finding.nodeId ?? finding.edgeId ?? index}`,
                className: `df-finding is-${finding.level}`,
                "data-df-finding-level": finding.level,
                onClick: () => focusFinding(finding)
              },
                React.createElement("span", { className: "df-finding__dot" }),
                React.createElement("span", null,
                  React.createElement("span", { className: "df-finding__doc" }, findingDocumentLabel(finding)),
                  React.createElement("span", { className: "df-finding__message" }, finding.message),
                  finding.suggestion && React.createElement("span", { className: "df-finding__suggestion" }, finding.suggestion)
                )
              ))
        )
      ),
      React.createElement("div", { className: "df-assistant__preview" },
        React.createElement("div", { className: "df-assistant__preview-head" },
          React.createElement("span", { className: "df-assistant__preview-title" }, optimizationProposal
            ? `${t.proposalDecision} · ${assistantDocLabel} · ${optimizationStale ? t.staleSuggestion : t.suggestionPreview}`
            : `${t.proposalDecision} · ${t.proposalPending}`),
          optimizationProposal && React.createElement("span", null,
            React.createElement("button", { className: "df-btn is-ghost", "data-df-action": "discard-optimization", onClick: discardOptimization }, t.discardSuggestion),
            React.createElement("button", { className: "df-btn is-primary", "data-df-action": "accept-optimization", onClick: acceptOptimization, disabled: !assistantDraft || optimizationStale }, t.acceptSuggestion)
          )
        ),
        optimizationProposal
          ? React.createElement("textarea", { value: assistantDraft, onChange: (event) => setAssistantDraft(event.target.value), spellCheck: false })
          : React.createElement("div", { className: "df-assistant__pending" },
              React.createElement("span", null, `${t.proposalPending} · ${t.proposalIdle}`)
            )
      )
    )
  );

  const cancelConfirmDialog = cancelConfirm && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget) setCancelConfirm(null);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-cancel-confirm-title" },
      React.createElement("h3", { id: "df-cancel-confirm-title" },
        cancelConfirm.mode === "logic" ? t.cancelConfirmLogic : t.cancelConfirmDoc),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", "data-df-action": "wait-cancel", autoFocus: true, onClick: () => setCancelConfirm(null) }, t.waitMore),
        React.createElement("button", {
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

  const topologyConfirmDialog = topologyApplyConfirm && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget && !topologyApplyBusy) setTopologyApplyConfirm(false);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-topology-apply-title" },
      React.createElement("h3", { id: "df-topology-apply-title" }, t.topologyApplyTitle),
      React.createElement("p", null, t.topologyApplyWarning),
      topologyDelta && React.createElement("div", { className: "df-topology-summary" },
        React.createElement("span", null, `${t.topologyNodes}: +${topologyDelta.nodes.added.length} / −${topologyDelta.nodes.removed.length} / ~${topologyDelta.nodes.changed.length}`),
        React.createElement("span", null, `${t.topologyEdges}: +${topologyDelta.edges.added.length} / −${topologyDelta.edges.removed.length} / ~${topologyDelta.edges.changed.length}`)
      ),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", disabled: topologyApplyBusy, onClick: () => setTopologyApplyConfirm(false) }, t.cancel),
        React.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-apply-topology",
          disabled: topologyApplyBusy,
          autoFocus: true,
          onClick: applyTopologyChanges
        }, topologyApplyBusy ? t.topologyApplying : t.topologyApplyConfirm)
      )
    )
  );

  const gatePickerDialog = gatePickerOpen && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget) setGatePickerOpen(false);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-gate-picker-title" },
      React.createElement("h3", { id: "df-gate-picker-title" }, t.chooseGateTitle),
      React.createElement("p", null, t.chooseGateIntro),
      React.createElement("div", { className: "df-gate-grid" },
        CONDITION_GATE_TYPES.map((gateType) => React.createElement("button", {
          key: gateType,
          type: "button",
          className: "df-gate-choice",
          "data-df-gate-type": gateType,
          onClick: () => {
            setGatePickerOpen(false);
            createNode("condition", gateType);
          }
        },
          React.createElement("strong", null, t.gateType[gateType]),
          React.createElement("span", null, t.gateDescription[gateType])
        ))
      ),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", onClick: () => setGatePickerOpen(false) }, t.cancel)
      )
    )
  );

  const branchPickerDialog = pendingConnection && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget) setPendingConnection(null);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-branch-picker-title" },
      React.createElement("h3", { id: "df-branch-picker-title" }, t.chooseBranchTitle),
      React.createElement("p", null, t.chooseBranchIntro),
      React.createElement("div", { className: "df-branch-options" },
        ["true", "false"].map((branch) => React.createElement("button", {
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
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", onClick: () => setPendingConnection(null) }, t.cancel)
      )
    )
  );

  const connectionWarningDialog = connectionWarning && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget) setConnectionWarning(null);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-connection-warning-title" },
      React.createElement("h3", { id: "df-connection-warning-title" }, t.connectionWarningTitle),
      React.createElement("p", null, connectionWarning),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn is-primary", autoFocus: true, onClick: () => setConnectionWarning(null) }, t.dismiss)
      )
    )
  );

  const deleteFlowConfirmDialog = deleteFlowConfirm && currentFlow && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget && !deleteFlowBusy) setDeleteFlowConfirm(false);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-delete-flow-title" },
      React.createElement("h3", { id: "df-delete-flow-title" }, t.deleteFlowTitle + String(currentFlow.name ?? currentFlow.id)),
      React.createElement("p", null, currentFlow.sessionId ? t.deleteFlowWarningOwned : t.deleteFlowWarningShared),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", autoFocus: true, disabled: deleteFlowBusy, onClick: () => setDeleteFlowConfirm(false) }, t.cancel),
        React.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-delete-flow",
          style: { background: "var(--df-err)", borderColor: "var(--df-err)" },
          disabled: deleteFlowBusy,
          onClick: deleteCurrentFlow
        }, deleteFlowBusy ? t.deleteFlowBusyLabel : t.deleteFlowConfirm)
      )
    )
  );

  const switchFlowConfirmDialog = switchFlowTarget && React.createElement("div", {
    className: "df-confirm-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget) setSwitchFlowTarget(null);
    }
  },
    React.createElement("div", { className: "df-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-switch-flow-title" },
      React.createElement("h3", { id: "df-switch-flow-title" }, t.switchFlowTitle),
      React.createElement("p", null, t.switchFlowWarning),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", { className: "df-btn", autoFocus: true, onClick: () => setSwitchFlowTarget(null) }, t.cancel),
        React.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "confirm-switch-flow",
          onClick: discardAndSwitchFlow
        }, t.switchFlowConfirm)
      )
    )
  );

  const residentPromptDialog = residentPromptOpen && React.createElement("div", {
    className: "df-resident-backdrop",
    role: "presentation",
    onPointerDown: (event) => {
      if (event.target === event.currentTarget && !residentBusy) setResidentPromptOpen(false);
    }
  },
    React.createElement("div", { className: "df-confirm df-resident-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "df-resident-title" },
      React.createElement("h3", { id: "df-resident-title" }, t.residentTitle),
      React.createElement("p", null, t.residentDescription),
      React.createElement("div", { className: "df-confirm__actions" },
        React.createElement("button", {
          className: "df-btn",
          "data-df-action": "resident-decline",
          disabled: residentBusy,
          onClick: () => applyResidentChoice(false)
        }, t.residentDisable),
        React.createElement("button", {
          className: "df-btn is-primary",
          "data-df-action": "resident-enable",
          autoFocus: true,
          disabled: residentBusy,
          onClick: () => applyResidentChoice(true)
        }, t.residentEnable)
      )
    )
  );

  const topologyApplyButton = topologyDirty && React.createElement("div", { className: "df-topology-apply" },
    React.createElement("button", {
      type: "button",
      className: "df-btn is-primary",
      "data-df-action": "apply-topology",
      disabled: topologyApplyBusy,
      onClick: () => setTopologyApplyConfirm(true)
    },
      React.createElement("span", { className: "df-topology-apply__icon", "aria-hidden": true }, topologyApplyBusy ? "◌" : "✓"),
      React.createElement("span", null, topologyApplyBusy ? t.topologyApplying : t.topologyApply),
      topologyDelta?.count > 0 && React.createElement("span", { className: "df-topology-apply__count" }, topologyDelta.count)
    )
  );

  const hiddenAgentFinalizeButton = React.createElement("button", {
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
    gridTemplateColumns: hubOpen
      ? "minmax(0,1fr)"
      : `${Math.round(effectiveDocumentWidth)}px 9px minmax(0,1fr) 9px ${Math.round(effectiveInspectorWidth)}px`
  };
  const leftSplitter = React.createElement("div", {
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
  const rightSplitter = React.createElement("div", {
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
  const assistantSplitter = React.createElement("div", {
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
  const scoreDialog = hasScores && React.createElement("dialog", {
    key: currentId, ref: scoresRef, className: "df-confirm df-scores", "aria-label": t.evaluations, onKeyDown: dismissDialog
  },
    React.createElement("h3", null, t.evaluations),
    React.createElement("p", null, scores.benchmark),
    React.createElement("p", null, `${scores.loss} ≤ ${scores.target}`),
    scores.accepted && React.createElement("p", null,
      `${t.acceptedScore}: r${scores.accepted.revision} · ${scores.accepted.passed ? t.passed : t.failedScore} · loss ${scores.accepted.loss}`),
    scores.candidate && React.createElement("p", null,
      `${t.candidateScore}: r${scores.candidate.revision} · ${t.awaitingRun}`),
    React.createElement("ol", null, (scores.recent ?? []).slice().reverse().map((item, i) =>
      React.createElement("li", { key: i },
        React.createElement("strong", null,
          `r${item.revision} · ${item.source === "user_feedback" ? t.userFeedback : item.passed && item.loss <= scores.target ? t.passed : t.failedScore} · loss ${item.loss}`),
        React.createElement("time", null, new Date(item.at).toLocaleString()),
        React.createElement("p", null, item.feedback ?? item.note)))),
    React.createElement("form", { method: "dialog", className: "df-confirm__actions" },
      React.createElement("button", { className: "df-btn", type: "submit" }, t.closeScores))
  );

  const liveBar = currentId && React.createElement("div", {
    className: `df-livebar${liveRun ? ` is-${liveRun.status}` : ""}`,
    "data-df-live": liveRun ? liveRun.status : "idle",
    role: "status",
    "aria-live": "polite"
  },
    React.createElement("span", { className: "df-livebar__dot" }),
    React.createElement("span", { className: "df-livebar__label" }, t.liveRun),
    liveRun
      ? React.createElement("span", { className: "df-livebar__step", title: liveStepLabel ?? "" },
          `${t.liveRunStatus?.[liveRun.status] ?? liveRun.status}${liveStepLabel ? ` · ${liveStepLabel}` : ""}`)
      : React.createElement("span", { className: "df-livebar__note", title: "flow_progress(step_id, status=running)" }, t.liveRunHint),
    liveRun && React.createElement("span", { className: "df-livebar__meter", title: progress.detail },
      React.createElement("progress", { value: progress.resolved, max: progress.total || 1,
        "aria-label": t.liveCount, "aria-valuetext": progress.detail }),
      `${progress.resolved}/${progress.total}`),
    liveRun && React.createElement("span", { className: "df-livebar__note", title: liveNote }, liveNote),
    hasScores && React.createElement("button", {
      type: "button", className: "df-livebar__btn", "data-df-action": "show-scores",
      title: t.evaluations, "aria-haspopup": "dialog",
      onClick: () => scoresRef.current?.showModal()
    }, `RSI · ${scores.candidate
      ? `${t.candidateScore} r${scores.candidate.revision}`
      : scores.accepted ? `${t.acceptedScore} r${scores.accepted.revision}` : t.rsiIdle}`),
    liveRun?.currentStepId && React.createElement("button", {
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

  return React.createElement("div", { className: `df-studio${hubOpen ? " is-hub" : ""}`, ref: studioRef, style: studioStyle },
    toolbar,
    React.createElement("div", { className: "df-studio-body", hidden: hubOpen },
    React.createElement("div", { className: "df-run-strip" }, liveBar),
    documentRail,
    leftSplitter,
    React.createElement("div", { className: "df-canvas-shell", ref: canvasShellRef },
      hiddenAgentFinalizeButton,
      switchFlowConfirmDialog,
      deleteFlowConfirmDialog,
      cancelConfirmDialog,
      topologyConfirmDialog,
      gatePickerDialog,
      branchPickerDialog,
      connectionWarningDialog,
      scoreDialog,
      React.createElement("div", { className: "df-canvas-stage" },
        React.createElement(GraphCanvas, {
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
        flows.length === 0 && React.createElement("div", { className: "df-empty-flow", "aria-live": "polite" },
          React.createElement("div", { className: "df-empty-flow__card" },
            React.createElement("strong", null, allFlows.length > 0 ? t.noFlowWithHistory : t.noFlow),
            React.createElement("span", null, allFlows.length > 0 ? t.emptyFlowHintWithHistory : t.emptyFlowHint)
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
    React.createElement("footer", { className: "df-footer" },
      React.createElement("span", { className: "df-status", title: message, role: "status" }, message),
      React.createElement("span", { className: "df-titlebar__rev" }, `DeepSeek Flow · ${CLIENT_REV}`)),
    historyBase && React.createElement(VersionHistory, {
      connection, sessionId, current: historyBase, t, onClose: () => setHistoryBase(null),
      onRestore: (saved) => {
        if (currentIdRef.current !== saved.id) return;
        setFlows((items) => items.map((item) => item.id === saved.id ? saved : item));
        showFlow(saved);
        setDirty(false);
        setMessage(t.saved);
        refreshRef.current?.();
      }
    }),
    ),
    hubMounted && React.createElement(HubPanel, {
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

// ============ 视图 ============
function DeepSeekFlowView({ connection, sessionId, language: initialLanguage, locale }) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => {
    if (!locale || typeof locale.subscribe !== "function") return undefined;
    const update = () => setLanguage(localeLanguage(locale));
    update();
    return locale.subscribe(update);
  }, [locale]);
  const rootRef = React.useRef(null);
  useLayoutEffect(() => {
    const scrollBody = rootRef.current?.closest?.("[data-conversation-scroll]");
    if (!scrollBody) return undefined;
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
  return React.createElement("div", { className: "deepseek-flow-root", ref: rootRef, "data-df-immersive-view": "true" },
    React.createElement("main", { className: "df-main" },
      React.createElement(Studio, { key: sessionId, connection, sessionId, language })
    )
  );
}

// ============ 插件入口 ============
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

export { apply, inject };
