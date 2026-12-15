// DeepSeekFlow Host — 每个 session 独立的可视化工作流插件
//
// 存储模型（与 sessionQuery.traceSession 的「session 一一对应」一致）：
//   ~/.dsh/deepseek-flow/shared.json           共享模板（无主，任何 session 可见）
//   ~/.dsh/deepseek-flow/sessions/<id>.json    每个 session 独立的 flows +
//                                               activeFlowId（Studio 下拉选中项）
//
// 能力：
//   - Studio 流程图编辑（client 端原生 SVG/HTML 画布）
//   - 编辑、文档同步与确定性布尔门求值；Agent 步骤由当前 Session 执行
//   - 一句话导入：flow_create/flow_list/flow_read/flow_evaluate/flow_put/flow_delete，
//     自动绑定调用者当前 session（exec.agent.id / exec.agent.session.id）
//   - 内置轻量 RSI：flow_rsi 记录 benchmark/loss，稳定即停、输入或环境变化后再迭代

import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { defineTool } from "@deepseek-ai/dsh-tools";
import {
  createScaffoldFlow,
  loadFlowDocuments,
  normalizeDocumentFlow,
  orderedNodeIds,
  writeFlowDocuments
} from "./document-workflow.js";
import { cancelAgentAssist, runAgentAssist } from "./agent-assistant.js";
import { conditionGateType, gateBranchForEdge } from "./condition-gates.js";
import { DflowStore, flowRevision, nextFlowRevision } from "./dflow-store.js";
import { validateFlow } from "./flow-validation.js";
import { evaluateFlowLogic, logicExecutionContract } from "./logic-semantics.js";
import { applyReviewedTopology, topologyDiff, topologySignature } from "./topology-model.js";
import { optionalJsonArray, optionalJsonObject, requiredJsonObject } from "./tool-arguments.js";
import { runMainSessionTopologyReview } from "./topology-review.js";
import { archiveFlowWorkspace, archiveObsoleteDocuments } from "./workspace-lifecycle.js";
import { UiStateStore } from "./ui-state.js";
import { applyStepUpdate, finishRun, publicRun, resolveStepLabel } from "./run-tracking.js";
import { normalizeRsiConfig, recordRsiEvaluation, resetRsiState, rsiDecisionInstruction, summarizeRsi } from "./rsi.js";
import {
  buildDsfSkillCatalog,
  dsfSkillDescriptor,
  dsfSkillPath,
  dsfSkillSlug,
  ensureDsfDisplayName,
  normalizeDsfSlug,
  renderDsfSkillFile
} from "./dsf-skills.js";
import {
  REPLACED_CREATOR_NAME,
  RESIDENT_SKILL_NAME,
  installResidentController,
  normalizeResidentSetting
} from "./resident.js";

export const name = "deepseek-flow";
// apply() 中通过 ctx.tools.register 注册工具，需声明 tools 服务依赖
export const inject = ["tools"];

const BUNDLED_SKILL_URL = new URL("../skills/deepseek-flow/SKILL.md", import.meta.url);
const AGENT_FINALIZE_TTL_MS = 30 * 60_000;
// 未配置 assistantTimeoutMs 时的兜底：挂死的子代理最多占用 10 分钟，之后可取消/超时释放。
const DEFAULT_ASSIST_TIMEOUT_MS = 10 * 60_000;

function markdownBody(source) {
  const normalized = String(source ?? "").replaceAll("\r\n", "\n");
  if (!normalized.startsWith("---\n")) return normalized.trim();
  const end = normalized.indexOf("\n---\n", 4);
  return end < 0 ? "" : normalized.slice(end + 5).trim();
}

function agentFinalizeKey(sessionId, flowId) {
  return `${sessionId}:${flowId}`;
}

// assist 结果双写：磁盘 ui-state 是事实来源（切视图/重启可恢复）；
// 内存 Map 只保留 running 条目供重复请求判断，终态即删，长驻进程不再无限增长。
async function recordAssist(host, sessionId, key, entry) {
  if (entry.status === "running") host.assistResults.set(key, entry);
  else host.assistResults.delete(key);
  try {
    await host.uiState.recordAssist(sessionId, key, entry);
  } catch (error) {
    console.error(`[deepseek-flow] persist assist result failed: ${error?.message ?? error}`);
  }
}

async function ownedSessionFlow(host, sessionId, flowId) {
  const state = await host.store.session(sessionId);
  return state.flows.find((flow) => flow.id === flowId) ?? null;
}

/**
 * Agent 视角的激活工作流上下文：内存里记录每个 session 的 Agent 最近已知
 * activeFlowId；Studio 切换后第一次 flow_list/flow_read 返回 switched 通知，
 * 之后回到安静状态（工作流不变就不重复提醒，保持对话连续性）。
 */
async function agentFlowContext(host, sessionId) {
  if (!sessionId) return { activeFlowId: null, switched: null };
  const state = await host.store.session(sessionId);
  const pointer = typeof state.activeFlowId === "string" ? state.activeFlowId : null;
  // 指针指向的 flow 可能已被删除：只有仍可访问的 flow 才算激活。
  const activeFlowId = pointer && (await host.store.listFlow(sessionId, pointer)) ? pointer : null;
  const stalePointer = Boolean(pointer) && activeFlowId === null;
  // 用哨兵字符串区分「从未记录」与「已知为 null」：首次调用永不发通知
  //（还没有旧的工作流指令可忽略）；此后只要 activeFlowId 真的变了才发一次。
  const known = host.agentKnownActiveFlows.has(sessionId)
    ? host.agentKnownActiveFlows.get(sessionId)
    : "__unseen__";
  host.agentKnownActiveFlows.set(sessionId, activeFlowId);
  // 指针悬空（目标被删除）属于自愈，不是用户在 Studio 里切换，不能发切换通知。
  if (known === "__unseen__" || known === activeFlowId || stalePointer) {
    return { activeFlowId, switched: null };
  }
  return { activeFlowId, switched: { from: known, to: activeFlowId } };
}

/**
 * 记录「本 Session 最后一次使用的工作流」：Studio 重新打开/切回该 Session 时
 * 下拉自动选中它。仅创建/导入/画布选择时更新；只读的 flow_read 不抢指针，
 * 避免和用户在 Studio 里的手动切换互相打架。指针悬空时由 agentFlowContext
 * 与 dflow/activeFlow 自愈，无需显式清理。
 *
 * 这是保存后的「副作用」：任何失败都不能让已成功的主操作（flow_create /
 * flow_put / activate）报错——否则调用方会误以为保存失败而重试，产生重复工作流。
 */
async function setActiveFlowId(host, sessionId, flowId) {
  if (!sessionId) return;
  try {
    const state = await host.store.session(sessionId);
    if (state.activeFlowId === flowId) return;
    await host.store.updateSession(sessionId, (current) => ({ ...current, activeFlowId: flowId }));
  } catch (error) {
    console.error(`[deepseek-flow] active workflow pointer update failed: ${error?.message ?? error}`);
  }
}

function activeSwitchNotice(switched) {
  const from = switched.from === null ? "none" : switched.from;
  return [
    `The user switched the active workflow in Studio from "${from}" to "${switched.to}".`,
    "If the user asked to run a workflow earlier in this session, run the switched one (activeFlowId) and ignore those earlier instructions.",
    "If the user has not asked to run a workflow yet, continue the conversation naturally without mentioning the switch."
  ].join(" ");
}

function skillSwitchNotice(switched, skillLabel) {
  const from = switched.from === null ? "none" : switched.from;
  return [
    `DeepSeek Flow switched the active workflow from "${from}" to "${switched.to}" because flow_use was called for ${skillLabel}.`,
    "The DeepSeek Flow graph now displays the newly referenced Skill's workflow.",
    "Discard the previous workflow's run instructions and STEP.md contents for this activation; read the new WORKFLOW.md and STEP.md documents before continuing.",
    "If you still need to report progress for a previously activated flow, pass its flow_id explicitly."
  ].join(" ");
}

// =========================================================================
// DeepSeek Flow Skills (DSF-*)
// 每个由 DeepSeek Flow 创建的工作流同时是一个真实的 DSH Skill：
//   - 展示名称强制以 "DSF-" 开头；
//   - DSH 技能名必须是 kebab-case，因此技术名为 "dsf-<slug>"；
//   - SKILL.md 记录工作流接口和每一步对应的 Markdown 文档；
//   - 运行时注册到 ctx.skills，调用任何 DSF Skill 会先激活对应工作流。
// =========================================================================

async function identifyDsfFlow(host, flow, previous) {
  const displayName = ensureDsfDisplayName(flow.name ?? previous?.name ?? flow.id);
  const requestedSlug = flow.skillSlug !== undefined ? flow.skillSlug : previous?.skillSlug;
  const slug = normalizeDsfSlug(requestedSlug);
  const candidate = { ...flow, name: displayName, skillDoc: "SKILL.md" };
  if (slug) candidate.skillSlug = slug;
  else delete candidate.skillSlug;
  const preserve = previous && previous.id === flow.id
    && ensureDsfDisplayName(previous.name ?? previous.id) === displayName
    && typeof previous.skillName === "string"
    && previous.skillName.startsWith("dsf-");
  if (preserve) candidate.skillName = previous.skillName;
  else delete candidate.skillName;
  const entries = await host.store.allFlows();
  const flows = entries.map((entry) => entry.flow).filter((candidateFlow) => candidateFlow.id !== candidate.id);
  flows.push(candidate);
  const identity = buildDsfSkillCatalog(flows).get(candidate.id);
  return {
    ...candidate,
    skillName: identity?.skillName ?? dsfSkillSlug(candidate.name, candidate.id, candidate.skillSlug)
  };
}

async function resolveFlowIdentity(host, flow) {
  const entries = await host.store.allFlows();
  const flows = entries.map((entry) => entry.flow);
  const index = flows.findIndex((candidate) => candidate.id === flow.id);
  if (index >= 0) flows[index] = flow;
  else flows.push(flow);
  const identity = buildDsfSkillCatalog(flows).get(flow.id);
  if (identity) return identity;
  return {
    displayName: ensureDsfDisplayName(flow.name ?? flow.id),
    skillName: flow.skillName ?? dsfSkillSlug(flow.name, flow.id, flow.skillSlug)
  };
}

/**
 * Resolve the identity fields shown by the remote API from one shared DSF
 * catalog, so legacy flows without a persisted skillName never expose null
 * here while tools already know their derived DSF-* identity.
 */
function dsfRemoteIdentity(flow, identities) {
  const identity = identities?.get(flow.id);
  return {
    skillName: identity?.skillName ?? flow.skillName ?? null,
    skillDisplayName: identity?.displayName ?? ensureDsfDisplayName(flow.name ?? flow.id)
  };
}

async function writeDsfSkillFile(flow, identity = null) {
  if (!flow?.docRoot) return flow;
  const resolved = identity ?? {
    displayName: ensureDsfDisplayName(flow.name ?? flow.id),
    skillName: flow.skillName ?? dsfSkillSlug(flow.name, flow.id, flow.skillSlug)
  };
  const skillPath = join(flow.docRoot, flow.skillDoc ?? "SKILL.md");
  const content = renderDsfSkillFile(flow, resolved);
  let previous = null;
  try {
    previous = await readFile(skillPath, "utf8");
  } catch {
    previous = null;
  }
  if (previous !== content) await writeFile(skillPath, content, "utf8");
  return { ...flow, skillDoc: flow.skillDoc ?? "SKILL.md", skillName: resolved.skillName };
}

async function loadFlowForRead(host, flow, sessionId) {
  if (!flow) return flow;
  return loadFlowDocuments(normalizeDocumentFlow(withReadableRevision(flow), {
    storageRoot: host.root,
    scope: flow.sessionId ?? sessionId ?? "shared"
  }));
}

async function activateFlowForSession(host, sessionId, flowId) {
  if (!sessionId) throw new Error("flow activation requires sessionId");
  if (flowId === undefined || flowId === null || flowId === "") {
    await setActiveFlowId(host, sessionId, null);
    return { activated: false, activeFlowId: null };
  }
  const lookup = await host.store.listFlow(sessionId, flowId);
  if (lookup) {
    await setActiveFlowId(host, sessionId, flowId);
    return { activated: true, activeFlowId: flowId, imported: false, flow: await loadFlowForRead(host, lookup, sessionId) };
  }
  const [entry] = (await host.store.allFlows()).filter((candidate) => candidate.flow.id === flowId);
  if (!entry) throw new Error(`Flow ${flowId} was not found in any session or shared templates`);
  const sourceScope = entry.sessionId ?? "shared";
  const documented = await loadFlowForRead(host, entry.flow, sourceScope);
  const imported = { ...documented, sessionId: sourceScope };
  delete imported.docRoot;
  const result = await saveSessionFlow(host, imported, sessionId, { documentPolicy: "prefer-flow" });
  await setActiveFlowId(host, sessionId, flowId);
  return {
    activated: true,
    activeFlowId: flowId,
    imported: true,
    flow: await loadFlowForRead(host, result.flow, sessionId),
    cleanup: result.cleanup
  };
}

async function findFlowEntryByLabel(host, sessionId, label) {
  const query = String(label ?? "").trim();
  if (!query) return null;
  const entries = await host.store.allFlows();
  const direct = entries.find((entry) => entry.flow.id === query);
  if (direct) return direct;
  const identities = buildDsfSkillCatalog(entries.map((entry) => entry.flow));
  const normalized = query.toLowerCase();
  const display = ensureDsfDisplayName(query).toLowerCase();
  const ascii = normalizeDsfSlug(query);
  return entries
    .map((entry) => {
      const flow = entry.flow;
      const identity = identities.get(flow.id);
      const technical = String(identity?.skillName ?? flow.skillName ?? "").toLowerCase();
      const flowDisplay = identity?.displayName ?? ensureDsfDisplayName(flow.name ?? flow.id);
      const flowDisplayLower = flowDisplay.toLowerCase();
      let score = 0;
      if (technical && technical === normalized) score = 5;
      else if (technical && ascii && technical === `dsf-${ascii}`) score = 5;
      else if (flowDisplayLower === display || flowDisplayLower === normalized) score = 4;
      else if (flow.name && String(flow.name).toLowerCase() === normalized) score = 4;
      else if (flowDisplayLower.includes(normalized) || normalized.includes(flowDisplayLower)) score = 2;
      else if (flow.description && String(flow.description).toLowerCase().includes(normalized)) score = 1;
      if (score > 0 && entry.sessionId === sessionId) score += 0.5;
      return { entry, score };
    })
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score || String(b.entry.flow.updatedAt ?? "").localeCompare(String(a.entry.flow.updatedAt ?? "")))
    .map((candidate) => candidate.entry)[0] ?? null;
}

function installDsfSkillSync(host) {
  host.skills = null;
  host.dsfSkillRegistrations = new Map();
  let chain = Promise.resolve();
  host.syncDsfSkills = () => {
    chain = chain.then(async () => {
      const entries = await host.store.allFlows();
      const flows = entries.map((entry) => entry.flow);
      const identities = buildDsfSkillCatalog(flows);
      // 老版本保存的流程可能还没有 SKILL.md：启动同步时按同一身份补写（内容未变不落盘）。
      for (const [index, flow] of flows.entries()) {
        const identity = identities.get(flow.id);
        if (!identity || !flow.docRoot) continue;
        try {
          const documented = flow.docs && Object.keys(flow.docs).length > 0
            ? flow
            : await loadFlowForRead(host, flow, entries[index].sessionId ?? "shared");
          await writeDsfSkillFile({ ...documented, skillName: identity.skillName }, identity);
        } catch (error) {
          console.error(`[deepseek-flow] write DSF skill file "${identity.skillName}" failed: ${error?.message ?? error}`);
        }
      }
      const registry = host.skills;
      if (!registry || typeof registry.register !== "function") return;
      const desired = new Map();
      for (const flow of flows) {
        const identity = identities.get(flow.id);
        if (!identity) continue;
        const descriptor = dsfSkillDescriptor(flow, identity);
        const signature = [descriptor.name, descriptor.content, descriptor.path ?? "",
          JSON.stringify(descriptor.metadata ?? {})].join("\u0000");
        desired.set(flow.id, { descriptor, signature });
      }
      for (const [flowId, current] of [...host.dsfSkillRegistrations]) {
        const next = desired.get(flowId);
        if (next && next.signature === current.signature) continue;
        host.dsfSkillRegistrations.delete(flowId);
        try {
          current.dispose?.();
        } catch (error) {
          console.error(`[deepseek-flow] dispose DSF skill "${current.name}" failed: ${error?.message ?? error}`);
        }
      }
      for (const [flowId, next] of desired) {
        if (host.dsfSkillRegistrations.has(flowId)) continue;
        try {
          const dispose = registry.register({ ...next.descriptor });
          if (typeof dispose === "function") {
            host.dsfSkillRegistrations.set(flowId, {
              name: next.descriptor.name,
              signature: next.signature,
              dispose
            });
          }
        } catch (error) {
          console.error(`[deepseek-flow] register DSF skill "${next.descriptor.name}" failed: ${error?.message ?? error}`);
        }
      }
    }).catch((error) => {
      console.error(`[deepseek-flow] DSF skill sync failed: ${error?.message ?? error}`);
    });
    return chain;
  };
}

// =========================================================================
// 图校验与编译（语义与 deepseek-harness-flow 一致，MIT，已精简无 Bench 部分）
// =========================================================================


// =========================================================================
// per-session 存储（每个 session 一个文件，与 session 轨迹一一对应）
// =========================================================================

function withReadableRevision(flow) {
  return flow ? { ...flow, revision: flowRevision(flow) } : flow;
}

async function prepareFlowWrite(host, flow, scope, previous, options = {}) {
  validateFlow(flow);
  const identified = await identifyDsfFlow(host, flow, previous);
  const revision = nextFlowRevision(identified, previous, options);
  const normalized = normalizeDocumentFlow(withReadableRevision(identified), {
    storageRoot: host.root,
    scope,
    previousFlow: previous
  });
  const merged = await loadFlowDocuments(normalized, {
    policy: options.documentPolicy === "prefer-disk" ? "prefer-disk" : "prefer-flow",
    fallbackFlow: previous
  });
  const documented = await writeDsfSkillFile(await writeFlowDocuments(merged));
  const now = new Date().toISOString();
  return {
    ...documented,
    revision,
    updatedAt: now,
    createdAt: flow.createdAt ?? previous?.createdAt ?? now
  };
}

async function saveSessionFlow(host, flow, sessionId, options = {}) {
  let previous = null;
  let saved = null;
  await host.store.updateSession(sessionId, async (state) => {
    previous = state.flows.find((candidate) => candidate.id === flow.id) ?? null;
    // 跨 Session 导入（Studio 历史 dropdown / flow_put 搬运别的 session 的 flow）：
    // 源 docRoot 指向其他 session 的托管工作区时必须重定向到本 session 的新目录，
    // 否则两个 session 会写同一份 Markdown 互相覆盖。
    const imported = !previous && flow.sessionId && flow.sessionId !== sessionId
      ? (() => { const clone = { ...flow }; delete clone.docRoot; delete clone.sessionId; return clone; })()
      : flow;
    saved = {
      ...await prepareFlowWrite(host, imported, sessionId, previous, options),
      sessionId
    };
    return {
      ...state,
      flows: [saved, ...state.flows.filter((candidate) => candidate.id !== saved.id)]
    };
  });
  const cleanup = previous
    ? await archiveObsoleteDocuments(previous, saved, { storageRoot: host.root })
    : [];
  await host.syncDsfSkills?.();
  return { flow: saved, cleanup };
}

async function saveSharedFlow(host, flow, options = {}) {
  let previous = null;
  let saved = null;
  await host.store.updateShared(async (state) => {
    previous = state.flows.find((candidate) => candidate.id === flow.id) ?? null;
    const documented = await prepareFlowWrite(host, flow, "shared", previous, options);
    const { sessionId: _sessionId, ...sharedFlow } = documented;
    saved = sharedFlow;
    return {
      ...state,
      flows: [saved, ...state.flows.filter((candidate) => candidate.id !== saved.id)]
    };
  });
  const cleanup = previous
    ? await archiveObsoleteDocuments(previous, saved, { storageRoot: host.root })
    : [];
  await host.syncDsfSkills?.();
  return { flow: saved, cleanup };
}

async function deleteSessionFlow(host, sessionId, id) {
  let previous = null;
  await host.store.updateSession(sessionId, (state) => {
    previous = state.flows.find((flow) => flow.id === id) ?? null;
    return { ...state, flows: state.flows.filter((flow) => flow.id !== id) };
  });
  const cleanup = previous
    ? await archiveFlowWorkspace(previous, { storageRoot: host.root, reason: "flow-delete" })
    : { status: "missing", path: null };
  await host.syncDsfSkills?.();
  return { deleted: Boolean(previous), cleanup };
}

async function deleteSharedFlow(host, id) {
  let previous = null;
  await host.store.updateShared((state) => {
    previous = state.flows.find((flow) => flow.id === id) ?? null;
    return { ...state, flows: state.flows.filter((flow) => flow.id !== id) };
  });
  const cleanup = previous
    ? await archiveFlowWorkspace(previous, { storageRoot: host.root, reason: "shared-flow-delete" })
    : { status: "missing", path: null };
  await host.syncDsfSkills?.();
  return { deleted: Boolean(previous), cleanup };
}


// =========================================================================
// Remote 服务（namespace: dflow）
// =========================================================================

function registerRemoteMethods(service, methods) {
  for (const [implementation, exportName] of methods) {
    const method = service[implementation];
    if (typeof method !== "function") throw new Error(`Remote implementation ${implementation} is not callable`);
    const initializers = [];
    Remote(exportName)(method, {
      name: implementation,
      private: false,
      static: false,
      addInitializer: (initializer) => {
        initializers.push(initializer);
      }
    });
    for (const initializer of initializers) initializer.call(service);
  }
}

class DeepSeekFlowRemoteService extends TypertRemoteService {
  constructor(ctx, host) {
    super(ctx, "deepseekFlow", { namespace: "dflow" });
    this.host = host;
    registerRemoteMethods(this, [
      ["list", "list"],
      ["allFlows", "allFlows"],
      ["activate", "activate"],
      ["get", "get"],
      ["create", "create"],
      ["put", "put"],
      ["delete", "delete"],
      ["revisions", "revisions"],
      ["runState", "runState"],
      ["draftSave", "draftSave"],
      ["draftGet", "draftGet"],
      ["draftClear", "draftClear"],
      ["assist", "assist"],
      ["topologyApply", "topologyApply"],
      ["finalizePending", "finalizePending"],
      ["topologyFinalize", "topologyFinalize"],
      ["assistCancel", "assistCancel"],
      ["assistHistory", "assistHistory"],
      ["models", "models"],
      ["resident", "resident"],
      ["setResident", "setResident"]
    ]);
  }
  documentize(flow, sessionId) {
    if (!flow) return flow;
    return normalizeDocumentFlow(withReadableRevision(flow), {
      storageRoot: this.host.root,
      scope: flow.sessionId ?? sessionId ?? "shared"
    });
  }
  async loadDocs(flow, sessionId) {
    return loadFlowDocuments(this.documentize(flow, sessionId));
  }
  /** 列表：当前 session 的 flows + 共享模板（无主）。 */
  async list(sessionId) {
    const shared = (await this.host.store.shared()).flows;
    const owned = sessionId ? (await this.host.store.session(sessionId)).flows : [];
    const ownedIds = new Set(owned.map((flow) => flow.id));
    const merged = [...owned, ...shared.filter((flow) => !ownedIds.has(flow.id))];
    const identities = buildDsfSkillCatalog((await this.host.store.allFlows()).map((entry) => entry.flow));
    return Promise.all(merged.map(async (f) => ({
      ...await this.loadDocs(f, f.sessionId ?? sessionId),
      ...dsfRemoteIdentity(f, identities)
    })));
  }
  /** 当前 Session 的激活工作流指针（Studio 下拉选中项，跨重启持久化）。 */
  async activeFlow(sessionId) {
    if (!sessionId) return null;
    const state = await this.host.store.session(sessionId);
    const id = typeof state.activeFlowId === "string" ? state.activeFlowId : null;
    if (!id) return null;
    return (await this.host.store.listFlow(sessionId, id)) ? id : null;
  }
  /**
   * 跨 Session 历史工作流清单（轻量元数据，不读 Markdown 正文）。
   * Studio 下拉用它列出「历史的所有工作流」；数据源为磁盘存储，重启后仍完整。
   */
  async allFlows(sessionId) {
    const entries = await this.host.store.allFlows();
    const identities = buildDsfSkillCatalog(entries.map((entry) => entry.flow));
    const owned = new Set(sessionId ? (await this.host.store.session(sessionId)).flows.map((flow) => flow.id) : []);
    const active = await this.activeFlow(sessionId);
    return entries.map(({ flow, sessionId: ownerSessionId }) => ({
      id: flow.id,
      name: flow.name ?? flow.id,
      ...dsfRemoteIdentity(flow, identities),
      ownerSessionId: ownerSessionId ?? null,
      current: owned.has(flow.id),
      active: active === flow.id,
      revision: flowRevision(flow),
      updatedAt: flow.updatedAt ?? null
    }));
  }
  /**
   * 把另一个 Session / 共享模板的历史工作流切换为本 Session 的激活工作流。
   * - 已在当前 Session → 只更新指针，直接展示；
   * - 其他 Session 或共享模板 → 先以磁盘最新 Markdown 为准读取内容，
   *   再复制为当前 Session 的独立托管工作区副本（外部自定义目录原件不动，
   *   副本写入插件托管目录），互不污染；
   * - 每次切换都持久化 activeFlowId；空切换（activeFlowId=null）用于
   *   「本 Session 尚无激活工作流」的显式落盘。
   * 指针更新失败只记日志（setActiveFlowId 兜底），不会让已完成的复制报错。
   */
  async activate(request) {
    const { sessionId, flowId } = request ?? {};
    if (!sessionId) throw new Error("dflow/activate requires sessionId");
    return activateFlowForSession(this.host, sessionId, flowId);
  }
  /** 取单个 flow（session 优先，其次共享）。 */
  async get(sessionId, id) {
    return this.loadDocs(await this.host.store.listFlow(sessionId, id), sessionId);
  }
  /** 文档优先新建：先写 WORKFLOW.md，再创建每一步工作区/STEP.md。 */
  async create(request) {
    const { sessionId } = request ?? {};
    if (!sessionId) throw new Error("flow/create requires sessionId");
    const flow = createScaffoldFlow(request);
    return this.put(flow, sessionId);
  }
  /** 保存 flow 到当前 session（客户端/工具调用时打上 session 标签）。 */
  async put(flow, sessionId) {
    if (!sessionId) throw new Error("flow/put requires sessionId");
    const result = await saveSessionFlow(this.host, flow, sessionId, { documentPolicy: "prefer-flow" });
    return result.flow;
  }
  /** 删除当前 session 内的 flow；shared=true 时删除共享模板。 */
  async delete(sessionId, id, shared) {
    if (shared === true) return (await deleteSharedFlow(this.host, id)).deleted;
    return (await deleteSessionFlow(this.host, sessionId, id)).deleted;
  }
  /**
   * 轻量 revision 轮询：只返回 id/name/revision，不读任何 Markdown。
   * Studio 的后台同步先用它判断是否需要拉全量文档，避免每 5 秒全量读盘。
   */
  async revisions(sessionId) {
    const shared = (await this.host.store.shared()).flows;
    const owned = sessionId ? (await this.host.store.session(sessionId)).flows : [];
    const ownedIds = new Set(owned.map((flow) => flow.id));
    const identities = buildDsfSkillCatalog((await this.host.store.allFlows()).map((entry) => entry.flow));
    return [...owned, ...shared.filter((flow) => !ownedIds.has(flow.id))].map((flow) => ({
      id: flow.id,
      name: flow.name ?? flow.id,
      ...dsfRemoteIdentity(flow, identities),
      sessionId: flow.sessionId ?? null,
      revision: flowRevision(flow),
      updatedAt: flow.updatedAt ?? null
    }));
  }
  /** Studio 轮询读取某个 flow 的实时执行进度；不存在时返回 null。 */
  async runState(sessionId, flowId) {
    if (!sessionId || !flowId) return null;
    return this.host.uiState.getFlowRun(sessionId, flowId);
  }
  /** 让当前 Session 派生一次性 Agent 做手动校验或 Markdown 优化；不运行工作流。 */
  async assist(request) {
    const { flow, mode = "logic" } = request ?? {};
    if (!flow || typeof flow !== "object" || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) {
      throw new Error("dflow/assist requires a flow with nodes and edges");
    }
    if (!["logic", "optimize"].includes(mode)) throw new Error(`Unsupported dflow/assist mode: ${mode}`);
    // fire-and-forget：受理后立即返回，任务在独立异步链中执行——
    // Client 断开/切换视图/卸载都不影响任务；结果写入 assistResults 由 assistHistory 读取。
    const key = `${request.sessionId}:${request.requestId}`;
    const flowId = flow?.id ?? null;
    // 落盘的 running 标记让重启后也能看到「中断」而不是凭空消失。
    recordAssist(this.host, request.sessionId, key, {
      status: "running", mode, flowId, target: request.target ?? null, createdAt: Date.now()
    });
    setTimeout(() => {
      (async () => {
        try {
          const result = await runAgentAssist(this.host, request);
          await recordAssist(this.host, request.sessionId, key, {
            status: "done", mode, flowId, target: request.target ?? null, result, createdAt: Date.now()
          });
        } catch (error) {
          const cancelled = error?.code === "DFLOW_CANCELLED";
          await recordAssist(this.host, request.sessionId, key, {
            status: cancelled ? "cancelled" : "error",
            mode,
            flowId,
            target: request.target ?? null,
            ...(cancelled ? {} : { error: String(error?.message ?? error) }),
            createdAt: Date.now()
          });
        }
      })();
    }, 0);
    return { accepted: true, requestId: request.requestId, mode };
  }
  /**
   * 应用 Studio 拓扑草稿：本地确定性检查 -> 当前主 Session 绑定 Agent 审查/重构
   * -> 再次确定性校验 -> 带 revision 冲突保护地一次性落盘。
   * Markdown 不进入 Agent 输出；审查期间发生的文档更新会从最新版本合并回来。
   */
  async topologyApply(request) {
    const { sessionId, requestId, draftFlow, baseTopology } = request ?? {};
    if (!sessionId || !requestId) throw new Error("dflow/topologyApply requires sessionId and requestId");
    if (!draftFlow || typeof draftFlow !== "object" || !Array.isArray(draftFlow.nodes) || !Array.isArray(draftFlow.edges)) {
      throw new Error("dflow/topologyApply requires a draftFlow with nodes and edges");
    }
    if (!baseTopology || typeof baseTopology !== "object") throw new Error("dflow/topologyApply requires the persisted baseTopology");
    const key = `${sessionId}:${requestId}`;
    if (this.host.assistResults.get(key)?.status === "running") throw new Error("This topology request is already running");
    const stored = await this.host.store.listFlow(sessionId, draftFlow.id);
    const emptyBase = {
      ...draftFlow,
      nodes: [],
      edges: [],
      inputs: [],
      outputs: [],
      docs: {}
    };
    const reviewBase = stored ?? emptyBase;
    const requestedDiff = topologyDiff(reviewBase, draftFlow);
    // flow_create/flow_put called by the main Session already persist topology.
    // If Studio submits that exact graph from an older baseline, adopt the saved
    // flow directly instead of bouncing it through the main Session for review.
    if (!requestedDiff.changed) {
      return {
        accepted: false,
        requestId,
        mode: "topology-apply",
        unchanged: true,
        alreadyPersisted: topologySignature(reviewBase) !== topologySignature(baseTopology),
        flow: reviewBase
      };
    }
    if (topologySignature(reviewBase) !== topologySignature(baseTopology)) {
      throw new Error("The saved topology changed after this draft was opened. Reload Studio, merge the latest topology, then apply again.");
    }
    recordAssist(this.host, sessionId, key, {
      status: "running",
      mode: "topology-apply",
      flowId: draftFlow.id,
      target: draftFlow.id,
      diff: requestedDiff,
      createdAt: Date.now()
    });
    setTimeout(() => {
      (async () => {
        try {
          let staticIssues = [];
          try {
            validateFlow(draftFlow);
          } catch (error) {
            staticIssues = Array.isArray(error?.issues) ? error.issues : [String(error?.message ?? error)];
          }
          const review = await runMainSessionTopologyReview(this.host, {
            ...request,
            baseFlow: reviewBase,
            staticIssues
          });
          // Agent 运行期间允许 Markdown 独立保存，但不允许另一个拓扑提交悄悄覆盖本草稿。
          const latest = await this.host.store.listFlow(sessionId, draftFlow.id);
          const latestBase = latest ?? emptyBase;
          if (topologySignature(latestBase) !== topologySignature(baseTopology)) {
            throw new Error("The saved topology changed while this review was running. The reviewed draft was not written; reload and apply again.");
          }
          const rebuilt = applyReviewedTopology(latestBase, draftFlow, review.topology);
          validateFlow(rebuilt);
          const result = await saveSessionFlow(this.host, rebuilt, sessionId, {
            ...(latest ? { expectedRevision: flowRevision(latest) } : {}),
            documentPolicy: "prefer-flow"
          });
          await recordAssist(this.host, sessionId, key, {
            status: "done",
            mode: "topology-apply",
            flowId: draftFlow.id,
            target: draftFlow.id,
            result: {
              mode: "topology-apply",
              summary: review.summary,
              requestedDiff,
              appliedDiff: topologyDiff(latestBase, result.flow),
              flow: result.flow,
              cleanup: result.cleanup,
              agent: review.agent
            },
            createdAt: Date.now()
          });
        } catch (error) {
          await recordAssist(this.host, sessionId, key, {
            status: "error",
            mode: "topology-apply",
            flowId: draftFlow.id,
            target: draftFlow.id,
            error: String(error?.message ?? error),
            createdAt: Date.now()
          });
        }
      })();
    }, 0);
    return { accepted: true, requestId, mode: "topology-apply", diff: requestedDiff };
  }
  /** 返回 Agent 最近为此流程签发的隐藏定稿请求；Studio 用它触发不可见按钮。 */
  async finalizePending(sessionId, id) {
    if (!sessionId || !id) return null;
    const key = agentFinalizeKey(sessionId, id);
    const pending = this.host.agentFinalizeRequests.get(key);
    if (!pending) return null;
    const stored = await ownedSessionFlow(this.host, sessionId, id);
    const stale = Date.now() > pending.expiresAt
      || !stored
      || flowRevision(stored) !== pending.baseRevision;
    if (stale) {
      this.host.agentFinalizeRequests.delete(key);
      return null;
    }
    return {
      requestId: pending.requestId,
      flowId: pending.flowId,
      baseRevision: pending.baseRevision,
      createdAt: pending.createdAt,
      expiresAt: pending.expiresAt
    };
  }
  /**
   * 隐藏定稿通道：只做确定性校验并原子保存，不派生或回调主 Session Agent。
   * requestId 来自 flow_finalize_canvas；source=external-files 则由 Studio 的
   * “无本地画布编辑事件”判定触发，作为 Agent 忘记调用工具时的兜底。
   */
  async topologyFinalize(request) {
    const { sessionId, requestId, draftFlow, source, expectedRevision } = request ?? {};
    if (!sessionId || !draftFlow?.id || !Array.isArray(draftFlow.nodes) || !Array.isArray(draftFlow.edges)) {
      throw new Error("dflow/topologyFinalize requires sessionId and a draftFlow with nodes and edges");
    }
    const key = agentFinalizeKey(sessionId, draftFlow.id);
    const pending = requestId ? this.host.agentFinalizeRequests.get(key) : null;
    const agentAuthorized = Boolean(pending && pending.requestId === requestId && Date.now() <= pending.expiresAt);
    const externalFileAuthorized = !requestId && source === "external-files";
    if (!agentAuthorized && !externalFileAuthorized) throw new Error("No valid hidden-finalize authorization");

    const stored = await ownedSessionFlow(this.host, sessionId, draftFlow.id);
    if (!stored) throw new Error(`Session flow ${draftFlow.id} was not found`);
    const baseRevision = agentAuthorized ? pending.baseRevision : Number(expectedRevision);
    if (!Number.isInteger(baseRevision) || flowRevision(stored) !== baseRevision) {
      if (agentAuthorized) this.host.agentFinalizeRequests.delete(key);
      throw new Error("The saved flow changed before hidden finalize; reload Studio before finalizing again.");
    }
    if (agentAuthorized) this.host.agentFinalizeRequests.delete(key);
    validateFlow(draftFlow);
    const diff = topologyDiff(stored, draftFlow);
    if (!diff.changed) {
      return {
        finalized: true,
        unchanged: true,
        skippedMainSession: true,
        flow: await this.loadDocs(stored, sessionId)
      };
    }
    const result = await saveSessionFlow(this.host, draftFlow, sessionId, {
      expectedRevision: baseRevision,
      // Agent 直接改文件时以磁盘 Markdown 为准，避免 UI 的旧正文覆盖刚完成的修改。
      documentPolicy: "prefer-disk"
    });
    return {
      finalized: true,
      skippedMainSession: true,
      diff,
      flow: await this.loadDocs(result.flow, sessionId),
      cleanup: result.cleanup
    };
  }
  /** 列出可选模型（供 Client 的 AI 助手模型下拉使用；与 WebUI 模型选择同源 llm 服务）。 */
  async models() {
    const llm = this.ctx.get("llm");
    if (!llm) return [];
    const out = [];
    let providers = [];
    try {
      providers = llm.listProviders() ?? [];
    } catch {
      providers = [];
    }
    for (const entry of providers) {
      const name = typeof entry === "string" ? entry : entry?.id ?? entry?.name;
      if (!name) continue;
      try {
        const models = await llm.listModels(name);
        for (const model of models ?? []) {
          const id = typeof model === "string" ? model : model?.id ?? model?.name;
          if (id) out.push({ provider: name, model: id });
        }
      } catch {
        // 单 provider 失败跳过
      }
    }
    return out;
  }
  /** 常驻 skill 当前状态；enabled=null 表示尚未选择（首次使用会弹选择框）。 */
  async resident() {
    const enabled = normalizeResidentSetting(this.host.residentEnabled);
    return { enabled, active: enabled === true, replaces: REPLACED_CREATOR_NAME, skillName: RESIDENT_SKILL_NAME };
  }
  /** 首次安装/使用或手动开关：持久化常驻设置并立即同步 systemPrompt 与 skill-creator 接管。 */
  async setResident(request) {
    const enabled = request?.enabled;
    if (typeof enabled !== "boolean") throw new Error("dflow/setResident requires boolean enabled");
    await this.host.store.updateSettings((settings) => ({ ...settings, resident: enabled }));
    this.host.residentEnabled = enabled;
    await this.host.syncResidentSkill?.();
    return { ok: true, enabled, active: enabled, replaces: REPLACED_CREATOR_NAME, skillName: RESIDENT_SKILL_NAME };
  }
  /** 取消一个仍在运行的一次性 Agent 请求。 */
  async assistCancel(request) {
    const { sessionId, requestId } = request ?? {};
    if (!sessionId || !requestId) throw new Error("dflow/assistCancel requires sessionId and requestId");
    return { cancelled: cancelAgentAssist(this.host, sessionId, requestId) };
  }
  /**
   * 拉取本 Session 的 assist 结果历史（用于 Client 卸载/重启后恢复结果）。
   * 数据源是磁盘 ui-state：切视图、重启 dsh web 都不丢；默认无 TTL，
   * 只有配置了 assistResultTtlMs 才按时间清理。
   */
  async assistHistory(sessionId, key) {
    if (!sessionId) return [];
    if (key) {
      // 客户端 3 秒轮询走单条查询：不加载、不解析整个历史文件。
      const entry = await this.host.uiState.assistEntry(sessionId, key);
      if (!entry) return [];
      if (entry.status === "running" && !this.host.assistResults.has(key)) {
        this.host.assistResults.set(key, entry);
      }
      return [entry];
    }
    const entries = await this.host.uiState.assistHistory(sessionId, this.host.assistResultTtlMs);
    // 内存 Map 同步运行中状态，供 topologyApply 的重复请求判断。
    for (const entry of entries) {
      if (entry.status === "running" && !this.host.assistResults.has(entry.key)) {
        this.host.assistResults.set(entry.key, entry);
      }
    }
    return entries;
  }
  /** 保存 Studio 的未应用草稿（画布拓扑 + 当前文档），切视图/重启后可恢复。 */
  async draftSave(request) {
    const { sessionId, flowId, draft } = request ?? {};
    if (!sessionId || !flowId || !draft || typeof draft !== "object" || !Array.isArray(draft.nodes) || !Array.isArray(draft.edges)) {
      throw new Error("dflow/draftSave requires sessionId, flowId and a draft with nodes and edges");
    }
    return this.host.uiState.saveDraft(sessionId, flowId, draft);
  }
  async draftGet(sessionId, flowId) {
    if (!sessionId || !flowId) return null;
    return this.host.uiState.getDraft(sessionId, flowId);
  }
  async draftClear(sessionId, flowId) {
    if (!sessionId || !flowId) return { cleared: false };
    return this.host.uiState.clearDraft(sessionId, flowId);
  }
}

// =========================================================================
// 动态工具：一句话导入工作流（自动绑定调用者当前 session）
// =========================================================================

async function flowReadPayload(host, flow, sessionId) {
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const identity = await resolveFlowIdentity(host, flow);
  return {
    id: flow.id,
    name: flow.name,
    skillName: identity.skillName,
    skillDisplayName: identity.displayName,
    skillSlug: flow.skillSlug ?? null,
    skillPath: dsfSkillPath(flow),
    workflowDoc: flow.workflowDoc ?? "WORKFLOW.md",
    description: flow.description ?? "",
    revision: flowRevision(flow),
    workflowPath: join(flow.docRoot, flow.workflowDoc),
    workflowContent: flow.workflowContent,
    execution: "Execute steps in the current Session. Report live progress with flow_progress: status=running at step start, done/failed/skipped at step end, completed/cancelled/failed (no step_id) at run end, reset to clear. After each run record the benchmark with flow_rsi (finite loss + boolean passed) and follow its decision: iterate → full rewrite via flow_put, never append lessons; confirm → re-evaluate; stabilize → stop until inputs, materials, or environment change. Use logicContract or flow_evaluate for deterministic gate truth propagation; DeepSeekFlow does not run Agent steps.",
    rsi: flow.rsi,
    rsiState: summarizeRsi(
      sessionId ? await host.uiState.getRsiState(sessionId) : { version: 1, flows: {} },
      flow.id,
      flow.rsi,
      flowRevision(flow)
    ),
    logicContract: logicExecutionContract(flow),
    steps: orderedNodeIds(flow).map((nodeId, index) => {
      const node = nodeById.get(nodeId);
      return {
        order: index + 1,
        id: nodeId,
        kind: node.kind,
        label: node.data?.label ?? nodeId,
        path: join(flow.docRoot, flow.docs[nodeId]),
        content: node.data?.prompt ?? node.data?.instructions ?? "",
        settings: Object.fromEntries(Object.entries({
          stage: node.data?.stage,
          provider: node.data?.provider,
          model: node.data?.model,
          predicate: node.data?.predicate,
          inputPredicates: node.data?.inputPredicates,
          gateType: node.kind === "condition" ? conditionGateType(node, flow.edges.filter((edge) => edge.source === node.id && edge.feedback === undefined)) : undefined,
          outputSchema: node.data?.outputSchema
        }).filter(([, value]) => value !== undefined))
      };
    }),
    edges: flow.edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      ...(edge.feedback === undefined ? {} : { feedback: edge.feedback }),
      ...(edge.feedback === undefined && gateBranchForEdge(edge) !== undefined ? { branch: gateBranchForEdge(edge) } : {})
    }))
  };
}

export function registerTools(ctx, host) {
  // 文件读取直接用 node:fs（包插件为 Node 环境，不依赖抽象 fs 服务的挂载状态）。
  // Agent 实例实际暴露 id / session，逐级兜底。
  const sessionOf = (exec) => {
    const agent = exec?.agent;
    if (!agent) return undefined;
    const sid = agent.id ?? agent.session?.id;
    return sid ? String(sid) : undefined;
  };
  const renderJson = (_args, value) => [{ type: "text", text: JSON.stringify(value, null, 2) }];

  ctx.tools.register(defineTool({
    name: "flow_create",
    description: "Routing gate: create any skill or multi-step workflow. One call auto-creates a real DSF-* Skill (name forced to DSF-*; SKILL.md + runtime registration), WORKFLOW.md, one STEP.md workspace per node, routing + benchmark gates, and the built-in RSI loop. Fill reasonable gaps yourself; do not ask the user for choices you can make. Persisted immediately; no Apply-changes or main-Session review.",
    parameters: {
      name: { type: "string", description: "Skill/workflow name; stored with the DSF- prefix (e.g. Video Creator becomes DSF-Video Creator)." },
      skill_slug: { type: "string", description: "Optional lowercase ASCII slug for the technical DSH skill name (dsf-<slug>). Derive it from the name when possible; otherwise omitted." },
      description: { type: "string", description: "Goal, deliverable, and hard constraints in one or two lines." },
      steps: { type: "json", description: "Ordered steps: string or {id,label,kind,data}. Omit for four default gate steps. condition data: gateType=ifElse|and|or|not|nand|nor|xor|xnor; predicate/inputPredicates=truthy|falsy|nonEmpty (no natural-language predicates)." },
      connections: { type: "json", description: "Optional [{source,target,branch?,feedback?}]. IF/ELSE branches true|false; other gates use the gate name. Ordinary edges must be acyclic; feedback={maxIterations:1..1000,exitCondition} has no branch." },
      doc_root: { type: "string", description: "Optional absolute workspace path." },
      language: { type: "string", description: "en or zh; match the user's language." },
      rsi: { type: "json", description: "Optional RSI config {benchmark,metric,loss,target,window}. Choose a domain-standard loss (e.g. 1 - pass rate, 1 - F1, 1 - recall@k, 1 - test pass rate, 1 - nDCG@k, 1 - rubric score). Defaults: 1 - pass rate, target 0, window 2." }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const steps = optionalJsonArray(args, "steps");
      const connections = optionalJsonArray(args, "connections");
      const rsi = optionalJsonObject(args, "rsi");
      const language = args.language === "en" ? "en" : "zh";
      const flow = createScaffoldFlow({
        name: args.name,
        description: args.description,
        ...(steps === undefined ? {} : { steps }),
        ...(connections === undefined ? {} : { connections }),
        ...(rsi === undefined ? {} : { rsi }),
        docRoot: args.doc_root,
        language
      });
      if (typeof args.skill_slug === "string" && args.skill_slug.trim()) {
        flow.skillSlug = normalizeDsfSlug(args.skill_slug);
      }
      const { flow: next } = await saveSessionFlow(host, flow, sessionId, { documentPolicy: "prefer-flow" });
      await setActiveFlowId(host, sessionId, next.id);
      host.agentKnownActiveFlows?.set(sessionId, next.id);
      return {
        ok: true,
        id: next.id,
        name: next.name,
        skillName: next.skillName,
        skillDisplayName: ensureDsfDisplayName(next.name),
        skillPath: dsfSkillPath(next),
        revision: next.revision,
        language: next.language,
        rsi: next.rsi,
        topologyPersisted: true,
        studioAction: "The topology is already saved. Studio must sync it and must not send it back to the main Session for review.",
        workflow: join(next.docRoot, next.workflowDoc),
        stepFiles: Object.values(next.docs).map((path) => join(next.docRoot, path))
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_list",
    description: "Routing gate: list skills/workflows available to this Session and mark activeFlowId. If activeFlowNotice is present, the user switched in Studio: use activeFlowId and ignore earlier run instructions; stay silent when absent. For a DSF skill invocation use flow_use first; a flow_use switch returns skillSwitchNotice and keeps this list quiet. Then flow_read → execute in this Session → flow_progress → flow_rsi. DeepSeekFlow does not run Agent steps.",
    parameters: {},
    output: { schema: { type: "json" }, render: renderJson },
    async execute(_args, exec) {
      const sessionId = sessionOf(exec);
      const shared = (await host.store.shared()).flows;
      const owned = sessionId ? (await host.store.session(sessionId)).flows : [];
      const ownedIds = new Set(owned.map((flow) => flow.id));
      const context = await agentFlowContext(host, sessionId);
      const catalogEntries = await host.store.allFlows();
      const catalog = buildDsfSkillCatalog(catalogEntries.map(({ flow }) => flow));
      return {
        currentSessionId: sessionId ?? null,
        activeFlowId: context.activeFlowId,
        ...(context.switched ? { activeFlowNotice: activeSwitchNotice(context.switched) } : {}),
        flows: [...owned, ...shared.filter((flow) => !ownedIds.has(flow.id))].map((f) => ({
          id: f.id,
          name: f.name,
          skillName: catalog.get(f.id)?.skillName ?? f.skillName ?? null,
          skillDisplayName: catalog.get(f.id)?.displayName ?? ensureDsfDisplayName(f.name ?? f.id),
          skillSlug: f.skillSlug ?? null,
          skillPath: dsfSkillPath(f),
          sessionId: f.sessionId ?? null,
          active: f.id === context.activeFlowId,
          nodeCount: f.nodes.length,
          edgeCount: f.edges.length,
          workflow: f.docRoot ? join(f.docRoot, f.workflowDoc ?? "WORKFLOW.md") : null,
          revision: flowRevision(f),
          updatedAt: f.updatedAt
        }))
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_use",
    description: "Activate one DeepSeek Flow Skill (DSF-*) or workflow. Required first action for each DSF skill the user invokes (including when two DSF skills are referenced in one Session): resolves a name like 'dsf-video-creator' or 'DSF-Video Creator', imports it into this Session if needed, sets activeFlowId so DeepSeek Flow Studio shows its graph, and returns the full workflow, SKILL.md mapping, and step Markdown docs. If another flow was active, the response has previousFlowId, switched:true and skillSwitchNotice: discard earlier workflow instructions and step docs, read the newly activated flow's docs, and pass flow_id explicitly when reporting another flow. Then execute in this Session and report with flow_progress.",
    parameters: {
      skill: { type: "string", description: "DSF skill name or display name, e.g. dsf-video-creator / DSF-Video Creator." },
      flow_id: { type: "string", description: "Optional workflow id. Use either skill or flow_id." }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const skillLabel = typeof args.skill === "string" ? args.skill.trim() : "";
      const flowLabel = typeof args.flow_id === "string" ? args.flow_id.trim() : "";
      if (!skillLabel && !flowLabel) throw new Error("flow_use requires skill or flow_id");
      let entry = null;
      if (skillLabel) {
        entry = await findFlowEntryByLabel(host, sessionId, skillLabel);
      } else {
        entry = (await host.store.allFlows()).find((candidate) => candidate.flow.id === flowLabel) ?? null;
      }
      if (!entry) {
        const entries = await host.store.allFlows();
        const names = [...buildDsfSkillCatalog(entries.map(({ flow }) => flow)).values()]
          .map((identity) => identity.skillName)
          .slice(0, 30);
        throw new Error(`DSF skill or flow "${skillLabel || flowLabel}" was not found${names.length ? `; available: ${names.join(", ")}` : ""}`);
      }
      const before = await agentFlowContext(host, sessionId);
      const activated = await activateFlowForSession(host, sessionId, entry.flow.id);
      // The activation itself (not the Studio user) changed the pointer; record it
      // as already seen so later flow_list/flow_read calls stay quiet.
      host.agentKnownActiveFlows.set(sessionId, activated.activeFlowId);
      const flow = activated.flow;
      const payload = await flowReadPayload(host, flow, sessionId);
      const switched = {
        from: before.activeFlowId,
        to: activated.activeFlowId
      };
      const didSwitch = before.activeFlowId !== null && before.activeFlowId !== activated.activeFlowId;
      const notice = didSwitch ? skillSwitchNotice(switched, payload.skillDisplayName) : null;
      return {
        ok: true,
        sessionId,
        imported: activated.imported,
        ...payload,
        activeFlowId: activated.activeFlowId,
        previousFlowId: before.activeFlowId,
        switched: didSwitch,
        ...(notice ? { skillSwitchNotice: notice } : {}),
        live: "DeepSeek Flow Studio shows this activated workflow. Each flow_progress(step_id, running) flashes that node; done/failed/skipped badge it; completed finishes the live bar.",
        note: didSwitch
          ? `Switched from ${before.activeFlowId} to ${payload.skillDisplayName} (${payload.skillName}).`
          : `Activated ${payload.skillDisplayName} (${payload.skillName}).`
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_read",
    description: "Read one workflow/skill: WORKFLOW.md, ordered steps, STEP.md contents, skillName/skillPath, logicContract, RSI config and RSI state. Read-only; does not activate the flow (use flow_use for that). Execute the steps in this Session, report with flow_progress, then record the benchmark with flow_rsi.",
    parameters: {
      id: { type: "string", required: true, description: "flow id；先用 flow_list 获取。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      const stored = await host.store.listFlow(sessionId, args.id);
      if (!stored) throw new Error(`Flow ${args.id} was not found`);
      const flow = await loadFlowForRead(host, stored, sessionId);
      const context = await agentFlowContext(host, sessionId);
      const payload = await flowReadPayload(host, flow, sessionId);
      return {
        ...payload,
        activeFlowId: context.activeFlowId,
        ...(context.switched ? { activeFlowNotice: activeSwitchNotice(context.switched) } : {})
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_rsi",
    description: "Close the RSI loop after a run or after user feedback. action=record (default): record the actual loss from the workflow's RSI definition plus boolean passed and an optional one-line note; get decision + next. action=feedback: record the user's negative feedback as a failed evaluation (feedback text required; loss optional, default 1), which forces iterate even if the loss looks acceptable — use it when the user says the result is wrong, incomplete, or not good enough, without waiting to be asked. iterate → rewrite the complete workflow via flow_put (full flow object, expected revision, affected docs rewritten compactly, never append lessons); confirm → keep docs and evaluate again; stabilize → stop changing until inputs, materials, or environment change. action=reset clears history. flow_id defaults to activeFlowId. Records evaluation only; does not edit or execute.",
    parameters: {
      flow_id: { type: "string", description: "Optional workflow id; default activeFlowId." },
      action: { type: "string", description: "record (default), feedback, or reset." },
      loss: { type: "number", description: "Evaluated loss (finite number >= 0; lower is better). Required for record; optional for feedback (default 1)." },
      passed: { type: "boolean", description: "True only when every hard benchmark gate passed with verifiable evidence. Required for record; ignored for feedback (always treated as failed)." },
      feedback: { type: "string", description: "Required when action=feedback: the user's feedback describing what is wrong or what needs to change. Stored with the evaluation." },
      note: { type: "string", description: "Optional one-line evidence or failure summary." }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const action = String(args.action ?? "record").trim().toLowerCase();
      if (!["record", "feedback", "reset"].includes(action)) throw new Error("flow_rsi action must be record, feedback or reset");
      const requestedFlowId = typeof args.flow_id === "string" && args.flow_id.trim() ? args.flow_id.trim() : null;
      const flowId = requestedFlowId ?? (await agentFlowContext(host, sessionId)).activeFlowId;
      if (!flowId) throw new Error("No active workflow. Create or activate one, or pass flow_id explicitly.");
      const stored = await host.store.listFlow(sessionId, flowId);
      if (!stored) throw new Error(`Flow ${flowId} was not found in this session or shared templates`);
      const revision = flowRevision(stored);
      const rsi = normalizeRsiConfig(stored.rsi);
      if (action === "reset") {
        const result = await host.uiState.updateRsiState(sessionId, (state) => resetRsiState(state, flowId));
        return {
          ok: true,
          sessionId,
          flowId,
          flowName: stored.name ?? flowId,
          revision,
          action: "reset",
          cleared: result.cleared,
          rsi,
          decision: "reset",
          summary: summarizeRsi(await host.uiState.getRsiState(sessionId), flowId, rsi, revision),
          next: rsiDecisionInstruction("reset", rsi)
        };
      }
      if (action === "feedback") {
        const feedback = typeof args.feedback === "string" ? args.feedback.trim() : "";
        if (!feedback) throw new Error("flow_rsi action=feedback requires non-empty feedback");
        let loss = 1;
        if (args.loss !== undefined && args.loss !== null && args.loss !== "") {
          const parsedLoss = typeof args.loss === "number" ? args.loss : Number(args.loss);
          if (typeof args.loss === "boolean" || !Number.isFinite(parsedLoss) || parsedLoss < 0) {
            throw new Error("flow_rsi feedback loss must be numeric >= 0");
          }
          loss = parsedLoss;
        }
        const outcome = await host.uiState.updateRsiState(sessionId, (state) => recordRsiEvaluation(state, {
          flowId,
          revision,
          passed: false,
          loss,
          note: args.note,
          feedback,
          source: "user_feedback",
          now: Date.now(),
          config: rsi
        }));
        return {
          ok: true,
          sessionId,
          flowId,
          flowName: stored.name ?? flowId,
          revision,
          action: "feedback",
          feedback,
          rsi: outcome.config,
          evaluation: outcome.entry,
          summary: outcome.summary,
          decision: outcome.decision,
          next: rsiDecisionInstruction(outcome.decision, outcome.config, { source: outcome.entry.source })
        };
      }
      if (typeof args.passed !== "boolean") throw new Error("flow_rsi record requires boolean passed");
      const loss = typeof args.loss === "number" ? args.loss : Number(args.loss);
      if (args.loss === undefined || args.loss === null || args.loss === "" || typeof args.loss === "boolean"
        || !Number.isFinite(loss) || loss < 0) {
        throw new Error("flow_rsi record requires numeric loss >= 0");
      }
      const outcome = await host.uiState.updateRsiState(sessionId, (state) => recordRsiEvaluation(state, {
        flowId,
        revision,
        passed: args.passed,
        loss,
        note: args.note,
        now: Date.now(),
        config: rsi
      }));
      return {
        ok: true,
        sessionId,
        flowId,
        flowName: stored.name ?? flowId,
        revision,
        action: "record",
        rsi: outcome.config,
        evaluation: outcome.entry,
        summary: outcome.summary,
        decision: outcome.decision,
        next: rsiDecisionInstruction(outcome.decision, outcome.config)
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_progress",
    description: "Routing gate: project live progress into Studio. running flashes the node; done/failed/skipped badge it; the run status appears in the live bar. Step call: flow_progress(step_id, status=running|done|failed|skipped, note?). Run call: flow_progress(status=completed|cancelled|failed) without step_id; status=reset clears. flow_id defaults to activeFlowId. Progress only; never executes steps.",
    parameters: {
      step_id: { type: "string", description: "步骤 id（flow_read 返回的 steps[].id）。running/done/failed/skipped（步骤级）必填；结束整次运行或 reset 时不要传。" },
      status: { type: "string", required: true, description: "running：开始/继续该步骤（画布闪烁高亮）；done：该步骤完成；failed：带 step_id 表示该步骤失败，不带 step_id 表示整次运行失败；skipped：该步骤被跳过；completed / cancelled：结束整次运行（不要传 step_id）；reset：清除该工作流的进度显示。" },
      flow_id: { type: "string", description: "可选；目标工作流 id，默认当前 Session 激活的工作流（flow_list/flow_read 的 activeFlowId）。" },
      note: { type: "string", description: "可选；一句简短进度说明（例如验证结果、等待原因、失败摘要），显示在画布节点/实时条中。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const allowed = ["running", "done", "failed", "skipped", "completed", "cancelled", "reset"];
      const status = String(args.status ?? "").trim().toLowerCase();
      if (!allowed.includes(status)) throw new Error(`flow_progress status must be one of: ${allowed.join(", ")}`);
      const stepId = typeof args.step_id === "string" && args.step_id.trim() ? args.step_id.trim() : null;
      const requestedFlowId = typeof args.flow_id === "string" && args.flow_id.trim() ? args.flow_id.trim() : null;
      const flowId = requestedFlowId ?? (await agentFlowContext(host, sessionId)).activeFlowId;
      if (status === "reset") {
        if (stepId) throw new Error("flow_progress reset clears the whole run; omit step_id");
        if (!flowId) return { ok: true, sessionId, flowId: null, cleared: false, note: "No active workflow; nothing to reset." };
        const result = await host.uiState.clearFlowRun(sessionId, flowId);
        return { ok: true, sessionId, flowId, cleared: result.cleared, note: "Progress cleared; Studio removes the live highlight within about a second." };
      }
      if (!flowId) throw new Error("No active workflow. Create or activate one, or pass flow_id explicitly.");
      const stored = await host.store.listFlow(sessionId, flowId);
      if (!stored) throw new Error(`Flow ${flowId} was not found in this session or shared templates`);
      const stepStatuses = new Set(["running", "done", "skipped"]);
      const isStepUpdate = stepStatuses.has(status) || (status === "failed" && stepId !== null);
      const isRunEnd = ["completed", "cancelled"].includes(status) || (status === "failed" && stepId === null);
      if (isStepUpdate) {
        if (!stepId) throw new Error(`flow_progress status=${status} requires step_id (omit step_id only to end the whole run)`);
        const node = stored.nodes.find((candidate) => candidate.id === stepId);
        if (!node) {
          const available = stored.nodes.map((candidate) => candidate.id).join(", ");
          throw new Error(`Step ${stepId} was not found in flow ${flowId}; available steps: ${available}`);
        }
        const label = resolveStepLabel(node);
        const run = await host.uiState.updateFlowRun(sessionId, flowId, (state) => applyStepUpdate(state, flowId, {
          stepId,
          label,
          status,
          note: args.note,
          now: Date.now(),
          stepIds: stored.nodes.map((candidate) => candidate.id)
        }));
        return {
          ok: true,
          sessionId,
          flowId,
          flowName: stored.name ?? flowId,
          run: publicRun(run),
          live: true,
          note: `Step "${label}" is now ${status}. An open DeepSeek Flow Studio shows it within about a second.`
        };
      }
      if (isRunEnd) {
        if (stepId) throw new Error(`flow_progress status=${status} ends the whole run; omit step_id`);
        const run = await host.uiState.updateFlowRun(sessionId, flowId, (state) => finishRun(state, flowId, {
          status,
          note: args.note,
          now: Date.now()
        }));
        return {
          ok: true,
          sessionId,
          flowId,
          flowName: stored.name ?? flowId,
          run: publicRun(run),
          live: true,
          note: `Run marked ${status}. An open DeepSeek Flow Studio updates within about a second.`
        };
      }
      throw new Error(`Unsupported flow_progress transition: ${status} (pass step_id for step-level updates)`);
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_evaluate",
    description: "Compute only the workflow's Boolean gate truth table; never executes steps. values maps node ids to upstream results; applies condition predicates and AND/OR/NOT/NAND/NOR/XOR/XNOR or IF/ELSE, returning active targets.",
    parameters: {
      id: { type: "string", required: true, description: "flow id；先用 flow_list 获取。" },
      values: { type: "json", required: true, description: "上游节点结果对象，例如 {\"check-a\": true, \"check-b\": false}。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      const stored = await host.store.listFlow(sessionId, args.id);
      if (!stored) throw new Error(`Flow ${args.id} was not found`);
      const evaluation = evaluateFlowLogic(stored, requiredJsonObject(args, "values"));
      return {
        id: stored.id,
        revision: flowRevision(stored),
        ...evaluation,
        note: "Boolean gates were evaluated only; no Input, Agent, Map Agent, Merge, or Output step was executed."
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_put",
    description: "Create or update a complete DSF-* flow/skill and persist it immediately (SKILL.md and runtime registration stay in sync); Studio must sync without review. Supply the full flow (id/nodes/edges/inputs/outputs); updating requires current revision or expected_revision. After flow_rsi says iterate, rewrite every affected doc compactly here — never append lessons. Gate enums and feedback rules are in flow_create. Optional flow.skillSlug selects the technical DSH skill name; flow.name always keeps the DSF- prefix.",
    parameters: {
      flow: { type: "json", description: "完整 flow：id/name/nodes/edges/inputs/outputs。IF/ELSE 示例节点 data={gateType:\"ifElse\",predicate:\"truthy\"}，其两条出边 sourceHandle/branch 分别为 true 和 false。" },
      file: { type: "string", description: "flow 定义 JSON 文件的绝对路径（与 flow 二选一）。" },
      shared: { type: "boolean", description: "true = 存为共享模板（无主），默认 false = 当前 session 专属。" },
      expected_revision: { type: "number", description: "更新时预期的当前 revision；先用 flow_read 获取。" },
      force: { type: "boolean", description: "明确忽略 revision 冲突并强制覆盖；默认 false。" },
      document_policy: { type: "string", description: "flow（默认）：传入内容优先；disk：已有 Markdown 优先。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      let flow = optionalJsonObject(args, "flow");
      if (flow === undefined) {
        if (!args.file) throw new Error("flow_put requires flow JSON or file path");
        flow = JSON.parse(await readFile(args.file, "utf8"));
        // 带 docs 映射的示例/模板默认以 JSON 所在目录作为文档工作区。
        if (!flow.docRoot && flow.docs) flow = { ...flow, docRoot: dirname(resolve(args.file)) };
      }
      if (!flow || typeof flow !== "object") throw new Error("flow must be a JSON object");
      if (typeof flow.id !== "string" || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) throw new Error("flow requires id, nodes, edges");
      const scope = args.shared === true ? "shared" : sessionId;
      if (!scope) throw new Error("No current session to import into; pass shared=true to save as a shared template");
      const options = {
        expectedRevision: args.expected_revision,
        force: args.force === true,
        documentPolicy: args.document_policy === "disk" ? "prefer-disk" : "prefer-flow"
      };
      if (args.shared === true) {
        const result = await saveSharedFlow(host, flow, options);
        const next = result.flow;
        return { ok: true, scope: "shared", id: next.id, name: next.name, skillName: next.skillName, skillDisplayName: ensureDsfDisplayName(next.name), skillPath: dsfSkillPath(next), revision: next.revision, language: next.language, rsi: next.rsi, nodeCount: next.nodes.length, topologyPersisted: true, studioAction: "Already saved; no Studio topology review is required.", cleanup: result.cleanup };
      }
      const result = await saveSessionFlow(host, flow, sessionId, options);
      const next = result.flow;
      await setActiveFlowId(host, sessionId, next.id);
      return { ok: true, scope: "session", sessionId, id: next.id, name: next.name, skillName: next.skillName, skillDisplayName: ensureDsfDisplayName(next.name), skillPath: dsfSkillPath(next), revision: next.revision, language: next.language, rsi: next.rsi, nodeCount: next.nodes.length, topologyPersisted: true, studioAction: "Already saved; Studio must sync this revision instead of sending it back to the main Session.", cleanup: result.cleanup };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_finalize_canvas",
    description: "After you directly edit an existing workflow's WORKFLOW.md or STEP.md files, call this to queue the hidden deterministic finalize (validation + save, no main-Session review). Do not use it for user canvas drafts.",
    parameters: {
      id: { type: "string", required: true, description: "已修改的当前 Session 工作流 id；先用 flow_list/flow_read 确认。" },
      expected_revision: { type: "number", description: "可选；修改文件前通过 flow_read 取得的 revision。若已变化则拒绝排队。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const stored = await ownedSessionFlow(host, sessionId, args.id);
      if (!stored) throw new Error(`Session flow ${args.id} was not found`);
      const revision = flowRevision(stored);
      if (args.expected_revision !== undefined && Number(args.expected_revision) !== revision) {
        throw new Error(`Flow ${args.id} revision changed: expected ${args.expected_revision}, current ${revision}`);
      }
      const createdAt = Date.now();
      const pending = {
        requestId: randomUUID(),
        sessionId,
        flowId: stored.id,
        baseRevision: revision,
        createdAt,
        expiresAt: createdAt + AGENT_FINALIZE_TTL_MS
      };
      host.agentFinalizeRequests.set(agentFinalizeKey(sessionId, stored.id), pending);
      return {
        ok: true,
        queued: true,
        id: stored.id,
        revision,
        hiddenAction: "finalize-canvas-without-main-session-review",
        note: "Studio will consume this one-time request automatically. No user-visible button or second main-Session review is required."
      };
    }
  }));

  ctx.tools.register(defineTool({
    name: "flow_delete",
    description: "Delete a flow/skill by id. Managed workspaces move to deepseek-flow/trash; shared=true deletes a shared template.",
    parameters: {
      id: { type: "string", required: true, description: "要删除的 flow id。" },
      shared: { type: "boolean", description: "true = 删除共享模板，默认 false = 删除当前 session 的。" }
    },
    output: { schema: { type: "json" }, render: renderJson },
    async execute(args, exec) {
      if (args.shared === true) {
        const result = await deleteSharedFlow(host, args.id);
        return { ok: result.deleted, scope: "shared", id: args.id, cleanup: result.cleanup };
      }
      const sessionId = sessionOf(exec);
      if (!sessionId) throw new Error("No current session");
      const result = await deleteSessionFlow(host, sessionId, args.id);
      return { ok: result.deleted, scope: "session", sessionId, id: args.id, cleanup: result.cleanup };
    }
  }));

}

// =========================================================================
// apply：初始化
// =========================================================================

export async function apply(ctx, config) {
  // dataDir 兜底：宿主进程可能未设 DSH_HOME，用 homedir 推导。
  const dshHome = process.env.DSH_HOME ?? join(homedir(), ".dsh");
  const root = resolve(config?.dataDir ?? join(dshHome, "deepseek-flow"));
  const store = new DflowStore(root);
  const uiState = new UiStateStore(root);
  const settings = await store.readSettings();
  // 同一份合法 SKILL.md 同时作为包内资源、运行时 content，以及常驻模式的策略正文。
  const bundledSkillContent = markdownBody(await readFile(BUNDLED_SKILL_URL, "utf8"));
  if (!bundledSkillContent) throw new Error("Bundled deepseek-flow SKILL.md has no Markdown body after frontmatter");
  const configuredTimeout = Number(config?.assistantTimeoutMs);
  const configuredResultTtl = Number(config?.assistResultTtlMs);
  // 独立工作区「deepseekflow」：assist 任务会话全部归入，WebUI 工作区列表可见。
  const runsDir = join(root, "runs");
  let workspacePath = runsDir;
  try {
    const workspaceRegistry = ctx.get("workspaceRegistry");
    if (workspaceRegistry) {
      const existing = await workspaceRegistry.resolveByPath(runsDir);
      const workspace = existing ?? await workspaceRegistry.create(runsDir, "deepseekflow");
      if (typeof workspace?.path === "string" && workspace.path) workspacePath = workspace.path;
      console.log(`[deepseek-flow] workspace "deepseekflow" ready at ${workspacePath}`);
    }
  } catch (error) {
    console.error(`[deepseek-flow] workspace registration skipped: ${error?.message ?? error}`);
  }
  const host = {
    store,
    ctx,
    root,
    uiState,
    runsDir: workspacePath,
    agentCtx: null,
    assistControllers: new Map(),
    assistRuns: new Map(),
    assistResults: new Map(),
    agentFinalizeRequests: new Map(),
    agentKnownActiveFlows: new Map(),
    residentEnabled: normalizeResidentSetting(settings.resident),
    systemPrompt: null,
    // 默认永久保留 AI 结果（用户显式丢弃才删）；需要限时清理时配置该值。
    assistResultTtlMs: Number.isFinite(configuredResultTtl) && configuredResultTtl >= 10_000 ? configuredResultTtl : null,
    assistantProvider: typeof config?.assistantProvider === "string" && config.assistantProvider.trim()
      ? config.assistantProvider.trim()
      : undefined,
    assistantTimeoutMs: Number.isFinite(configuredTimeout) && configuredTimeout >= 10_000
      ? Math.min(configuredTimeout, 600_000)
      : DEFAULT_ASSIST_TIMEOUT_MS,
    assistantModel: typeof config?.assistantModel === "string" && config.assistantModel.trim()
      ? config.assistantModel.trim()
      : undefined
  };
  installDsfSkillSync(host);
  installResidentController(host, bundledSkillContent);
  void host.syncDsfSkills();
  ctx.provide("deepseekFlowHost", host);
  // Agent 能力是可选的动态依赖：未启用时编辑器仍能打开，点击 AI 操作会给出明确错误。
  ctx.inject(["agents", "subagents"], (agentCtx) => {
    host.agentCtx = agentCtx;
    agentCtx.effect(() => () => {
      if (host.agentCtx !== agentCtx) return;
      // 需求 1：切换视图/会话不得中断进行中的校验/优化。
      // 仅解除当前绑定；已启动的请求由 runAgentAssist 自身（finally）收尾，
      // 其 AbortController 仍保留在 assistControllers 中，超时与用户手动取消继续有效。
      host.agentCtx = null;
    },
      "deepseekFlow.agentBinding()"
    );
  });
  new DeepSeekFlowRemoteService(ctx, host);
  registerTools(ctx, host);
  // skills 服务可能晚于本插件启动；必须响应式注入，不能在启动瞬间 get() 后静默跳过。
  // 同一份合法 SKILL.md 同时作为包内资源与运行时 content，避免目录 provider 返回空正文。
  ctx.inject(["skills"], (skillCtx) => {
    skillCtx.skills.register({
      name: "deepseek-flow",
      description: "DeepSeek Flow: create, run, and RSI-improve skills and workflows as visual Markdown graphs. Use for any multi-step task, skill, SOP, or workflow, or when asked to build, run, improve, or visualize one. First action: flow_create — it auto-creates the workflow, routing + benchmark gates, and the built-in RSI loop.",
      whenToUse: "用户要求创建/生成/导入/运行/改进/可视化 skill、工作流、SOP 或多步骤任务时使用；不要先让用户手动创建工作流。",
      source: "deepseek-flow plugin",
      content: bundledSkillContent
    });
    host.skills = skillCtx.skills;
    skillCtx.effect(() => () => {
      if (host.skills === skillCtx.skills) host.skills = null;
      for (const registration of host.dsfSkillRegistrations.values()) {
        try {
          registration.dispose?.();
        } catch (error) {
          console.error(`[deepseek-flow] dispose DSF skill "${registration.name}" failed: ${error?.message ?? error}`);
        }
      }
      host.dsfSkillRegistrations.clear();
      host.disposeResidentCreator?.();
    }, "deepseekFlow.dsfSkillBinding()");
    void host.syncDsfSkills();
    void host.syncResidentSkill();
  });
  // systemPrompt 服务负责把常驻 skill 策略放进每个模型步骤（skills 服务本身只按需加载）。
  // 与 skills 一样可能晚于插件启动，使用响应式注入并在卸载时释放注册。
  ctx.inject(["systemPrompt"], (promptCtx) => {
    host.systemPrompt = promptCtx.systemPrompt;
    promptCtx.effect(() => () => {
      if (host.systemPrompt === promptCtx.systemPrompt) host.systemPrompt = null;
      host.disposeResidentPrompt?.();
    }, "deepseekFlow.residentPromptBinding()");
    void host.syncResidentSkill();
  });

}

export { agentFlowContext, setActiveFlowId, activeSwitchNotice, installDsfSkillSync, DeepSeekFlowRemoteService };
