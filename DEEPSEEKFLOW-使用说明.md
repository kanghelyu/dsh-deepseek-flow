# DeepSeek Flow 中文使用说明 + 教程

> 版本：0.12.1（兼容 DSH 提供方：仅向声明 agentOptions 能力的提供方发送模型覆盖，并正确处理仅返回最终输出的子代理响应；包含 0.12.0 的工作流市场下载量、排序与模糊搜索、滚轮缩放、运行步骤聚焦、MITNC-1.0 许可、嵌入市场、实时 Studio、版本恢复、单次候选 RSI、原子保存、DSF 技能、常驻技能模式、基准门提示与真实 Harness 宿主端到端覆盖）
> 一句话：装好插件，对 Agent 说「构建工作流」，流程就变成一张可画、可写、可同步的图，重启电脑后下拉也不为空。

---

## 一、快速开始（3 步教程）

### 第 1 步：安装

DeepSeek Flow **0.12.1** 已发布到 GitHub Release；npm 当前仍为 **0.12.0**（2026-12-24）。

```bash
# GitHub Release 安装（当前 0.12.1）
dsh plugin --profile web add https://github.com/kanghelyu/dsh-deepseek-flow/releases/download/v0.12.1/deepseek-flow.tgz

# GitHub 源码在线安装
dsh plugin --profile web add "github:kanghelyu/dsh-deepseek-flow#main"

# 如果无法访问 GitHub（离线环境，使用 release / 本地 tarball）：
dsh plugin --profile web add "file:/path/to/deepseek-flow-0.12.1.tgz"
```

### 第 2 步：重启 dsh web

```bash
pkill dsh && dsh web
# ⚠ 必须完全 kill + 重新 start，仅刷新浏览器不够
# 验证：curl -X POST http://127.0.0.1:3080/api/dflow/allFlows -H 'Content-Type: application/json' -d '{"args":{}}'
# 应返回 200
```

### 第 3 步：创建你的第一个工作流

打开浏览器 → `http://127.0.0.1:3080` → 新建一个 Session → 在聊天里输入：

> **「构建一个找论文、读论文、出综述的工作流」**

Agent 会自动调用 `flow_create`，完成：

1. 生成 `WORKFLOW.md`（总控文档）
2. 每步生成一个 `STEP.md` 独立工作区
3. 画布上画出节点和连线

然后点击顶部 **DeepSeek Flow** 标签，即可看到完整的流程图。界面跟随 Harness 语言，插件生成的提示词统一使用英文。用户原有文档保留原文。

- **运行**　`flow_use` 返回总控文档与步骤映射。用其 `id` 和 `revision` 作为 `flow_id` 与 `expected_revision` 上报进度。每次 `flow_progress` 上报 `running` 时，`step.content` 返回当前步骤的最新正文；画布会自动聚焦到正在运行的节点（包括重试和循环回访），同一步持续运行期间不会与你的手动平移/缩放抢镜头。每次调用把工作流完整跑一次并交付结果，不在同一次调用里反复改写或重跑。
- **审阅**　`flow_read` 可以用 `step_id` 单独读取某个步骤。`view: "edit"` 返回可直接编辑的 `flow`。用 `flow_put` 和 `expected_revision` 保存，发生冲突时重新读取并合并。
- **恢复**　工具栏的版本历史固定保留原初版（旧工作流为最早可用版）及最近 5 个历史版本。回退时新增并启用一个版本。文件菜单提供 JSON 导入、导出及删除。
- **评估**　点击 RSI 可查看最近五次评估、用户反馈、已接受基线和等待下一轮运行的候选。`flow_rsi` 记录本轮结果后，用 `flow_read(view="edit")` + `flow_put(candidate=true)` 为下一轮准备一个改写候选；下一轮它胜过已接受基线才成为新版，否则自动回滚到基线版本（新生成为新 revision）。

### 第 4 步：DSF Skill 与常驻模式

DeepSeek Flow 创建的每份工作流同时是一个真正的 DSH Skill：

- 展示名以 `DSF-` 开头（例如 `DSF-Video Creator`），技术名是 `dsf-video-creator` 这种小写短横线形式，可用 `flow_create` 的 `skill_slug` 指定。
- 生成的 `SKILL.md` 会先要求调用 `flow_use`，再把每个步骤映射到各自独立的 `STEP.md`；执行时按步骤文档走，画布与流程图同步激活。
- 可在 `/` 菜单选择该 Skill，或用 `flow_use` 传入展示名、技术名、flow id 或 slug。

同一个 Session 可以先后调用多个 DSF Skill：每次引用新 Skill 都会再次调用 `flow_use`，Studio 流程图同步切到对应工作流，并返回 `previousFlowId`、`switched` 与 `skillSwitchNotice`；此时旧工作流的步骤文档作废，改读新流程文档。重复调用同一 Skill 不切换；Agent 的激活不会在后续 `flow_list`/`flow_read` 中冒充用户切换通知。

第一次打开 DeepSeek Flow 标签时，会询问是否把 DeepSeek Flow 设为**常驻 Skill**。之后也能在 Studio 工具栏（`常驻 Skill · 已开启/已关闭`）随时切换。开启后：

- 无需斜杠命令或显式加载。精简的 `deepseek-flow:resident` 系统指令会在每个模型步骤中处理 Skill 路由、复用及反馈。
- 接管 `skill-creator` 这个名字并重定向到 `flow_create` / `flow_put` / `flow_use`；所有创建、设计、修改、改进或打包 skill 的请求都交给 DeepSeek Flow。
- 选择保存在全局 `<DSH_HOME>/deepseek-flow/settings.json`；关闭后会同时移除提示段落与 `skill-creator` 别名。即便项目里存在同名的 `skill-creator` 技能，常驻策略也会要求 Agent 忽略它。
- **主动沉淀 Skill**：常驻模式会识别重复任务/反复纠正、固定多步骤流程、模板/参考资料/脚本需求，以及「以后都这样 / 每次按这个流程」等信号——先用 `flow_list` 查重，再决定复用、用 `flow_put` 更新或简短说明后调用 `flow_create`；弱信号只提议一次。一次性任务、外部实时服务/MCP 数据、通用偏好不会被沉淀。
- **用户反馈驱动 RSI**：用户表示结果不好时，立即调用 `flow_rsi` 的 `action: "feedback"`（必填 `feedback`，可选 `loss` 默认 `1`），事件以 `source: "user_feedback"` 保存、强制失败，并拒绝正在测试的候选、恢复已接受基线。随后仍可为下一轮保存一个候选；本次调用不再重跑。无需在 Studio 点击保存或应用，新会话首次调用继承最新候选或回退结果及其历史，已有副本保持独立。

---

## 二、画布操作教程

### 节点操作

| 操作 | 方法 |
|------|------|
| **添加节点** | 底部工具栏：输入 / Agent / Map Agent / 条件 / 合并 / 输出 |
| **连接节点** | 从节点右侧圆点拖到目标节点（整个节点框都是释放区） |
| **移动节点** | 拖拽节点 — **只算布局，不算拓扑修改**，松手自动保存 |
| **删除节点** | 选中节点按 Delete，或底部 X 按钮 |
| **撤销 / 重做** | Ctrl/Cmd+Z / Shift+Ctrl/Cmd+Z |

### 画布导航

| 操作 | 方法 |
|------|------|
| **平移** | 拖拽空白区域 |
| **缩放** | 在画布上直接滚动鼠标滚轮（无需按 Ctrl/Cmd；横向滚动、Shift+滚轮、触控板滚动也以指针为中心缩放）；双指捏合走同一缩放路径 |
| **适配全图** | 工具栏「显示全图」按钮 |
| **调整面板宽度** | 拖拽左右分隔条；双击收起/展开 |
| **调整助手高度** | 拖拽底部助手分隔条 |

### 条件框（逻辑门）

添加「条件」节点时，选择 8 种门类型之一：

| 门类型 | 入边 | 出边行为 |
|--------|------|----------|
| **IF/ELSE** | 恰好 1 条 | 最多 1 条「是」+ 1 条「否」出线 |
| **AND / OR / NAND / NOR / XOR / XNOR** | 至少 2 条 | 可连多个目标，自动标注 |
| **NOT** | 恰好 1 条 | 恰好 1 条出线 |

> ⚠ 谓词只能写 `truthy`、`falsy`、`nonEmpty`，不能写自然语言条件句。
> 需要语义判断时，让上游 Agent 输出 JSON Boolean，再用 `predicate: "truthy"` 连接。

---

## 三、工作流切换教程

### 下拉菜单在哪

在 Studio 顶部工具栏，有一个标着工作流名称的下拉选择器。

### 下拉里有什么

- **当前 Session** 的工作流（最前）
- **其他 Session** 的历史工作流（中间）
- **共享模板**（最后）

### 切换会发生什么

1. 选其他 Session 的工作流 → 自动复制为当前 Session 的**独立副本**（文档工作区完全隔离）
2. 选共享模板 → 同样复制独立副本，不污染原件
3. 每次切换自动保存 `activeFlowId` → 重新打开 Studio 自动回到该工作流
4. **下拉列表直接从磁盘读取** → 重启 dsh web / 重启电脑后不会为空

### Agent 切换通知

切换工作流后，Agent 下次调用 `flow_list` / `flow_read` 会收到一次性 `activeFlowNotice`：

- 如果用户此前要求运行旧工作流 → Agent 改用新工作流，忽略旧指令
- 如果工作流没变 → 什么都不说，对话完全连续

---

## 四、AI 拓扑修改（隐形定稿机制）

### 场景 A：Agent 用 `flow_put` 修改拓扑（推荐）

```mermaid
sequenceDiagram
  Agent->>Host: flow_put(newFlow)
  Host->>Disk: saveSessionFlow → revision+1
  Host-->>Agent: ok, topologyPersisted=true
  Note over Agent,User: Agent 回复「已更新」
  User->>Studio: 打开画布
  Studio->>Host: dflow/list → 读磁盘最新 flow
  Studio->>Canvas: showFlow → topologyDirty=false → 无「应用修改」
```

> `flow_put` 本身已经持久化拓扑，画布不会弹「应用修改」。

### 场景 B：Agent 直接改文件 → `flow_finalize_canvas`

```mermaid
sequenceDiagram
  Agent->>Host: flow_finalize_canvas(id, expectedRevision?)
  Host->>Host: 排队 pending 请求（30分钟有效）
  Host-->>Agent: ok, queued=true
  Studio->>Host: 每 1.5s 轮询 dflow/finalizePending
  Studio->>Studio: 发现 pending → 自动点击隐藏定稿按钮
  Studio->>Host: dflow/topologyFinalize(requestId)
  Host->>Disk: saveSessionFlow → 持久化
  Host-->>Studio: finalized, flow
  Studio->>Canvas: showFlow → 静默同步，无「应用修改」
```

### 场景 C：Agent 忘记调 `flow_finalize_canvas`（兜底）

Studio 检测到：
- 磁盘上的拓扑与画布当前拓扑**不同**
- 画布**没有被用户手工编辑过**

→ 自动触发隐藏定稿（同场景 B）。

---

## 五、文件说明（双语文档）

| 文件 | 语言 | 说明 |
|------|------|------|
| `README.md` | English | 项目简介、安装、用法 |
| `README.zh-CN.md` | 中文 | 项目简介、安装、用法 |
| `DEEPSEEKFLOW-GUIDE.md` | English | 完整使用指南 + 教程 |
| `DEEPSEEKFLOW-使用说明.md` | 中文 | 完整使用指南 + 教程（本文） |
| `skills/deepseek-flow/SKILL.md` | English | Agent Skill 提示词 |
| `CHANGELOG.md` | English | 版本变更日志 |

---

## 六、常见排错

| 现象 | 原因 | 解决 |
|------|------|------|
| 下拉菜单为空 | dsh web 未重启，allFlows endpoint 404 | `pkill dsh && dsh web` 完全重启 |
| `/api/dflow/allFlows` 返回 404 | Typert 路由表在进程启动时冻结，新增端点未注册 | 完全重启 dsh web，仅刷新浏览器不够 |
| Agent 调工具返回 `unknown tool ''`（空名称） | dsh host 工具解析 bug | 更新 dsh 版本，或换用 `flow_put` 绕过 |
| 画布弹「应用修改」但 AI 已改过拓扑 | Agent 的工具调用失败（见上），磁盘拓扑未变；按钮对应的是**用户自己的**画布编辑 | 确认 `flow_put` 返回 `ok=true, topologyPersisted=true` |
| 节点位置变了但没改拓扑 | 位置是布局信息，不算拓扑修改 | 正常行为，松手自动保存 |
| 删除工作流后想恢复 | 插件托管文档移入 `deepseek-flow/trash/` | 从 trash 复制回 `workspaces/`，再用 `flow_put` 导入 |
| 共享模板被污染 | 0.4.2 前可能共享 docRoot | 升级到 0.4.2，切换时自动复制独立副本 |
| AI 助手/优化提示「provider 不可用」 | Session 未配置可用模型 | 在 Session 或助手菜单选择模型 |

---

## 七、维护

```bash
# 依赖自愈（旧环境兜底）
bash scripts/ensure-deps.sh

# 卸载
dsh plugin --profile web remove deepseek-flow

# 重新构建客户端（改过 src/client 后）
pnpm run build
```

---

MITNC-1.0（MIT + NO CLAUDE，禁止 Claude 及 Anthropic 关联方使用）· 社区项目，与 DeepSeek 无关。详见 `LICENSE` 与 `THIRD_PARTY_NOTICES.md`。
