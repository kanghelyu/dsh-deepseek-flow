<h1 align="center">DeepSeek Flow</h1>

<p align="center"><strong>看清流程，保留可移植 Markdown，只审查真正的画布修改。</strong></p>

<p align="center">专为 DeepSeek Harness Web UI 打造的 Markdown 优先可视化工作流编辑器。</p>

<p align="center"><a href="https://deepseekflow.kanghelyu.org/">🌐 官方网站 — deepseekflow.kanghelyu.org</a></p>

<p align="center">
  <a href="https://github.com/kanghelyu/dsh-deepseek-flow/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/kanghelyu/dsh-deepseek-flow?style=flat-square&amp;logo=github&amp;label=release"></a>
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness Web 插件" src="https://img.shields.io/badge/DeepSeek_Harness-Web_Plugin-4F46E5?style=flat-square"></a>
  <a href="LICENSE"><img alt="MITNC-1.0 许可证" src="https://img.shields.io/badge/license-MITNC--1.0-red?style=flat-square"></a>
</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

DeepSeek Flow 把一份 `WORKFLOW.md` 和各步骤的 `STEP.md` 变成 DeepSeek Harness 里的可编辑流程图。内置 Skill 让当前 Session 能通过工具创建和维护工作流，同时保持画布、Markdown 双向同步和文件可移植性。

它刻意只做编辑器，不做工作流运行器。你可以在 DeepSeek Flow 里设计、检查和优化工作流；真正执行仍然发生在当前 Session。

<p align="center">
  <img src="docs/images/cndarkui.png" width="49%" alt="DeepSeek Flow 深色模式">
  <img src="docs/images/cnlightui.png" width="49%" alt="DeepSeek Flow 浅色模式">
</p>

## 你会得到什么

- **Markdown 是唯一事实来源**——一份总控 `WORKFLOW.md`，每个步骤拥有独立的 `STEP.md` 工作区。
- **真正可编辑的流程图**——新建、移动、连接、重连、标注和删除流程框与箭头。
- **双向同步**——在画布和 Markdown 编辑器中的修改都会写回工作流文件。
- **区分来源的拓扑事务**——用户在画布上的结构修改走完整的当前 Session 审查；主 Session 直接修改文件产生的拓扑可走不可见的确定性定稿通道，不再把同一修改发回原 Session。
- **可计算逻辑语义**——导出契约包含公式、操作数、谓词和确定性布尔结果，无需运行 Agent 步骤。
- **按会话隔离**——每个 Harness Session 保存自己的工作流，同时可使用共享模板；画布工具栏可直接删除当前工作流或共享模板（托管工作区移入回收区，可恢复）。
- **适合大型流程的导航**——左右栏可收起和拖动缩放，支持以指针为中心的滚轮缩放（无需按 Ctrl/Cmd）、拖拽空白区域平移、显示全图、缓动定位与独立滚动区域；拖动流程框只在松手时提交一次，后台同步走轻量 revision 轮询，大图也不掉帧。
- **原生主题适配**——自动跟随 Harness 明暗主题和 WebUI 界面语言。
- **手动 AI 辅助**——逻辑校验和单文档优化都由用户主动触发。
- **实时步骤追踪**——当前 Session 用 `flow_progress` 上报步骤状态时，流程图中正在执行的节点会闪烁发光，画布会自动聚焦到每个刚开始运行的步骤，文档栏与实时条同步显示当前步骤，节点结束后显示成功/失败徽标。
- **后台 AI 任务**——切换文档、视图或会话不会中断已受理任务；回来后仍能看到对应文档的结果。
- **结果与草稿持久化**——逻辑校验结果、AI 优化方案、未应用的画布草稿都会落盘保存：切视图、切会话、重启 `dsh web` 都不丢；只有你显式丢弃或提交成功后才清除。650ms 防抖窗口内的 Markdown 修改在离开视图时会立即冲刷落盘。
- **I/O 与内存防护**——文档内容不变不写盘（自动保存不再反复磨损 SSD）、AI 历史与草稿分文件存储、轮询单条查询且有失败/时长双重上限、后台轮询全部可取消不泄漏、子代理默认 10 分钟超时兜底。
- **自动创建工作流与内置 RSI**——用户提出明确需求时，内置 Skill 直接调用 `flow_create`，一次生成 `WORKFLOW.md`、每个节点的 `STEP.md` 工作区、路由门 + 基准门和内置的下一轮 RSI 候选机制。
- **基准门（Benchmark Gate）提示词**——生成的文档与步骤提示只保留入口**路由门**、可验证的**基准门**和 RSI 契约；方法、工具和过程交给执行 Agent 自行决定。
- **一次运行、下一轮候选用 RSI**——每次调用只跑完并交付一轮；`flow_rsi` 只记录该轮的 loss 与证据，从不在本次调用里反复重跑。若准备改写，用 `flow_read(view="edit")` 与 `flow_put(candidate=true)` 保存为**下一轮**候选；下一轮该候选胜过已接受基线（基线失败而候选通过，或都通过且 loss 更低）才成为新版，否则自动回滚到基线版本（新生成为一个 revision）。`action: "feedback"` 将用户直接反馈记为失败评估，并强制拒绝正在测试的候选。
- **内置 Agent Skill**——随插件安装，说明全部工作流工具，包含紧凑的路由门/基准门契约与 RSI 规则，并提供可直接执行的 IF/ELSE 与布尔门示例。
- **DSF Skill**——每份工作流同时是一个真正可调用的 DSH Skill：展示名以 `DSF-` 开头（例如 `DSF-Video Creator`），技术名是 `dsf-*` 小写短横线形式（`dsf-video-creator`）。生成的 `SKILL.md` 会把每个步骤映射到该步骤自己的 Markdown 文档，并带有明确的触发场景；在 `/` 菜单和 `flow_use` 中都能看到。同一个 Session 可以切换使用多个 DSF Skill，每次引用新 Skill 都会切换当前工作流与流程图。
- **常驻 Skill 开关**——第一次打开 Studio 时会询问是否把 DeepSeek Flow 设为常驻 Skill。开启后，它的策略会注入每个模型步骤，并接管 `skill-creator` 这个名字，所有创建、修改技能的工作都直接交给 DeepSeek Flow，不再需要斜杠调用；常驻模式还会主动识别重复任务、反复纠正和固定多步骤流程并沉淀为 DSF Skill，不再等用户说“做成 skill”；一次性任务、外部实时连接数据和通用偏好不会被沉淀。之后可随时在 Studio 工具栏开关。
- **公开工作流市场**——在 DeepSeek Flow 工具栏用 **Studio / 工作流市场** 切换，即可在同一个嵌入式工作区中浏览经过审核的社区工作流，查看 README、版本历史与兼容性，并把选定的版本安装到当前 Session；市场不再另开弹窗。每张卡片显示下载量，工具栏可按 **最热**（下载量）、**最新**、**相关度** 或 **名称** 排序；搜索框支持模糊搜索（忽略大小写、重音与标点，多关键词同时匹配，容忍前缀和少量拼写错误）。安装前会校验索引、字节数、SHA-256、协议与包元数据，全部通过后才会写入。静态目录托管在 [kanghelyu/deepseek-flow-hub](https://github.com/kanghelyu/deepseek-flow-hub)，无需账号即可浏览。
- **明确授权的发布与审核**——上传默认关闭，也不会在后台自动进行。用户必须打开 **发布**、勾选明确的同意复选框、确认内容不含密钥或隐私信息，再点击上传。DeepSeek Flow 只导出可移植的工作流内容，向公开目录提交 Pull Request，并在 **我的提交** 中跟踪审核状态。只有 Pull Request 被合并后，该版本才会公开并可安装。

## 快速开始

DeepSeek Flow **0.12.1** 已发布到 GitHub Release；npm 当前仍为 **0.12.0**（2026-12-24）。安装当前版本到 Web profile：

```bash
dsh plugin --profile web add https://github.com/kanghelyu/dsh-deepseek-flow/releases/download/v0.12.1/deepseek-flow.tgz
```

也可以直接从 GitHub 源码安装（同样支持 release / 本地 tarball）：

```bash
dsh plugin --profile web add "github:kanghelyu/dsh-deepseek-flow#main"
```

重启 `dsh web`，打开任意会话，然后选择 **DeepSeek Flow** 标签。

确认插件已挂载：

```bash
dsh web --dump-config | grep deepseek-flow
```

## 创建第一份工作流

1. 在 Session 中告诉 Agent「构建工作流」或「导入工作流」。内置 `deepseek-flow` Skill 会引导它使用 `flow_create` 或 `flow_put`。
2. 打开 **DeepSeek Flow**，插件会生成总控文档、步骤文档和对应画布。
3. 可以继续让 Session Agent 修改工作流文件，也可以选择文档直接编辑 Markdown。
4. 主 Session 或外部文件驱动的拓扑修改不会再次交给主 Session 审查。Agent 应调用 `flow_finalize_canvas`；即使它忘记调用，Studio 也会发现本次变化没有经过画布编辑事件，并自动按下同一个不可见定稿动作。
5. 当**你自己**在画布里新增、删除、改名或连接流程框时，点击**应用修改**。DeepSeek Flow 会校验图、交给当前 Session Agent 审查、二次校验并原子保存新 revision。
6. 需要真正执行工作流时，返回 Session 交给 Agent 处理。

典型的工作流目录如下：

```text
my-workflow/
├── WORKFLOW.md
├── 01-input/
│   └── STEP.md
├── 02-research/
│   └── STEP.md
├── 03-quality-check/
│   └── STEP.md
└── 04-output/
    └── STEP.md
```

## Agent 工具

| 工具 | 用途 |
| --- | --- |
| `flow_create` | 创建任意 skill 或多步骤工作流，一次生成 `WORKFLOW.md`、每个节点的 `STEP.md` 工作区、路由门 + 基准门和内置的下一轮 RSI；接受可选的 `language`、`rsi`（`benchmark`、`metric`、`loss`、`target`）和 `skill_slug`（`dsf-*` 技术名）。 |
| `flow_list` / `flow_read` | 列出当前会话、共享流程和可导入的 `availableSkills`。传入 `step_id` 仅读取一个步骤，默认读取全部文档供审阅，`view: "edit"` 返回可编辑的 `flow`。两者都会返回 `activeFlowId`，并通过 `activeFlowNotice` 告知一次用户在 Studio 中的切换。 |
| `flow_use` | 用准确的技术名、流程 ID、展示名或 slug 激活 Skill，必要时导入会话副本。返回 `WORKFLOW.md`、步骤映射、连线、版本、门控规则和 RSI 摘要，步骤正文按需读取。切换时另有 `previousFlowId` 和 `skillSwitchNotice`。 |
| `flow_put` | 携带 `expected_revision` 保存编辑后的完整 `flow`，并同步生成 `SKILL.md`；`candidate=true` 将改写保存为下一轮 RSI 候选，下一轮运行后才决定是否采用。遇到冲突请重新读取并合并。 |
| `flow_rsi` | 记录**单次运行**的基准评估（`loss` ≥ 0、布尔 `passed`、简短 `note`），返回 `recorded` / `promoted` / `rollback` 及 `nextCall`，用于为下一轮准备一个候选，绝不在本次调用里重跑；`action: "feedback"` 记录用户反馈（必填 `feedback`，可选 `loss` 默认 `1`），保存为 `source: "user_feedback"`，强制失败并回滚正在测试的候选；`action: "reset"` 清除历史。它不会修改或执行工作流步骤。 |
| `flow_evaluate` | 根据上游值计算布尔门，不运行任何 Agent 步骤。 |
| `flow_progress` | 传入 `flow_id`、`expected_revision` 和 `step_id`。上报 `running` 时，`step.content` 返回最新的 `STEP.md`。结束步骤时上报 `done`、`failed` 或 `skipped`。省略 `step_id` 时可上报整次运行的 `completed`、`cancelled`、`failed` 或 `reset`。 |
| `flow_finalize_canvas` | Agent 直接改文件后，排队触发 Studio 的不可见确定性定稿动作，跳过主 Session 重复审核。 |
| `flow_delete` | 删除 Session 工作流或共享模板；托管工作区会移入回收区。 |

Harness 的 `skills` 服务就绪后，插件会响应式注册 Skill。包内 `SKILL.md` 的 frontmatter 后保留真实 Markdown 正文，因此文件系统和运行时 provider 都不会再返回空指令。

## DSF Skill 与常驻模式

DeepSeek Flow 创建的每份工作流同时是一个真正的 DSH Skill。展示名一律以 `DSF-` 开头；DSH 的技术名是小写短横线形式（`DSF-Video Creator` → `dsf-video-creator`，也可用 `skill_slug` 指定）。生成的 `SKILL.md` 会先要求调用 `flow_use`，再把各个步骤映射到各自的 `STEP.md` 文档。描述中会写明具体触发场景，让 DSH 在匹配任务和可复用流程上优先选中它。

同一个 Session 可以先后使用多个 DSF Skill：每次引用新 Skill 都再次调用 `flow_use`，Studio 流程图会切到该 Skill 的工作流，`skillSwitchNotice` 会要求 Agent 丢弃上一份工作流的步骤文档、改读新流程的文档。重复调用同一 Skill 不会切换；用户在 Studio 里的手动切换仍通过 `flow_list`/`flow_read` 的一次性 `activeFlowNotice` 通知。

第一次打开 DeepSeek Flow 标签时，常驻提示会询问是否把 DeepSeek Flow 设为常驻 Skill。开启后：

- 每个模型步骤都带有精简的 `deepseek-flow:resident` 英文指令，负责接管 Skill 创作、优先复用已有流程并处理用户反馈，无需斜杠命令。
- 运行时 `skill-creator` 这个名字由 DeepSeek Flow 接管，并重定向到 `flow_create` / `flow_put` / `flow_use`；
- 内置 `deepseek-flow` Skill 与所有 `dsf-*` Skill 仍照常在技能目录中可用；
- **主动沉淀 Skill**：遇到重复任务/纠正、固定多步骤流程/清单、可复用模板/参考资料/脚本，或「以后都这样 / 每次按这个流程」之类信号时，不等用户明说也会复用、更新或新建 DSF Skill——强信号先简短说明再用 `flow_create` 创建，弱信号只礼貌提议一次；一次性任务、外部实时服务/MCP 数据、通用个人偏好不会被沉淀；
- **用户反馈驱动 RSI**：用户表示效果不好时立即调用 `flow_rsi` 的 `action: "feedback"`，强制记为失败评估，并让正在测试的候选回滚。

选择保存在全局的 `<DSH_HOME>/deepseek-flow/settings.json`，之后可随时通过 Studio 工具栏（`常驻 Skill · 已开启/已关闭`）切换。关闭后会同时移除提示段落和 `skill-creator` 别名。DSH 中项目级技能文件若也叫 `skill-creator`，优先级会高于运行时注册，因此常驻策略会明确要求 Agent 在常驻模式开启时忽略它。

## 激活工作流与跨 Session 切换

Studio 顶部工具栏的「工作流」下拉列出**全部历史工作流**，按来源分组（当前 Session 在前，其他 Session 其次，共享模板最后）。选中其他 Session 的工作流时，会把 Markdown 文档和保留的版本历史**复制为当前 Session 的独立副本**。即使源工作流使用了自定义 `docRoot`，副本也有自己的文档路径。选中共享模板时同样会复制为当前 Session 的独立副本，避免污染共享原件。

每个 Session 把 `activeFlowId`（Studio 中最后使用的工作流）持久化在 `sessions/<id>.json` 里：重新打开 Studio 会自动选中它；指针与历史列表（`dflow/allFlows`）都直接从磁盘读取，重启 dsh web 甚至重启电脑后下拉依然完整，不会为空。新开 Session 画布为空，提示可从下拉选择历史工作流、导入 JSON 或让 Agent 新建。

用户在对话中途切换工作流后，下一次 `flow_list`/`flow_read` 会返回一次性 `activeFlowNotice`，指示 Agent 运行切换后的工作流而非早前指令；通知只发一次，激活工作流没变时什么都不说，对话完全连续。

界面跟随 Harness 语言，插件生成的指令使用英文，保留用户编写的原文。`flow_create` 的 `language` 参数仍可记录界面语言。

### 审阅与恢复

工具栏的**版本历史**固定保留原初版，另存最近 5 个历史版本，当前版单独保存。原初版与最近版本重合时只显示一次。旧工作流若没有历史快照，将保留升级时能读到的最早版本。回退前可以预览总控文档和步骤文档。回退会生成并启用新版本，回退前的版本也可以恢复。

导入、导出 JSON 和删除操作位于**文件**菜单。JSON 保留 Markdown 正文及相对路径，去除本地工作区路径、会话标识和版本标记。导入后先在画布中审阅草稿。

在 Studio 和外部编辑器中同时修改同一份文档时，请重新读取并合并。其他文档的独立改动会保留。保存时先暂存全部内容，再逐文件原子替换。遇到写入错误会尝试回滚。进程崩溃或断电时不保证整批恢复。

## 条件框与逻辑门

条件框支持八类逻辑门：**IF/ELSE、AND、OR、NOT、NAND、NOR、XOR、XNOR**。门类型既约束连线标签和出线数量，也会写入当前 Session 可读取的布尔逻辑契约。

| 门类型 | 连线行为 | 布尔结果 |
| --- | --- | --- |
| **IF / ELSE** | 最多一条“是”和一条“否”分支。 | 只激活与条件结果匹配的分支。 |
| **AND / NAND** | 可连多个不同目标，标签自动生成。 | 计算全部已知输入；NAND 对 AND 取反。 |
| **OR / NOR** | 可连多个不同目标，标签自动生成。 | 计算全部已知输入；NOR 对 OR 取反。 |
| **XOR / XNOR** | 可连多个不同目标，标签自动生成。 | 计算奇偶性；XNOR 对 XOR 取反。 |
| **NOT** | 只允许一条自动标注的出线。 | 对唯一输入取反。 |

重复目标、重复“是/否”分支、超量 IF/ELSE 或 NOT 出线、聚合门输入数量错误、未标记的环路和未知节点类型都会被拒绝，并返回可操作的校验信息。有限重试只能使用显式反馈边：`feedback: { maxIterations, exitCondition }`；上限必须有限且为正整数，退出条件不能为空，反馈边必须闭合一条从 target 回到 source 的普通执行路径。反馈边不参与单次布尔门求值，也不会自动执行 Agent 步骤。旧版 true/false 分支会自动归一化为 IF/ELSE。

`flow_evaluate` 工具可根据上游步骤结果确定性计算门状态和激活目标；它不会运行 Agent 步骤，也不会产生工作流副作用。

门谓词刻意限制为三个确定性值：`truthy`、`falsy`、`nonEmpty`。不要在 `predicate` 中填写“用户已经确认”之类自然语言规则。应先增加一个上游 Agent 步骤，让它输出 JSON 布尔值 `true` 或 `false`，再连接到使用 `predicate: "truthy"` 的条件框。

```json
{
  "id": "confirmed",
  "kind": "condition",
  "data": { "label": "是否已确认", "gateType": "ifElse", "predicate": "truthy" }
}
```

## 拓扑提交事务

在 Studio 中新增或删除流程框、逻辑门、箭头、输入、输出，只会形成用户自己的本地拓扑草稿。持久化该草稿必须完成一次显式事务：

```text
本地校验 → 当前 Session Agent 审查 → 二次校验 → revision 原子保存
```

- 审查者是当前 Session 的实时 Agent，不是脱离上下文的独立会话。
- Markdown 只作为不可变审查上下文；拓扑审查不能静默改写文档正文。
- 过期或不完整 revision 会被拒绝，避免并发写入丢失状态。
- 只移动流程框属于布局变化，会自动保存，不会开启拓扑事务。
- 拓扑草稿未提交时，逻辑校验保持禁用；单文档编辑与优化仍可使用。
- 删除托管工作流或生成的步骤目录时会移入回收区；外部自定义文档根目录绝不会自动移动。

主 Session 直接修改文件时走另一条可信路径：

```text
Session 修改文件 → 可选 flow_finalize_canvas 信号 → 确定性校验 → 原子保存
```

定稿控件真实存在于 Studio 中，但被隐藏，普通界面无法点击。Studio 会记录每一个用户拓扑编辑处理器；如果出现拓扑差异，却没有发生任何画布编辑事件，就把它视为外部文件修改并自动按下隐藏定稿动作。若确定性校验失败，草稿会保留，普通的**应用修改**流程仍然可用。因此即使 Agent 忘记调用工具，也不会完全依赖它是否“听话”。

## AI 文档助手

所有 AI 操作都只能手动发起。DeepSeek Flow 不会自动校验，也不会自动优化文档。

| 操作 | 范围 | 文件修改前会发生什么 |
| --- | --- | --- |
| **逻辑校验** | 全部工作流文档和箭头关系 | Agent 返回可点击定位的红色错误与黄色警告，不修改任何文件。 |
| **AI 优化当前文档** | 当前选中的 `WORKFLOW.md` 或 `STEP.md` | 右侧显示完整修改方案；只有点击**接受修改**才会写回，选择**拒绝修改**则保留原文。 |
AI 助手使用隔离的 Agent 任务，但不会运行工作流。你可以在助手菜单里选择模型和思考强度。

拓扑审查是唯一例外：它刻意使用当前 Session 的实时 Agent，因为该 Session 拥有完整工作流上下文；文档校验与优化仍使用隔离的一次性 Agent 任务。

## 功能边界

DeepSeek Flow 明确不提供：

- 工作流运行按钮或运行引擎；
- API Key、模型供应商或凭证管理；
- 触发器、定时任务、Webhook 或执行历史；
- 对正常 Session 交互的替代。

这个边界让插件保持轻量：在 DeepSeek Flow 里编辑和校验，在 Session 里真正执行。

## 实时步骤追踪

DeepSeek Flow 把当前 Session 的执行进度投影到流程图上，但不变成工作流运行时。当 Session 调用 `flow_progress` 时，Studio 会轮询按 Session 保存的进度投影：

- 让 `running` 状态的节点闪烁发光；
- 给已结束节点显示 `done` / `failed` / `skipped` 徽标；
- 实际走到下游步骤时点亮相应连线。实时进度条按已上报的步骤结果计数，并支持定位当前步骤。
- 保留最终状态，直到重置、开始新一轮运行或保存新版本。运行中超过 30 分钟没有更新会显示为已取消。

点击 **RSI** 可以查看最近五次评估、用户反馈、loss、已接受基线和正在等待下一轮运行的候选。

进度保存在插件目录的 `ui-state/runs-<session>.json` 中，刷新 Studio 后仍会恢复。它只包含步骤状态、时间和简短备注，不保存对话正文，不包含工作流执行引擎，也没有执行历史浏览器。

## RSI 与基准门

每个生成的工作流都自带下一轮改进机制。`WORKFLOW.md` 的结构块与步骤提示只写三件事：

- **路由门**（入口）——谁读、何时用、输入/输出交接什么、走哪条分支；
- **基准门**——可验证的硬性门槛，定义“什么叫做得好”；每条门槛都需要可验证证据；
- **RSI 契约**——`benchmark`、`metric`、`loss`、`target`（默认 `1 - pass rate`、target `0`；越低越好）。

领域标准 loss 包括 `1 - pass rate`、`1 - accuracy/F1`、`1 - recall@k/Precision@k`、`1 - test pass rate`、`1 - nDCG@k/MRR`、`1 - rubric pass rate`。每次调用把工作流完整跑一次并交付结果，绝不在同一次调用里为了优化而重写或重跑。运行结束后由当前 Session 调用一次 `flow_rsi` 记录实测 `loss`、布尔 `passed` 与证据；若用户表示结果不好，也会调用 `flow_rsi` 的 `action: "feedback"` 并附上用户反馈与可选 loss（默认 `1`），保存为 `source: "user_feedback"`、强制失败并拒绝正在测试的候选：

- **recorded**——该轮建立或刷新了已接受基线，为下一轮准备一个候选；
- **promoted**——候选运行胜过已接受基线，现已成为接受版本，再为下一轮准备一个候选；
- **rollback**——候选失败、打平或不如基线；自动把已接受基线恢复为新 revision，再为下一轮准备一个候选。

`flow_rsi` 之后，Session Agent 按 `nextCall` 读取一次可编辑工作流，并用 `flow_put(candidate=true)` 写入全量改写；候选只对下一次调用生效，绝不在本次调用中执行——本次调用完成并交付刚跑出的结果即可。下一次调用运行该候选后，若它胜过已接受基线（基线失败而候选通过，或都通过且 loss 更低）就成为接受版本，否则自动恢复基线快照。禁止追加经验，也禁止在交付前反复 RSI 到最优。Studio 自动同步，无需点击保存或应用。新会话首次调用会继承最新候选或回退结果及其有上限的历史，已有独立副本的会话保留自己的版本。

RSI 历史按 Session 保存在 `ui-state/rsi-<session>.json`，包含评估记录、已接受基线和待运行候选。手动编辑与版本恢复会开启新基线；`action: "reset"` 清除历史。`flow_rsi` 仍是投影工具——DeepSeek Flow 不执行工作流步骤。

## 公开工作流市场

[DeepSeek Flow Hub](https://kanghelyu.org/deepseek-flow-hub/) 是 DeepSeek Flow 的公开工作流目录。插件优先从 GitHub raw 读取 `index.json`，不可用时回退到 jsDelivr 镜像。下载统计随站点发布在 [stats.json](https://kanghelyu.org/deepseek-flow-hub/stats.json)，由市场的 Pages 工作流每 30 分钟刷新，不提交到受保护的 `main` 分支。

- **下载量、排序与模糊搜索：**每张卡片显示该工作流的累计下载量，详情页显示精确数字。排序可选 **最热**（下载量优先，其次最新）、**最新**、**相关度** 和 **名称**。搜索忽略大小写、重音和标点，所有关键词都必须命中名称、ID、标签、分类、简介、作者或语言之一，并容忍前缀、子串、少量拼写错误和子序列；输入时自动切换为相关度排序，清空后恢复最热，除非你手动选定过排序。下载量随市场站点的 `stats.json` 发布（插件优先读取正式站点，再回退到 raw 与镜像），来自 GitHub release 资产自带的累计下载计数，只统计通过可计数 release 资产路径获取的下载（市场网站与 0.12.0 及以上插件）；尚未发布统计数据的工作流不显示数字，已统计但为 0 的显示 `0`。统计数据仅供参考，任何情况下都不会阻塞浏览或安装。
- **嵌入 Studio 的视图：**工具栏的 **Studio / 工作流市场** 开关会在当前 DeepSeek Flow 区域内原地切换，不另开窗口或弹窗。第一次访问后，切回 Studio 时市场仍保持挂载，因此所选工作流、搜索词、分类筛选、当前提交标签页和未完成的发布表单都会保留。市场打开时 Studio 会隐藏并暂停其键盘快捷键；安装或上传进行中会暂时禁用切回 Studio 的按钮，并显示忙碌提示，避免错过后台结果。
- **浏览与安装：**选择工作流和版本，查看简介、许可证、大小、校验和、兼容性提示与 README，再点击 **安装** 或 **更新**。新版本不会自动安装；覆盖本地已修改的工作流需要再次明确确认，当前流程有未保存修改时禁止安装。兼容的已安装副本会成为当前 Session 的活动工作流，进入工作流库，并可复制到其他 Session。
- **发布（明确授权）：** **发布** 会说明将上传什么以及为什么需要授权。只有勾选同意复选框并点击上传按钮才会真正提交。插件使用已有的 GitHub CLI 登录（`gh auth login`）或 `DEEPSEEK_FLOW_GITHUB_TOKEN` 环境变量完成认证，然后创建分支和 Pull Request，不会把 GitHub Token 写入工作流数据。上传必须符合仓库的 `deepseek-flow-workflow/1` 协议，本地校验与目录 CI 使用同一套审核门槛。
- **审核：**每个 Pull Request 都会经过目录 CI 的协议有效性、校验和与大小一致性、索引完整性、许可证元数据和危险内容检查。维护者合并前还会审核工作流、README 与来源。只有合并才会发布，没有机器人自动合并。可在 **我的提交** 中查看打开、已合并或已关闭的提交。
- **许可证选择：**发布表单默认选择 `MITNC-1.0`（MIT + NO CLAUDE，禁止 Claude 及 Anthropic 关联方使用）。作者也可以为自己的工作流选择 `MIT`、`Apache-2.0` 或 `CC-BY-4.0`。上传前，README 必须写明所选许可证并包含其完整文本。
- **隐私：**工作流包只包含工作流文档和图数据，不包含对话记录、工作区路径或凭据。请勿发布私密提示词、客户数据或密钥。请阅读[贡献指南](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/CONTRIBUTING.md)、[审核政策](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/REVIEW_POLICY.md)和[协议](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/PROTOCOL.md)。

## 本地开发

克隆仓库并链接到 Web profile：

```bash
git clone https://github.com/kanghelyu/dsh-deepseek-flow.git
cd dsh-deepseek-flow
dsh plugin --profile web add "link:$PWD"
```

常用检查：

```bash
pnpm test
pnpm run build
pnpm run smoke
```

如果旧版 Harness 本地环境缺少已链接依赖，请先停止 `dsh web`，再运行：

```bash
bash scripts/ensure-deps.sh
```

修改 Client 后需要重新构建并硬刷新浏览器，修改 Host 后还需要重启 `dsh web`。

运行 `pnpm check` 执行单元测试、构建和冒烟测试。运行 `pnpm test:harness` 可在临时配置中执行真实宿主端到端测试。使用 PATH 中的 `dsh` 或通过 `DSH_CLI` 指定可执行文件。Windows 也可将 `DSH_DESKTOP` 指向 `DeepSeek Harness.exe`。默认使用 Playwright Chromium，使用 Edge 时设置 `DSH_BROWSER=msedge`。测试通过本地脚本控制模型选择，验证真实工具调用、斜杠菜单、流程切换、进度、逻辑门、重试、版本恢复、RSI、JSON 导入导出、Session 拓扑审阅和 AI 文档助手，无需 API 密钥。

<details>
<summary>仓库结构</summary>

```text
deepseek-flow/
├── lib/                 Host、拓扑事务、逻辑语义与已提交的 Client bundle
├── src/client/          WebUI Client 源码
├── skills/              内置 DeepSeek Flow Agent Skill
├── scripts/             构建、依赖、截图与冒烟检查
├── test/                契约与回归测试
├── examples/            Markdown 工作流示例
└── docs/images/         README 截图
```

</details>

当前质量保障包含自动化契约与行为测试，覆盖图转换、有界反馈循环、revision 锁、文档生命周期、拓扑审查、隐藏定稿、布尔语义、连线校验、Agent 任务、JSON 工具参数归一化与生成后的 Client bundle。更多信息见[代码质量说明](CODE-QUALITY.md)和[质检报告](QA-REPORT.md)。

## 常见问题

- **看不到 DeepSeek Flow 标签：**用 `dsh web --dump-config` 确认插件已挂载，然后重启 Web profile。
- **界面还是旧版：**执行 `pnpm run build`；Host 有变化时重启服务，并对浏览器进行硬刷新。
- **AI 操作提示没有可用 provider：**先在 Session 或助手菜单中选择可用模型。
- **应用修改被拒绝：**有限重试应使用带正整数 `maxIterations` 和非空 `exitCondition` 的反馈边；其他情况按提示修复普通环路、缺失输入、分支上限或过期 revision，再提交完整拓扑。
- **流程图没有闪烁进度：**确认当前 Session 执行步骤时调用了 `flow_progress`（步骤开始时 `running`，结束时 `done`/`failed`/`skipped`，整体结束用 `completed`/`cancelled`）；进度按 Session 保存，超过 30 分钟无更新会过期；需要 Agent 重新读取 Skill。
- **Session 改完文件后仍短暂出现“应用修改”：**等待 Studio 的文件来源兜底判定，或让 Agent 使用工作流 id 和当前 revision 调用 `flow_finalize_canvas`。
- **Skill 工具返回空正文：**更新插件并重启 `dsh web`；当前版本已内置合法的 `skills/deepseek-flow/SKILL.md`，并会在 `skills` 服务就绪后注册。
- **删除的工作流想找回：**托管工作区保存在 `deepseek-flow/trash/<日期>/`，把目录复制回 `workspaces/` 即可恢复文档；flow 定义可用导出的 JSON 重新 `flow_put` 导入。
- **工作流市场不可用：**检查能否访问 `raw.githubusercontent.com` 与 jsDelivr 镜像，然后点击 **刷新**。安装仍只接受已合并目录索引中列出的版本。
- **发布时提示需要登录 GitHub：**在运行 DeepSeek Harness 的机器上执行 `gh auth login`，或设置 `DEEPSEEK_FLOW_GITHUB_TOKEN`（需要能访问你的 fork 并向目录仓库提交 Pull Request 的细粒度令牌），然后重启宿主以继承该环境变量。插件不会索要 GitHub 密码。若无法访问目录仓库，请检查访问权限后重试。

## 卸载

```bash
dsh plugin --profile web remove deepseek-flow
```

## 许可证

[MITNC-1.0](./LICENSE) — MIT + NO CLAUDE 许可证（`LicenseRef-MITNC-1.0`）。它在 MIT 式授权的基础上，排除 Anthropic 及其关联方，并禁止 Claude 及 Anthropic 运营的自动化系统使用本作品。这是源码可用许可证，不是 OSI 认可的开源许可证。版权 © 2026 kanghelyu。

第三方组件保留各自许可证，详见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。社区项目，与 DeepSeek 无隶属关系。
