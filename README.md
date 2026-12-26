<h1 align="center">DeepSeek Flow</h1>

<p align="center"><strong>See the workflow. Keep Markdown portable. Review only real canvas edits.</strong></p>

<p align="center">A visual, Markdown-first workflow editor built for the DeepSeek Harness Web UI.</p>

<p align="center"><a href="https://deepseekflow.kanghelyu.org/">🌐 Official website — deepseekflow.kanghelyu.org</a></p>

<p align="center">
  <a href="https://github.com/kanghelyu/dsh-deepseek-flow/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/kanghelyu/dsh-deepseek-flow?style=flat-square&amp;logo=github&amp;label=release"></a>
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DeepSeek Harness Web plugin" src="https://img.shields.io/badge/DeepSeek_Harness-Web_Plugin-4F46E5?style=flat-square"></a>
  <a href="LICENSE"><img alt="MITNC-1.0 license" src="https://img.shields.io/badge/license-MITNC--1.0-red?style=flat-square"></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

DeepSeek Flow turns a `WORKFLOW.md` and its step-level `STEP.md` files into an editable diagram inside DeepSeek Harness. The bundled Skill lets the current Session create and maintain workflows through tools, while the diagram and Markdown remain synchronized and portable. Every workflow it creates carries a built-in benchmark/loss RSI rollout.

It is intentionally an editor—not a workflow runtime. DeepSeek Flow helps you design, inspect, and improve a workflow; execution remains in the current Session.

<p align="center">
  <img src="docs/images/engdark.png" width="49%" alt="DeepSeek Flow in dark mode">
  <img src="docs/images/englight.png" width="49%" alt="DeepSeek Flow in light mode">
</p>

## What it gives you

- **Markdown as the source of truth** — one master `WORKFLOW.md`, plus one `STEP.md` workspace for each step.
- **A real visual editor** — create, move, connect, reconnect, label, and delete nodes and arrows.
- **Two-way synchronization** — edits made on the canvas and in the Markdown editor are written back to the workflow files.
- **Source-aware topology transactions** — human canvas edits receive a full current-Session review; topology produced by direct Session file edits can use an invisible deterministic finalize path instead of being sent back to the same Session.
- **Executable gate semantics** — the exported contract includes formulas, operands, predicates, and deterministic Boolean results without running Agent steps.
- **Per-session isolation** — each Harness session keeps its own workflows, with optional shared templates; the canvas toolbar can delete the current workflow or shared template behind a guarded confirm (managed workspaces move to a trash area and can be recovered).
- **Comfortable large-flow navigation** — collapsible and resizable side panels, pointer-centered mouse-wheel zoom (no modifier), pan by dragging empty space, fit-to-view, animated node focus, and independent scrolling regions; node drags commit once on pointer release and background sync polls lightweight revisions, so large graphs stay smooth.
- **Native theme support** — the interface follows Harness light and dark themes and the active WebUI language.
- **Manual AI assistance** — run logic validation or optimize one document with a reviewable proposal.
- **Live step tracking** — when the current Session reports progress with `flow_progress`, the active node pulses and glows in the flowchart, the camera automatically focuses on each newly running step, the rail and live bar show the current step, and finished nodes show done/failed badges.
- **Background AI jobs** — switching documents, views, or sessions does not interrupt accepted jobs; document proposals are restored when you return.
- **Persistent results and drafts** — logic-validation findings, AI proposals, and unapplied canvas drafts are persisted to disk: view switches, session switches, and `dsh web` restarts lose nothing; they are cleared only by an explicit discard or a successful commit. Markdown edits inside the 650 ms autosave window are flushed immediately when you leave the view.
- **I/O and memory safeguards** — unchanged documents are never rewritten (autosaves no longer grind the SSD), assist history and drafts live in separate files, result polling uses single-key queries with failure and duration caps, every background poll is cancellable with no leaks, and subagents get a 10-minute default timeout.
- **Auto-created skills with RSI** — on a clear request the bundled Skill calls `flow_create` directly, creating `WORKFLOW.md`, one `STEP.md` workspace per node, routing + benchmark gates, and built-in next-run RSI preparation in one step.
- **Benchmark-gate prompts** — generated documents and step prompts keep only an entry **routing gate** and a verifiable **benchmark gate** (plus the RSI contract); methods, tools, and procedure stay with the executing agent.
- **One-run, next-run-candidate RSI** — run the workflow once and deliver its result. `flow_rsi` records that run's loss and evidence; it never loops the current invocation. If the rewrite is prepared, `flow_put(candidate=true)` activates it for the NEXT run. That candidate is promoted only if it beats the accepted baseline (passes when the baseline failed, or both pass with lower loss); otherwise the accepted baseline is restored automatically as a new revision. `action: "feedback"` records direct user criticism as a failed evaluation and forces rollback of a tested candidate.
- **A bundled Agent Skill** — installs with the plugin, documents every workflow tool, carries compact routing/benchmark-gate contracts and RSI rules, and includes executable IF/ELSE and Boolean-gate examples.
- **DSF Skills** — every workflow is also a real invocable DSH Skill: display name `DSF-*` (for example `DSF-Video Creator`), lowercase technical name `dsf-*` (`dsf-video-creator`). Its generated `SKILL.md` maps each step to that step's own Markdown document and carries explicit trigger context; entries appear in the `/` menu and through `flow_use`. Multiple DSF Skills can be used in one Session: each new skill invocation switches the active workflow and diagram.
- **Resident Skill switch** — on the first Studio visit, choose whether DeepSeek Flow becomes the resident Skill. When enabled, its policy is injected into every model step and the `skill-creator` name is taken over by DeepSeek Flow, so creating or editing any skill goes through DeepSeek Flow without a slash command. Proactive capture turns repeatable work, recurring corrections, and fixed multi-step procedures into DSF Skills without waiting for “make it a skill”; one-off tasks, live connector data, and universal preferences are not captured. Toggle it from the Studio toolbar at any time.
- **Public Workflow Hub** — switch the embedded DeepSeek Flow workspace from **Studio** to **Workflow Hub** in the toolbar to browse reviewed community workflows, inspect their README, version history and compatibility, and install a chosen release into the current Session. The Hub shares the Studio workspace rather than opening a separate modal window. Each card shows its download count, and the toolbar can sort by **Hot** (downloads), **Newest**, **Relevance** or **Name**; the search box is fuzzy (case-, accent- and punctuation-insensitive, multi-token, tolerant of prefixes and small typos). Installation verifies the index, size, SHA-256, protocol and package metadata before writing anything. The static catalog lives at [kanghelyu/deepseek-flow-hub](https://github.com/kanghelyu/deepseek-flow-hub) and is readable without an account.
- **Opt-in publishing with review** — uploading is off by default and never runs in the background. A user must open **Publish**, tick the explicit consent checkbox, confirm that no secrets or private content are included, and start the upload. DeepSeek Flow exports only portable workflow content, opens a pull request against the public catalog, and tracks its review status under **My submissions**. A merged pull request is required before a release becomes installable.

## Quick start

DeepSeek Flow **0.12.1** is available from its GitHub release. npm currently serves **0.12.0** (2026-12-24). Install the current release into the Web profile:

```bash
dsh plugin --profile web add https://github.com/kanghelyu/dsh-deepseek-flow/releases/download/v0.12.1/deepseek-flow.tgz
```

Or install straight from the GitHub source (release and local tarballs are also supported):

```bash
dsh plugin --profile web add "github:kanghelyu/dsh-deepseek-flow#main"
```

Restart `dsh web`, open a session, and select the **DeepSeek Flow** tab.

To confirm that the plugin is mounted:

```bash
dsh web --dump-config | grep deepseek-flow
```

## Your first workflow

1. In a Session, ask the Agent to **build a workflow** or **import a workflow**. The bundled `deepseek-flow` Skill guides it to `flow_create` or `flow_put`.
2. Open **DeepSeek Flow**. The plugin scaffolds a master document, step documents, and their visual layout.
3. Ask the Session Agent to change the workflow files, or select a document and edit its Markdown directly.
4. Direct Session/file-driven topology updates are finalized without another main-Session review. The Agent should call `flow_finalize_canvas`; if it forgets, Studio falls back to detecting that no canvas edit event occurred and presses the same invisible finalize action automatically.
5. When **you** add, remove, rename, or connect boxes on the canvas, click **Apply changes**. DeepSeek Flow validates the graph, asks the current Session Agent to review it, validates again, and atomically saves a new revision.
6. Return to the Session when you want the Agent to execute the workflow.

A typical workflow directory looks like this:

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

## Agent tools

| Tool | Purpose |
| --- | --- |
| `flow_create` | Create any skill or multi-step workflow with `WORKFLOW.md`, per-node `STEP.md` workspaces, routing + benchmark gates, and built-in next-run RSI. Accepts optional `language`, `rsi` (`benchmark`, `metric`, `loss`, `target`), and `skill_slug` (`dsf-*` technical name). |
| `flow_list` / `flow_read` | Find local and shared flows plus importable `availableSkills`. Read a single `step_id`, omit it for a full review, or use `view: "edit"` to get the editable `flow`. Both tools return `activeFlowId` and report a Studio switch once via `activeFlowNotice`. |
| `flow_use` | Activate by exact technical name, flow ID, display name or slug. Import a private copy when needed. Returns `WORKFLOW.md`, steps, edges, revision, gate rules and RSI summary. A switch includes `previousFlowId` and `skillSwitchNotice`. Step bodies load on demand. |
| `flow_put` | Save the edited `flow` and its generated `SKILL.md` with `expected_revision`. Reload and merge on a conflict. |
| `flow_rsi` | Record the single run's benchmark evaluation (`loss` ≥ 0, boolean `passed`, short `note`). Returns `recorded`, `promoted` or `rollback` with a `nextCall` to prepare one candidate for the next run via `flow_put(candidate=true)`; never reruns inside the current invocation. `action: "feedback"` records user criticism (required `feedback`, optional `loss` default `1`) as `source: "user_feedback"`, forces a failed evaluation, and rolls back a tested candidate. `action: "reset"` clears history. It never edits or executes steps. |
| `flow_evaluate` | Evaluate Boolean gates from upstream values without running Agent steps. |
| `flow_progress` | Pass `flow_id`, `expected_revision` and `step_id`. Starting with `running` fetches that step’s current `STEP.md` in `step.content`. Report `done`, `failed` or `skipped`. Omit `step_id` for `completed`, `cancelled`, `failed` or `reset`. |
| `flow_finalize_canvas` | After direct file edits, queue Studio's invisible deterministic finalize action and skip a redundant main-Session review. |
| `flow_delete` | Delete a Session flow or shared template; managed workspaces are moved to trash. |

The Skill is registered reactively when the Harness `skills` service becomes available. Its `SKILL.md` contains real Markdown after frontmatter, so filesystem and runtime providers never return an empty instruction body.

## DSF Skills and resident mode

DeepSeek Flow workflows double as real DSH Skills. The display name always starts with `DSF-`; DSH's technical skill name is the lowercase-kebab form (`DSF-Video Creator` → `dsf-video-creator`, also settable with `skill_slug`). Each generated `SKILL.md` opens with the mandatory `flow_use` call, then maps the workflow's steps to their own `STEP.md` files. Its description includes concrete trigger context so DSH selects it for matching tasks and repeatable workflows.

Using one Session for multiple DSF Skills works through the active pointer: every new skill invocation calls `flow_use` again, the Studio graph switches to that Skill's workflow, and `skillSwitchNotice` tells the Agent to discard the previous workflow's step docs before reading the new ones. Calling the same skill again does not switch; Studio user switches still surface once through `activeFlowNotice` on `flow_list`/`flow_read`.

The first time you open the DeepSeek Flow tab, the resident prompt asks whether DeepSeek Flow should become your resident Skill. While resident mode is on:

- the `deepseek-flow:resident` system prompt routes skill authoring and feedback on every model step. It checks for reusable skills first. No slash command is required.
- the runtime `skill-creator` name is owned by DeepSeek Flow and redirects to `flow_create` / `flow_put` / `flow_use`;
- the bundled `deepseek-flow` Skill and every `dsf-*` Skill stay available in the normal skill catalog;
- **proactive capture** turns repeatable work into Skills without waiting for an explicit request: recurring tasks or corrections, fixed multi-step procedures/checklists, reusable templates/reference files/scripts, and “from now on / every time” instructions become a reused, updated, or newly created DSF Skill. Strong signals trigger a brief statement followed by `flow_create`; weak signals get one concise offer. One-off tasks, live data from an external service/MCP connector, and universal preferences are not captured;
- **user feedback drives RSI**: negative feedback is recorded immediately with `flow_rsi` `action: "feedback"`, which forces a failed evaluation and rejects a tested candidate for the next run.

The choice is stored globally in `<DSH_HOME>/deepseek-flow/settings.json` and can be switched from the Studio toolbar (`Resident Skill · On/Off`). Turning it off removes both the prompt section and the `skill-creator` alias. Project-level skill files named `skill-creator` still rank above runtime registrations in DSH, so the resident policy explicitly instructs the Agent to ignore them while resident mode is on.

## Active workflow & cross-session switching

The Studio toolbar's workflow dropdown lists **every historical workflow**, grouped by origin: current session first, other sessions next, shared templates last. Selecting a workflow from another session copies the Markdown and its retained history into an independent workspace. The copy uses its own paths even if the source specified a custom `docRoot`. Shared templates are also copied into the current session's own managed workspace on switch, so edits never pollute the shared original.

Each session persists an `activeFlowId` (the workflow last used in Studio) inside `sessions/<id>.json`. Reopening Studio auto-selects it, and because both the pointer and the history listing (`dflow/allFlows`) are read straight from disk, the dropdown stays fully populated after a `dsh web` restart or a machine reboot. A brand-new session starts with an empty canvas and a hint to pick a past workflow from the dropdown, import JSON, or ask the agent to create one.

When the user switches workflows mid-conversation, the next `flow_list`/`flow_read` returns an `activeFlowNotice` instructing the agent to run the switched workflow instead of any earlier instruction. The notice fires exactly once; if the active workflow did not change, nothing is said and the conversation continues uninterrupted.

The interface follows the Harness locale. The plugin writes instructions in English and preserves user-authored text. `flow_create` still accepts `language` as presentation metadata.

### Reviewing changes

**History** keeps the original workflow and its five most recent past revisions, separate from the current one. The original appears once even when it is recent. Older installations without snapshots retain the earliest available copy from upgrade. Preview the master and step documents before restoring. A restore creates a new active revision and keeps the one it replaced.

**File** contains JSON import, export and deletion. JSON includes the Markdown and relative document paths. Local workspace paths, session identifiers and revision tokens are omitted. Import opens a canvas draft for review.

If the same document changes on disk and in Studio, reload and merge before saving. Changes to unrelated files are preserved. Saves stage all writes together and replace each file atomically. On an I/O error, the plugin attempts to roll back published changes. This does not guarantee recovery from a process or power failure.

## Logic gates

Condition boxes support eight gate types: **IF/ELSE, AND, OR, NOT, NAND, NOR, XOR, and XNOR**. Gate metadata controls connection labels, outgoing limits, and the Boolean contract exported to the current Session.

| Gate | Connection behavior | Boolean result |
| --- | --- | --- |
| **IF / ELSE** | One **Yes** and one **No** branch at most. | Selects exactly the branch matching the condition result. |
| **AND / NAND** | Multiple distinct targets; labels are automatic. | Evaluates all known operands, with NAND negating AND. |
| **OR / NOR** | Multiple distinct targets; labels are automatic. | Evaluates all known operands, with NOR negating OR. |
| **XOR / XNOR** | Multiple distinct targets; labels are automatic. | Evaluates parity, with XNOR negating XOR. |
| **NOT** | Exactly one automatically labeled outgoing arrow. | Negates its single input. |

Duplicate targets, duplicate Yes/No branches, excess IF/ELSE or NOT arrows, invalid aggregate input arity, unmarked cycles, and unknown box kinds are rejected with actionable validation messages. A retry loop is allowed only as an explicit feedback edge with a finite `maxIterations` and a non-empty `exitCondition`; feedback edges do not participate in one-pass Boolean evaluation or automatic Agent execution. Legacy true/false branches are normalized to IF/ELSE.

The `flow_evaluate` tool can deterministically evaluate gate state and activated targets from upstream step results. It does not run Agent steps or perform workflow side effects.

Gate predicates are deliberately small and deterministic: `truthy`, `falsy`, and `nonEmpty`. Do not put a natural-language rule such as `"the user confirmed"` in `predicate`. Add an upstream Agent step that outputs JSON Boolean `true` or `false`, then connect it to a condition with `predicate: "truthy"`.

```json
{
  "id": "confirmed",
  "kind": "condition",
  "data": { "label": "Confirmed?", "gateType": "ifElse", "predicate": "truthy" }
}
```

## RSI and benchmark gates

Every generated workflow ships with a built-in improvement rollout. The `WORKFLOW.md` structure block and step prompts carry:

- a **routing gate** at the entry — who reads the document, when to use it, what input/output to hand off, and which branch to take;
- a **benchmark gate** — concrete, verifiable hard gates that define "good"; completion needs evidence for every gate;
- an **RSI contract** — `benchmark`, `metric`, `loss`, and `target` (default `1 - pass rate`, target `0`; lower is better).

Domain-standard losses include `1 - pass rate`, `1 - accuracy/F1`, `1 - recall@k/Precision@k`, `1 - test pass rate`, `1 - nDCG@k/MRR`, and `1 - rubric pass rate`. The Session runs an invoked workflow once to completion and delivers that result; it never rewrites or reruns it to optimize inside the same invocation. After the run it calls `flow_rsi` once with the measured `loss`, boolean `passed`, and evidence. If the user says the result is not good enough, it calls `flow_rsi` with `action: "feedback"`, the user's feedback, and an optional loss (default `1`); feedback is stored as `source: "user_feedback"`, fails, and rejects a tested candidate:

- **recorded** — the run established or refreshed the accepted baseline; prepare one candidate for the next run;
- **promoted** — the candidate run beat the accepted baseline and is now the accepted version; prepare one candidate for the next run;
- **rollback** — the candidate failed, tied, or was worse than the baseline; the accepted baseline was restored automatically as a new revision; prepare one candidate for the next run.

After `flow_rsi` the Session Agent follows `nextCall` once to `flow_read(view="edit")` and saves a full rewrite via `flow_put(candidate=true)`. The candidate becomes active for the next invocation but is never executed in the current one: finish by delivering the result of the run just completed. On the next invocation the candidate is evaluated against the accepted baseline; if it passes when the baseline failed, or both pass with lower loss, it is promoted, otherwise the baseline snapshot is restored. Never append lessons or recompute RSI until optimal before delivering. Studio follows automatically with no Save or Apply click. New Sessions inherit the latest candidate or restore and its bounded history. Existing Session copies stay independent.

RSI history is stored per Session under `ui-state/rsi-<session>.json` with evaluations, the accepted baseline, and the pending candidate. When a new Session imports another Session's flow, it copies that flow's RSI state together with its version history, so a pending candidate can be promoted or rolled back in the new Session without affecting the original. Manual edits and restores start a fresh baseline; `action: "reset"` clears history. `flow_rsi` is a projection tool — DeepSeek Flow still does not execute workflow steps.

## Reviewed topology transactions

Adding or deleting boxes, gates, arrows, inputs, or outputs **in Studio** creates a local topology draft. Persisting that user-authored draft is an explicit transaction:

```text
Local validation → current Session Agent review → second validation → atomic revision save
```

- The reviewer is the live current Session Agent, not a detached background session.
- Markdown is immutable review context: topology review cannot silently rewrite document content.
- Stale or incomplete revisions are rejected so concurrent writers cannot lose state.
- Moving a box changes layout only and auto-saves without opening a topology transaction.
- While a topology draft is pending, logic validation stays disabled; single-document editing and optimization remain available.
- Deleted managed workflows and generated step directories move to trash; external custom document roots are never moved automatically.

Direct Session file edits use a separate trusted path:

```text
Session edits files → optional flow_finalize_canvas signal → deterministic validation → atomic save
```

The finalize control exists in Studio but is hidden and cannot be clicked through the normal UI. Studio records every user topology edit handler. If a topology difference appears without any such canvas event, it is treated as external/file-driven and the hidden action is pressed automatically. If deterministic validation fails, the draft is preserved and the normal **Apply changes** path remains available. This fallback means correctness does not depend solely on the Agent remembering the tool call.

## AI document assistant

Every AI action is started manually. DeepSeek Flow never runs validation or optimization behind your back.

| Action | Scope | What happens before files change |
| --- | --- | --- |
| **Logic validation** | All workflow documents and arrow relationships | The Agent returns clickable errors and warnings; no file is changed. |
| **Optimize current document** | The selected `WORKFLOW.md` or `STEP.md` only | A complete proposal appears in the preview. You must **Accept** or **Reject** it. |
The assistant uses an isolated Agent job and does not run the workflow. Model and reasoning-effort controls are available in the assistant menu.

Topology review is the exception: it deliberately uses the live current Session Agent because that Session owns the workflow context. Document validation and optimization continue to use isolated one-shot Agent jobs.

## Design boundaries

DeepSeek Flow deliberately does **not** provide:

- a workflow execution button or runtime;
- API-key, provider, or credential management;
- triggers, schedules, webhooks, or execution history;
- a replacement for normal Session interaction.

That boundary keeps the plugin focused: edit and validate in DeepSeek Flow, execute in the Session.

## Live step tracking

DeepSeek Flow projects the current Session's progress onto the flowchart without becoming a workflow runtime. When the Session calls `flow_progress`, Studio polls the per-session projection and:

- flashes and pulses the node whose status is `running`;
- shows `done` / `failed` / `skipped` badges on finished nodes;
- lights connections as their target steps are reached. The progress bar counts reported outcomes and offers **Focus current step**.
- keeps the final state visible until reset, a new run or a new revision. After 30 minutes of inactivity an unfinished run appears cancelled.

Open **RSI** to review the five most recent evaluations, including user feedback, loss, the accepted baseline and any next-run candidate.

Progress lives under the plugin's `ui-state/runs-<session>.json` file and persists across Studio reloads. It contains only step status, timestamps, and short notes: no conversation transcript, no workflow execution engine, and no execution history browser.

## Public Workflow Hub

The [DeepSeek Flow Hub](https://kanghelyu.org/deepseek-flow-hub/) is a public catalog of reviewed workflow packages for DeepSeek Flow. The plugin reads `index.json` from GitHub raw and falls back to the jsDelivr mirror when needed. Download statistics are published with the site at [stats.json](https://kanghelyu.org/deepseek-flow-hub/stats.json), refreshed every 30 minutes by the Hub's Pages workflow and never committed to the protected `main` branch.

- **Download counts, sorting and fuzzy search:** each card shows the workflow's cumulative download count, with the exact number in the detail view. The sort selector offers **Hot** (downloads, then newest), **Newest**, **Relevance** and **Name**. Search ignores case, accents and punctuation, matches every token against the workflow's name, id, tags, category, description, author and language, and tolerates prefixes, substrings, small typos and subsequences; typing switches to relevance ranking automatically and clearing returns to Hot unless you picked a sort. Counts are published in the Hub site's `stats.json` (the plugin reads the canonical site first, then raw and mirror fallbacks) and come from GitHub's cumulative release-asset download counter, so they only include downloads fetched through the counted release-asset path (the Hub site and plugin 0.12.0+); a workflow with no published statistics yet shows no number, while a measured zero is shown as `0`. Statistics are advisory and never block browsing or installing.
- **Embedded workspace view:** the toolbar's **Studio / Workflow Hub** switch swaps the current DeepSeek Flow view in place; no extra browser window or modal is opened. After the first visit the Hub stays mounted while Studio is shown, so the selected workflow, search, filters, active submission tab and unfinished publish form survive switching back and forth. Studio is hidden and its keyboard shortcuts are suspended while the Hub is open. The switch to Studio is disabled with a visible busy hint during an install or upload so a background result cannot be missed.
- **Browse and install:** choose a workflow and a release, review the description, license, size, checksum, compatibility warnings and README, then click **Install** or **Update**. A newer release is never installed automatically. Overwriting a locally changed workflow requires an explicit confirmation, and installing is blocked while the current flow has unsaved changes. A compatible installed copy becomes the active workflow in the current Session, joins the flow library, and can be copied to another Session.
- **Publish (opt-in):** **Publish** shows what will be uploaded and why. Nothing is uploaded unless the consent checkbox is ticked and the upload button is pressed. The plugin authenticates with an existing GitHub CLI login (`gh auth login`) or the `DEEPSEEK_FLOW_GITHUB_TOKEN` environment variable, then creates a branch and pull request in the public catalog. It does not store your GitHub token in workflow data. Workflow uploads must conform to the repository's `deepseek-flow-workflow/1` protocol; the same validator and review gates run locally and in the catalog CI.
- **License choice:** the publish form defaults to `MITNC-1.0` (MIT + NO CLAUDE). Authors may instead choose `MIT`, `Apache-2.0` or `CC-BY-4.0` for their own workflow. The declared license and its full text must be included in the package README before upload.
- **Review:** every pull request is checked by the catalog's CI workflow for protocol validity, checksum and size consistency, index integrity, licensing metadata and unsafe content. Maintainers review the workflow, its README and its provenance before merging. Merging is the publication event; no bot auto-merges submissions. You can follow open, merged or closed submissions under **My submissions**.
- **Privacy:** packages contain workflow documents and graph data, not conversation transcripts, workspace paths or credentials. Do not publish private prompts, customer data or secrets. Read the [contribution guide](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/CONTRIBUTING.md), [review policy](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/REVIEW_POLICY.md) and [protocol](https://github.com/kanghelyu/deepseek-flow-hub/blob/main/PROTOCOL.md).

## Local development

Clone the repository and link it into your Web profile:

```bash
git clone https://github.com/kanghelyu/dsh-deepseek-flow.git
cd dsh-deepseek-flow
dsh plugin --profile web add "link:$PWD"
```

Useful checks:

```bash
pnpm test
pnpm run build
pnpm run smoke
```

If an older local Harness installation is missing linked dependencies, stop `dsh web` before running:

```bash
bash scripts/ensure-deps.sh
```

After changing client code, rebuild and hard-refresh the browser. Host changes require restarting `dsh web`.

Run `pnpm check` for unit tests, a client build and a smoke test. For end-to-end coverage, run `pnpm test:harness` with a local `dsh` executable on PATH or set `DSH_CLI` to its path. On Windows, `DSH_DESKTOP` can point to `DeepSeek Harness.exe`. Use Playwright Chromium or set `DSH_BROWSER=msedge`. The test creates a temporary profile and uses a scripted local model adapter. It checks real tool calls, slash invocation, flow switching, progress, routing, retries, history, RSI, JSON round-trips, Session topology review and document assistance without an API key.

<details>
<summary>Repository layout</summary>

```text
deepseek-flow/
├── lib/                 Host code, topology transactions, gate semantics, and client bundle
├── src/client/          WebUI client source
├── skills/              Bundled DeepSeek Flow Agent Skill
├── scripts/             Build, dependency, screenshot, and smoke checks
├── test/                Contract and regression tests
├── examples/            Example Markdown workflow
└── docs/images/         README screenshots
```

</details>

Quality safeguards include automated contract and behavior tests covering graph conversion, bounded feedback loops, revision locking, document lifecycle, topology review, hidden finalization, Boolean semantics, connection validation, Agent jobs, JSON tool-argument normalization, and the generated client bundle. See [Code quality notes](CODE-QUALITY.md) and [QA report](QA-REPORT.md) for more detail.

## Troubleshooting

- **The tab does not appear:** verify the plugin with `dsh web --dump-config`, then restart the Web profile.
- **The UI looks stale:** rebuild with `pnpm run build`, restart when Host code changed, and hard-refresh the browser.
- **New `/api/dflow/*` endpoints return 404 and the history dropdown stays empty:** the Typert route table is snapshotted when the `dsh web` process starts. After a Host upgrade that adds remote methods (e.g. `allFlows`, `activate`), you must **fully restart the Web profile** — kill the process and start it again, not just a browser hard-refresh. Verify with `curl -X POST http://127.0.0.1:3080/api/dflow/allFlows -H 'Content-Type: application/json' -d '{"args":{}}'` (expect `200`).
- **AI actions report no provider:** select a working model in the Session or in the assistant menu.
- **Whole-workflow optimization is rejected:** one or more documents changed while the Agent was working, or the Agent did not return every required document. Retry from the latest files.
- **Apply changes is rejected:** for a retry, add a feedback edge with a finite `maxIterations` and non-empty `exitCondition`; otherwise fix the reported ordinary cycle, missing input, branch limit, or stale revision, then submit the complete topology again.
- **Apply changes appears after a Session file edit:** wait briefly for Studio's file-origin fallback, or ask the Agent to call `flow_finalize_canvas` with the workflow id and current revision.
- **The Skill tool returns an empty body:** update the plugin and restart `dsh web`; current releases bundle a valid `skills/deepseek-flow/SKILL.md` and register it after the `skills` service is ready.
- **Recovering a deleted workflow:** managed workspaces are kept under `deepseek-flow/trash/<date>/`; copy the directory back into `workspaces/` to restore the documents, then re-import the flow JSON with `flow_put`.
- **Workflow Hub is unavailable:** check your network connection to `raw.githubusercontent.com` and the jsDelivr mirror, then click **Refresh**. Installing still requires a release listed in the merged catalog index.
- **Publishing says GitHub sign-in is required:** run `gh auth login` on the machine hosting DeepSeek Harness, or set `DEEPSEEK_FLOW_GITHUB_TOKEN` (a fine-grained token with access to your fork and pull requests against the catalog), then restart the host so it inherits the variable. The plugin never asks for your GitHub password. If the catalog repository cannot be reached, check your access and try again.

## Uninstall

```bash
dsh plugin --profile web remove deepseek-flow
```

## License

[MITNC-1.0](./LICENSE) — the MIT + NO CLAUDE License (`LicenseRef-MITNC-1.0`). It grants MIT-style permissions to everyone except Anthropic and its affiliates and excludes Claude and Anthropic-operated automated systems from using the Work. This is a source-available license, not an OSI-approved open-source license. Copyright © 2026 kanghelyu.

Third-party components retain their own licenses; see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). Community project; not affiliated with DeepSeek.
