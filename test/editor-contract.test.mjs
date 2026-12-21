import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const clientSources = await Promise.all([
  "../src/client/entry.js",
  "../src/client/graph-canvas.js",
  "../src/client/graph-model.js",
  "../src/client/i18n.js",
  "../src/client/styles.js"
].map((path) => readFile(new URL(path, import.meta.url), "utf8")));
const client = clientSources.join("\n");
const host = await readFile(new URL("../lib/index.js", import.meta.url), "utf8");
const documents = await readFile(new URL("../lib/document-workflow.js", import.meta.url), "utf8");
const agentAssistant = await readFile(new URL("../lib/agent-assistant.js", import.meta.url), "utf8");
const topologyReview = await readFile(new URL("../lib/topology-review.js", import.meta.url), "utf8");
const descriptors = await readFile(new URL("../lib/typert.descriptors.js", import.meta.url), "utf8");
const build = await readFile(new URL("../scripts/build.mjs", import.meta.url), "utf8");
const ensureDeps = await readFile(new URL("../scripts/ensure-deps.sh", import.meta.url), "utf8");
const workspaceConfig = await readFile(new URL("../pnpm-workspace.yaml", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const bundledSkill = await readFile(new URL("../skills/deepseek-flow/SKILL.md", import.meta.url), "utf8");

test("both side panels resize from their edges and collapse below a threshold", () => {
  assert.match(client, /documentsOpen/);
  assert.match(client, /inspectorOpen/);
  assert.match(client, /beginPanelResize/);
  assert.match(client, /PANEL_COLLAPSE_THRESHOLD\s*=\s*108/);
  assert.match(client, /df-splitter--left/);
  assert.match(client, /df-splitter--right/);
  assert.match(client, /role:\s*"separator"/);
  assert.match(client, /gridTemplateColumns/);
  assert.doesNotMatch(client, /@media\(max-width:760px\)\{\.df-inspector\{display:none/);
});

test("every flow box owns exactly one left and one right handle and every edge has a closed arrow", () => {
  assert.equal((client.match(/className: "df-graph__handle df-graph__handle--/g) ?? []).length, 2);
  assert.match(client, /df-graph__handle--target/);
  assert.match(client, /df-graph__handle--source/);
  assert.match(client, /markerEnd: `url\(#\$\{markerIdRef\.current\}\)`/);
  assert.match(client, /M 0 0 L 10 5 L 0 10 Z/);
  assert.match(client, /onConnect/);
  assert.match(client, /connectHint/);
  assert.doesNotMatch(client, /React\.createElement\(Handle|Position\.Left|Position\.Right/);
});

test("condition boxes choose a gate first and enforce labeled outgoing branches", () => {
  assert.match(client, /gatePickerOpen/);
  assert.match(client, /pendingConnection/);
  assert.match(client, /connectionWarning/);
  assert.match(client, /CONDITION_GATE_TYPES\.map/);
  for (const gate of ["nand", "nor", "xor", "xnor"]) assert.match(client, new RegExp(`${gate}:`));
  assert.match(client, /"data-df-gate-type": gateType/);
  assert.match(client, /"data-df-branch": branch/);
  assert.match(client, /conditionConnection|connectionProblem/);
  assert.match(client, /availableGateBranches/);
  assert.match(client, /validateGateBranch/);
  assert.match(client, /if \(gateType === "ifElse"\)/);
  assert.match(client, /commitConnection\(conn, gateType\)/);
  assert.match(client, /selectedConditionInputs/);
  assert.match(client, /selectedGateArityValid/);
  assert.match(client, /gateRule\(selectedNode\.data\.gateType\)/);
  assert.match(client, /inputPredicates/);
  assert.match(client, /t\.logicInputs/);
  assert.match(client, /onConnectionRejected/);
  assert.match(client, /gateChangeBlocked/);
  assert.match(client, /feedbackConnectionMode/);
  assert.match(client, /feedbackConnect/);
  assert.match(client, /autoLogicLabel/);
  assert.match(client, /sourceHandle: branch/);
  assert.match(client, /t\.gateTypeLabel/);
});

test("arrows stay prominent across themes, never fill, and long flows can fit", () => {
  assert.match(client, /markerWidth:\s*10/);
  assert.match(client, /markerHeight:\s*10/);
  assert.match(client, /fill: "var\(--df-brand\)"/);
  assert.match(client, /fill:none!important/);
  assert.match(client, /stroke-width:2\.6/);
  assert.ok(Number(client.match(/GRAPH_MIN_ZOOM\s*=\s*([\d.]+)/)?.[1]) <= 0.2);
  assert.match(client, /--df-node-title/);
  assert.match(client, /is-overview/);
  assert.match(client, /minZoom:\s*GRAPH_MIN_ZOOM/);
  assert.match(client, /fitAll/);
  assert.match(client, /\[currentId, fitWholeFlow, flowInstance, studioWidth, documentsOpen, inspectorOpen\]/);
  assert.doesNotMatch(client, /react-flow__/);
});

test("Flow view hides only the current Harness composer and restores it on unmount", () => {
  assert.match(client, /useLayoutEffect/);
  assert.match(client, /closest\?\.\("\[data-conversation-scroll\]"\)/);
  assert.match(client, /:scope > \[data-composer-seat\]/);
  assert.match(client, /data-deepseek-flow-immersive/);
  assert.match(client, /composerSeat\.inert = true/);
  assert.match(client, /removeAttribute\("data-deepseek-flow-immersive"\)/);
  assert.match(client, /composerSeat\.inert = previousInert/);
});

test("client visual colors use host theme tokens instead of fixed literals", () => {
  assert.match(client, /--dsw-alias-brand-primary/);
  assert.doesNotMatch(client, /#[0-9a-fA-F]{3,8}|rgba?\(/);
});

test("DeepSeekFlow reports live progress without a workflow execution endpoint", () => {
  for (const source of [client, host, descriptors]) {
    assert.doesNotMatch(source, /dflow\/run(?!State)/);
    assert.doesNotMatch(source, /dflow\/runs/);
    assert.doesNotMatch(source, /workflowEngine/);
  }
  assert.match(host, /name:\s*"flow_progress"/);
  assert.match(client, /dflow\/liveState/);
  assert.match(descriptors, /"runState"/);
  assert.match(descriptors, /"liveState"/);
  assert.doesNotMatch(host, /name:\s*"flow_runs"/);
  assert.doesNotMatch(client, /className:\s*"df-actionbar"/);
});

test("DeepSeekFlow shows stored live progress in the Studio without executing a workflow", () => {
  assert.match(host, /name:\s*"flow_progress"/);
  assert.match(host, /async runState\(sessionId, flowId\)/);
  assert.match(client, /remoteCall\(connection, "dflow\/liveState"/);
  assert.match(client, /data-df-live/);
  assert.match(client, /df-livebar__step/);
  assert.match(client, /is-run-running/);
  assert.match(client, /df-node__run/);
  assert.match(client, /is-run-active/);
  assert.match(client, /data-run-status/);
  assert.match(client, /flow_progress/);
});

test("current Session can read the complete flow and evaluate gates without running Agent steps", () => {
  assert.match(host, /name:\s*"flow_read"/);
  assert.match(host, /name:\s*"flow_evaluate"/);
  assert.match(host, /workflowContent/);
  assert.match(host, /orderedNodeIds\(flow\)/);
  assert.match(host, /Use logicContract or flow_evaluate/);
  assert.match(host, /evaluateFlowLogic\(stored, requiredJsonObject\(args, "values"\)\)/);
  assert.match(host, /optionalJsonArray\(args, "steps"\)/);
  assert.match(host, /optionalJsonArray\(args, "connections"\)/);
  assert.match(host, /optionalJsonObject\(args, "flow"\)/);
});

test("bottom assistant manually delegates validation and optimization to a one-shot Agent", () => {
  assert.match(client, /df-assistant/);
  assert.match(client, /dflow\/assist/);
  assert.match(client, /runLogicValidation/);
  assert.match(client, /runDocumentOptimization/);
  assert.match(client, /topologyDirty && assistantBusy !== "logic" \? " is-disabled" : ""/);
  assert.match(client, /setCancelConfirm\(\{ mode: "logic" \}\)/);
  assert.match(client, /setCancelConfirm\(\{ mode: "document" \}\)/);
  assert.match(client, /cancelConfirm\.mode === "logic" \? t\.cancelConfirmLogic/);
  assert.match(client, /"data-df-action": "confirm-cancel-agent"/);
  assert.match(client, /"data-df-action": "wait-cancel"/);
  assert.match(client, /t\.cancelValidation/);
  assert.match(client, /entry\.status === "cancelled"/);
  assert.doesNotMatch(client, /"data-df-action": "cancel-agent"/);
  assert.doesNotMatch(client, /onClick: runDocumentOptimization/);
  assert.match(client, /"data-df-action": "logic-validation"/);
  assert.match(client, /"data-df-action": "optimize-document"/);
  assert.match(client, /acceptOptimization/);
  assert.match(client, /discardOptimization/);
  assert.match(client, /staleSuggestion/);
  assert.match(client, /sessionId, requestId, flow, mode: "logic"/);
  assert.match(client, /sessionId, requestId, flow, mode: "optimize"/);
  assert.doesNotMatch(client, /Manual only|全程手动/);
  assert.doesNotMatch(client, /runAssistant\("debug"\)|staticDebug|Static debug|静态 Debug/);
  assert.doesNotMatch(client, /copyForSession|copySession/);
  assert.equal((client.match(/remoteCall\(connection, "dflow\/assist"/g) ?? []).length, 2);
  assert.match(client, /remoteCall\(connection, "dflow\/assistCancel"/);
  assert.match(client, /flex:none/);
  assert.match(client, /beginAssistantResize/);
  assert.match(client, /ASSISTANT_COLLAPSE_THRESHOLD/);
  assert.match(client, /df-assistant-splitter/);
  assert.match(host, /runAgentAssist/);
  assert.match(host, /ctx\.inject\(\["agents", "subagents"\]/);
  assert.match(host, /cancelAgentAssist/);
  assert.doesNotMatch(host, /optimizeWorkflowDocument|reviewWorkflow/);
  assert.match(host, /Unsupported dflow\/assist mode/);
  assert.doesNotMatch(client, /optimize-workflow/);
  assert.doesNotMatch(host, /"optimize-workflow"/);
  assert.match(host, /DEFAULT_ASSIST_TIMEOUT_MS = 10 \* 60_000/);
  assert.match(host, /assistantTimeoutMs[\s\S]{0,400}DEFAULT_ASSIST_TIMEOUT_MS/);
});

test("document navigation centers nodes with a slow interruptible animation", () => {
  assert.match(client, /focusNode/);
  assert.match(client, /flowInstance\?\.focusNode\?\.\(id, \{ duration: 720 \}\)/);
  assert.match(client, /requestAnimationFrame\(tick\)/);
  assert.match(client, /1 - Math\.pow\(1 - progress, 4\)/);
  assert.match(client, /cancelViewportAnimation/);
});

test("mouse wheel only zooms around the pointer and running steps auto-focus", () => {
  const canvas = clientSources[1];
  const entry = clientSources[0];
  assert.match(canvas, /event\.preventDefault\(\)/);
  assert.match(canvas, /const delta = Math\.abs\(deltaY\) >= Math\.abs\(deltaX\) \? deltaY : deltaX/);
  assert.match(canvas, /const unit = event\.deltaMode === 1 \? 16 : event\.deltaMode === 2 \? rect\.height : 1/);
  assert.match(canvas, /const factor = Math\.exp\(-delta \* unit \* 0\.0012\)/);
  assert.match(canvas, /x: cursorX - \(cursorX - current\.x\) \* \(zoom \/ current\.zoom\)/);
  assert.match(canvas, /y: cursorY - \(cursorY - current\.y\) \* \(zoom \/ current\.zoom\)/);
  assert.match(canvas, /GRAPH_MIN_ZOOM, GRAPH_MAX_ZOOM/);
  assert.match(canvas, /canvas\.addEventListener\("wheel", onCanvasWheel, \{ passive: false \}\)/);
  assert.match(entry, /liveRun\?\.status === "running"/);
  assert.match(entry, /liveRun\.steps\?\.\[liveRun\.currentStepId\]\?\.status === "running"/);
  assert.match(entry, /const autoFocusVisit = autoFocusStepId \? liveRun\.steps\?\.\[autoFocusStepId\]\?\.startedAt \?\? 0 : 0/);
  assert.match(entry, /autoFocusStepIdRef\.current = autoFocusStepId/);
  assert.match(entry, /options\.respectLiveRun && autoFocusStepIdRef\.current/);
  assert.match(entry, /fitWholeFlow\(320, \{ respectLiveRun: true \}\)/);
  assert.match(entry, /flowInstance\.focusNode\?\.\(autoFocusStepId, \{ duration: 520 \}\)/);
  assert.match(entry, /const key = `\$\{currentId\}:\$\{liveRun\.runId\}:\$\{autoFocusStepId\}:\$\{autoFocusVisit\}:\$\{studioWidth\}:\$\{documentsOpen\}:\$\{inspectorOpen\}`/);
  assert.match(entry, /if \(previous\?\.key === key && previous\.flowInstance === flowInstance\) return undefined/);
});

test("assistant columns keep findings and full Markdown independently scrollable", () => {
  assert.match(client, /\.df-docrail__list\{flex:1 1 0;height:0;min-height:0;overflow:auto/);
  assert.match(client, /\.df-findings\{flex:1 1 0;height:0;min-height:0;overflow:auto/);
  assert.match(client, /\.df-assistant__preview-head\{position:sticky/);
  assert.match(client, /\.df-assistant__preview textarea\{flex:1;min-height:0;resize:none;overflow:auto/);
  assert.match(client, /\.df-assistant\.is-open\{max-height:min\(440px,54%\)\}/);
  assert.match(client, /proposalPending/);
});

test("unused top-level New button is removed while flow-box creation remains", () => {
  assert.doesNotMatch(client, /onClick: newFlow/);
  assert.doesNotMatch(client, /const newFlow = async/);
  assert.match(client, /const addBar/);
  assert.match(client, /onClick: \(\) => addNode\(kind\)/);
});

test("Error and Warn counters are real toggle filters", () => {
  assert.match(client, /React\.createElement\("button", \{\s*key: "error"/);
  assert.match(client, /React\.createElement\("button", \{\s*key: "warning"/);
  assert.match(client, /"data-df-filter": "error"/);
  assert.match(client, /"data-df-filter": "warning"/);
  assert.match(client, /setFindingFilter\(\(value\) => value === "error" \? null : "error"\)/);
  assert.match(client, /visibleFindings\.map/);
  assert.match(client, /aria-pressed/);
  assert.doesNotMatch(client, /setAssistantResult/);
});

test("client manifest mirrors services and slot packages actually consumed", () => {
  assert.deepEqual(manifest.dsh.client.inject, [
    "@deepseek-ai/dsh-client-connection",
    "@deepseek-ai/dsh-client-locale",
    "@deepseek-ai/dsh-client-ui-conversation",
    "@deepseek-ai/dsh-client-ui-slots"
  ]);
  assert.deepEqual(JSON.parse(client.match(/const inject = (\[[^;]+\])/)[1]), ["slots", "connection", "locale"]);
  assert.match(client, /ctx\.slots\.inject\("conversation\.view"/);
  assert.ok(manifest.files.includes("lib"));
  assert.ok(manifest.files.includes("skills"));
  assert.ok(manifest.files.includes("cordis.patch.yml"));
  assert.equal(manifest.files.includes("test"), false);
  assert.ok(manifest.exports["./client"]);
});

test("client source imports every React hook it calls without a namespace", () => {
  const entry = clientSources[0];
  const namedImport = entry.match(/import React,\s*\{([^}]+)\}\s*from "react"/);
  assert.ok(namedImport, "expected a named React import in the client entry");
  const importedHooks = new Set(namedImport[1].split(",").map((name) => name.trim()));
  for (const hook of ["useState", "useEffect", "useLayoutEffect", "useMemo", "useCallback", "useRef"]) {
    if (new RegExp(`(?<!\\.)\\b${hook}\\s*\\(`).test(entry)) {
      assert.ok(importedHooks.has(hook), `${hook} is called without React. but is not imported`);
    }
  }
});

test("DeepSeekFlow exposes only workflow tools and does not own unrelated vision execution", () => {
  assert.doesNotMatch(host, /vision_describe|vision\.py|execFile/);
  assert.match(host, /name:\s*"flow_create"/);
  assert.match(host, /name:\s*"flow_read"/);
});

test("editor convenience includes undo redo, validation, layout, pan and zoom without a minimap", () => {
  assert.match(client, /undoGraph/);
  assert.match(client, /redoGraph/);
  assert.match(client, /reconnectFlowEdge/);
  assert.match(client, /isValidConnection/);
  assert.match(client, /layoutNodes/);
  assert.match(client, /beginPan/);
  assert.match(client, /zoomAtCenter/);
  assert.match(client, /screenToWorld/);
  assert.doesNotMatch(client, /MiniMap|ReactFlow|@xyflow\/react/);
});

test("client build carries a visible content revision for cache diagnosis", () => {
  assert.match(client, /CLIENT_REV/);
  assert.match(client, /df-titlebar__rev/);
  assert.match(build, /createHash\("sha256"\)/);
  assert.match(build, /lib\/client\.rev/);
  assert.match(build, /replaceAll\("__DEEPSEEK_FLOW_CLIENT_REV__"/);
  assert.match(build, /wrapped = wrapped\.replace\([^\n]*client-rev/);
  assert.match(build, /dependency-free offline wrapper/);
});

test("Studio serializes autosaves while carrying the latest persisted revision", () => {
  assert.match(client, /persistedRevisionRef/);
  assert.match(client, /\{ \.\.\.documentOnly, revision: persistedRevision \}/);
  assert.match(client, /persistedRevisionRef\.current\.set\(saved\.id/);
  assert.match(host, /nextFlowRevision/);
  assert.match(host, /documentPolicy: "prefer-flow"/);
  assert.match(host, /archiveObsoleteDocuments/);
});

test("topology edits require an explicit bottom-right main-Session review before persistence", () => {
  assert.match(client, /topologyDirty/);
  assert.match(client, /df-topology-apply/);
  assert.match(client, /"data-df-action": "apply-topology"/);
  assert.match(client, /"data-df-action": "confirm-apply-topology"/);
  assert.match(client, /dflow\/topologyApply/);
  assert.match(client, /mergeDocumentEdits/);
  assert.match(client, /baseTopology: topologyProjection\(baseFlow\)/);
  assert.match(client, /topologyApplyFailed/);
  assert.match(client, /df-canvas-stage/);
  assert.match(host, /runMainSessionTopologyReview/);
  assert.match(host, /topologySignature\(latestBase\) !== topologySignature\(baseTopology\)/);
  assert.match(host, /validateFlow\(rebuilt\)/);
  assert.match(host, /alreadyPersisted/);
  assert.match(client, /topologySyncDecision/);
  assert.match(client, /topologyAlreadyPersisted/);
  assert.match(descriptors, /"topologyApply"/);
});

test("external file topology uses an invisible direct-finalize path while canvas edits keep review", () => {
  assert.match(host, /name:\s*"flow_finalize_canvas"/);
  assert.match(host, /agentFinalizeRequests/);
  assert.match(host, /skippedMainSession:\s*true/);
  assert.match(host, /documentPolicy:\s*"prefer-disk"/);
  assert.match(client, /canvasTopologyEditedRef/);
  assert.match(client, /markCanvasTopologyEdit/);
  assert.match(client, /dflow\/finalizePending/);
  assert.match(client, /dflow\/topologyFinalize/);
  assert.match(client, /data-df-action": "agent-finalize-topology"/);
  assert.match(client, /hidden:\s*true/);
  assert.match(client, /source:\s*"external-files"/);
  assert.match(descriptors, /"finalizePending"/);
  assert.match(descriptors, /"topologyFinalize"/);
});

test("flow deletion and draft-discard switching are explicit guarded actions", () => {
  assert.match(client, /"data-df-action": "delete-flow"/);
  assert.match(client, /"data-df-action": "confirm-delete-flow"/);
  assert.match(client, /deleteFlowWarningOwned/);
  assert.match(client, /deleteFlowWarningShared/);
  assert.match(client, /remoteCall\(connection, "dflow\/delete"/);
  assert.match(client, /setSwitchFlowTarget/);
  assert.match(client, /"data-df-action": "confirm-switch-flow"/);
  assert.match(client, /switchFlowWarning/);
  assert.match(host, /async revisions\(sessionId\)/);
  assert.match(host, /if \(shared === true\) return \(await deleteSharedFlow/);
  assert.match(descriptors, /"revisions"/);
  assert.match(descriptors, /\["sessionId", "id", "shared"\]/);
});

test("canvas drag stays local until pointer-up and background sync is revision-gated", () => {
  assert.match(client, /setLiveDrag/);
  assert.doesNotMatch(client, /onNodeMove\?\.\(node\.id, \{\s*x: origin\.x \+ \(next\.clientX - startX\)/);
  assert.match(client, /screenCenter/);
  assert.match(client, /dflow\/revisions/);
  assert.match(client, /flowMetaSnapshot/);
  assert.match(client, /document\.hidden/);
  assert.match(client, /deepseek-flow:positions:\$\{currentIdRef\.current\}/);
  assert.match(client, /if \(assistMenuOpen\) \{ setAssistMenuOpen\(false\); return; \}/);
  assert.match(client, /assistProvider/);
});

test("AI results and unapplied drafts survive view switches and host restarts", () => {
  assert.match(host, /import \{ UiStateStore \} from "\.\/ui-state\.js"/);
  assert.match(host, /const uiState = new UiStateStore\(root\)/);
  assert.match(host, /uiState,/);
  assert.match(host, /recordAssist\(this\.host/);
  assert.match(host, /assistResultTtlMs: Number\.isFinite\(configuredResultTtl\)/);
  assert.match(host, /async draftSave\(request\)/);
  assert.match(host, /this\.host\.uiState\.assistHistory\(sessionId, this\.host\.assistResultTtlMs\)/);
  assert.match(descriptors, /"draftSave"/);
  assert.match(descriptors, /"draftGet"/);
  assert.match(descriptors, /"draftClear"/);
  // Client: restore waits for the initial load (no race), validation keyed per flow,
  // drafts debounce to disk, pending document edits flush on unmount.
  assert.match(client, /initialLoadRef/);
  assert.match(client, /await \(initialLoadRef\.current \?\? Promise\.resolve\(\)\)/);
  assert.match(client, /validationStoreRef/);
  assert.match(client, /dflow\/draftSave/);
  assert.match(client, /restorePersistedDraft/);
  assert.match(client, /dflow\/draftClear/);
  assert.match(client, /flushDocumentsRef\.current\?\.\(\)/);
  assert.match(client, /draftRestored/);
  // showFlow no longer wipes AI results.
  assert.doesNotMatch(client, /setValidationResult\(null\)/);
});

test("I/O and polling safeguards prevent write amplification and runaway loops", () => {
  // 磁盘：内容不变不写盘；assist 与 drafts 分文件；草稿负载去重。
  assert.match(documents, /writeIfChanged/);
  assert.match(client, /lastDraftPayloadRef/);
  assert.match(client, /payload === lastDraftPayloadRef\.current/);
  // 轮询：单条 key 查询、连续失败上限、总时长上限、全部登记可取消。
  assert.match(host, /this\.host\.uiState\.assistEntry\(sessionId, key\)/);
  assert.match(descriptors, /\["sessionId", "key"\]/);
  assert.ok(client.includes("key: `${sessionId}:${agentRequestId}`"));
  assert.match(client, /failures >= 10/);
  assert.match(client, /20 \* 60_000/);
  assert.match(client, /pollsRef/);
  assert.match(client, /trackPoll\(requestId/);
  assert.match(client, /for \(const cancel of pollsRef\.current\) cancel\(\)/);
  // 内存：终态条目即出 Map；子代理默认超时兜底。
  assert.match(host, /else host\.assistResults\.delete\(key\)/);
  assert.match(host, /DEFAULT_ASSIST_TIMEOUT_MS = 10 \* 60_000/);
});

test("bundled skill always has a real body and teaches executable gate JSON", () => {
  const body = bundledSkill.replace(/^---\n[\s\S]*?\n---\n/, "").trim();
  assert.ok(body.length > 500);
  assert.match(body, /"predicate": "truthy"/);
  assert.match(body, /"branch": "true"/);
  assert.match(body, /"branch": "false"/);
  assert.match(body, /Do \*\*not\*\* ask the user to click "Apply changes" in Studio/);
  assert.match(body, /flow_finalize_canvas/);
  assert.ok(manifest.files.includes("skills"));
  assert.match(host, /ctx\.inject\(\["skills"\]/);
  assert.match(host, /bundledSkillContent/);
  assert.doesNotMatch(host, /const skills = ctx\.get\("skills"\)/);
  assert.match(body, /Routing gate/);
  assert.match(body, /Benchmark gate/);
  assert.match(body, /flow_create/);
  assert.match(body, /flow_rsi/);
  assert.match(body, /never append lessons/);
  assert.ok(body.length < 7000, `skill body should stay concise, got ${body.length} chars`);
});

test("RSI is built into scaffolds, documents, tools, and the bundled skill", () => {
  assert.match(host, /name:\s*"flow_rsi"/);
  assert.match(host, /normalizeRsiConfig/);
  assert.match(host, /recordRsiEvaluation/);
  assert.match(host, /summarizeRsi/);
  assert.match(host, /rsiState/);
  assert.match(documents, /normalizeRsiConfig/);
  assert.match(documents, /## RSI/);
  assert.match(documents, /flow_rsi/);
  assert.match(documents, /Routing gate/);
  assert.match(documents, /Benchmark gate/);
  assert.match(agentAssistant, /Routing gate/);
  assert.match(agentAssistant, /Benchmark gate/);
  assert.match(agentAssistant, /never append lessons/);
  assert.match(topologyReview, /Routing gate/);
  assert.match(topologyReview, /Benchmark gate/);
  assert.match(bundledSkill, /1 - pass rate/);
  assert.match(bundledSkill, /full rewrite/i);
});

test("dependency repair prefers registry packages, falls back to DSH, and refuses live-web mutation", () => {
  assert.match(ensureDeps, /DSH_NODE_MODULES/);
  assert.match(ensureDeps, /node_modules\/@deepseek-ai/);
  assert.match(ensureDeps, /missing @deepseek-ai\/\$package_name after pnpm install/);
  assert.match(ensureDeps, /127\.0\.0\.1:3080/);
  assert.match(ensureDeps, /refusing to mutate node_modules/);
  assert.match(ensureDeps, /host \+ typert imports: ok/);
  assert.doesNotMatch(ensureDeps, /\brm\s+-/);
  assert.match(workspaceConfig, /^autoInstallPeers:\s*false/m);
  assert.match(workspaceConfig, /allowBuilds:\s*\n\s+esbuild:\s*true/);
  assert.ok(!Object.hasOwn(manifest.dependencies, "@xyflow/react"));
});

test("tools resolve the current Session from agent id or nested session only", () => {
  assert.match(host, /const sid = agent\.id \?\? agent\.session\?\.id/);
  assert.doesNotMatch(host, /agent\.sessionId/);
});

test("Workflow Hub is an embedded Studio view, not a separate modal window", async () => {
  const hub = await readFile(new URL("../src/client/hub-panel.js", import.meta.url), "utf8");
  const smoke = await readFile(new URL("../scripts/hub-ui-smoke.mjs", import.meta.url), "utf8");
  assert.match(hub, /export function HubViewSwitch/);
  assert.match(hub, /export function HubPanel/);
  assert.doesNotMatch(hub, /showModal\(|dialogRef|df-hub-dialog|df-hub-close/);
  assert.match(client, /HubViewSwitch/);
  assert.match(client, /hubMounted/);
  assert.match(client, /if \(hubOpen\) return;/);
  assert.match(client, /className: `df-studio\$\{hubOpen \? " is-hub" : ""\}`/);
  assert.match(client, /gridTemplateColumns: hubOpen\s*\?\s*"minmax\(0,1fr\)"/);
  assert.match(client, /\.df-studio-body\[hidden\]\{display:none\}/);
  assert.match(client, /\.df-hub-view\[hidden\]\{display:none\}/);
  assert.match(hub, /onBusyChange\?\.\(installing \|\| uploading\)/);
  assert.match(smoke, /the Hub must not open a modal/);
  assert.match(smoke, /switching to Studio preserves the Hub draft/);
  assert.match(smoke, /document\.querySelector\("\[data-df-action=view-studio\]"\)\?\.disabled === true/);
});
