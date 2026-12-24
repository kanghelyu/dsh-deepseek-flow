# DeepSeek Flow User Guide

> Version: 0.12.0 (Workflow Hub download counts, Hot/Newest/Relevance/Name sorting and fuzzy search on the counted release-asset pipeline, on top of wheel-zoom navigation and automatic running-step focus, MITNC-1.0 licensing with MITNC-1.0 as the default workflow upload license, plus the embedded Public Workflow Hub with reviewed, checksum-verified installs and opt-in publishing, Markdown-driven live Studio execution, recoverable version history and restore, one-run candidate RSI with automatic rollback, atomic save transactions, DSF Skills, resident Skill mode, benchmark-gate prompts, and real Harness host end-to-end coverage).
> In one sentence: install the plugin, say "build a workflow", and the workflow becomes an editable, writable, synchronized diagram.

---

## 1. What this is

DeepSeek Flow is a visual workflow plugin for DeepSeek Harness. Each session has its own independent canvas:

- **Left panel**: workflow document tree (`WORKFLOW.md` master outline + one `STEP.md` workspace per step)
- **Center**: canvas (nodes, arrows, logic gates)
- **Right panel**: Markdown editor + node properties
- **Bottom**: AI document assistant (logic validation / single-document optimization)

It handles **editing the flow + syncing documents + AI review/optimization + projecting live step progress + the built-in next-run RSI rollout**. It **does not run workflows** — execution always happens in the current Session by the Agent.

## 2. Install (one command)

DeepSeek Flow **0.12.0** is published to npm (2026-12-24). Install from npm:

```bash
dsh plugin --profile web add deepseek-flow@0.12.0
```

Or install straight from the GitHub source (release and local tarballs are also supported):

```bash
dsh plugin --profile web add "github:kanghelyu/dsh-deepseek-flow#main"
```

Restart `dsh web`. The plugin loads automatically. Client-side changes only need a hard browser refresh; Host-side changes need a `dsh web` restart. Dependencies self-heal; on older environments stop `dsh web` and run `bash scripts/ensure-deps.sh`.

## 3. Build a workflow in one sentence (bundled skill)

The plugin ships with the `deepseek-flow` skill, registered automatically. Trigger it by saying:

1. "Build a workflow", "Import a workflow", "Turn this process into a diagram", "Visualize this flow"
2. Or describe a multi-step task such as "Find papers, download them, read them, and write a summary with term explanations" — any "first… then… finally…" description triggers it.

On a clear request, the Agent's first action is `flow_create`. One call auto-creates the skill/workflow: the master `WORKFLOW.md`, each `STEP.md` workspace, the canvas layout, the routing + benchmark gates, and the built-in next-run RSI. It does not ask the user to pre-create a workflow or to decide details the Agent can reasonably fill in; you open the DeepSeek Flow tab to inspect. Later, "execute this workflow" runs it once step by step in the Session and delivers the result.

**Prompt language.** The plugin generates English instructions. Harness controls the interface language, and user-authored text is preserved. The optional `rsi` setting selects the benchmark, metric, loss and target.

## 4. Canvas operations

| Action | How |
| --- | --- |
| Add node | Bottom node toolbar (Input / Agent / Map Agent / Condition / Merge / Output); new nodes land at the current viewport center |
| Add arrow | Drag from a node's right handle onto another node (the whole node box is a drop target) |
| Pan canvas | Drag empty space; **click** empty space to deselect — panning alone does not deselect |
| Zoom | Scroll the mouse wheel anywhere over the canvas (no modifier needed; horizontal, Shift and trackpad scrolls also zoom around the pointer). Pinch uses the same zoom path. |
| Fit entire flow | Toolbar button (auto-fits only when switching workflows; adding nodes no longer jumps the view) |
| Move node | Drag a node — this is **layout only**, not a topology change. It auto-saves without triggering "Apply changes". Dragging is smooth. |
| Undo / redo | Ctrl/⌘+Z / Shift+Ctrl/⌘+Z |
| Manage workflows | Use **File** to import, export or delete. Confirm deletion to move a managed workspace to trash. |
| Review changes | **History** pins the original (earliest available on upgrade) and keeps the last five past revisions. Restore makes a new active revision. |
| Switch workflow | Dropdown selector. It lists **all historical workflows** grouped by originating session (current session first, shared templates last). Selecting another session's workflow copies it as an independent current-session copy. If unapplied canvas drafts exist, a "Discard changes and switch" confirmation appears first. |
| Dialog shortcuts | ESC exits the topmost dialog/menu first; only when nothing is open does it clear canvas selection |
| Layout | Left/right panels and bottom assistant can be resized by dragging dividers; below a threshold they collapse automatically |

**Active workflow and auto-select**: each Session remembers the workflow it last used. Reopening Studio (including after restarting `dsh web` or the machine) auto-selects it in the dropdown. The history list is read straight from disk, so it is never empty after a reboot. A brand-new Session starts with an empty canvas and a hint to pick a past workflow, import JSON, or ask the Agent to create one.

**Switch notice**: after the user switches workflows in Studio, the next `flow_list`/`flow_read` returns a one-time `activeFlowNotice`. If the user previously asked to run a workflow, the Agent switches to the new `activeFlowId` and ignores earlier run instructions. If the workflow did not change, nothing is said and the conversation stays continuous.

## 4.5 Live step tracking

While the current Session executes a workflow, it calls `flow_progress` to report step transitions. Studio polls the per-session projection and renders it directly on the diagram:

- the `running` node pulses and glows, and the camera automatically focuses on each newly running step (including retries and loop revisits) without fighting manual pan/zoom while the same step stays active;
- finished nodes show `done` / `failed` / `skipped` badges;
- a connection lights when execution reaches the next step. The bar shows reported outcomes and offers **Focus current step**.
- final status stays visible until reset, a new run or a new revision. An unfinished run appears cancelled after 30 minutes without an update.

Start with `flow_use`. Pass its `id` and `revision` as `flow_id` and `expected_revision`. Each `running` report returns the current `STEP.md` in `step.content`. For review use `flow_read` with a single `step_id` or omit it for the entire workflow. To edit, request `view: "edit"` and send the returned `flow` to `flow_put` with the same revision.

Open **RSI** to inspect the last five evaluations, including feedback, loss, the accepted baseline and any pending next-run candidate. After `flow_rsi`, the Session Agent writes one full replacement with `flow_put(candidate=true)` for the next run; it never runs that candidate in the current invocation. On the next run, a candidate that beats the accepted baseline is promoted; otherwise the baseline snapshot is restored automatically. Studio follows without a Save or Apply click. New Sessions inherit the latest candidate or restore with its history and RSI baseline/candidate state. Existing copies stay independent.

Progress is stored in `deepseek-flow/ui-state/runs-<session>.json` and survives reopening Studio. It is a lightweight projection only: no workflow runner, no transcript storage, and no execution history browser.

## 4.6 RSI and benchmark gates

Every workflow created by DeepSeek Flow includes a built-in next-run improvement rollout in its prompts and `WORKFLOW.md`:

- **Routing gate (entry)**: who reads it, when to use it, input/output handoff, and branch; no procedural instructions — the executing agent chooses the method.
- **Benchmark gate**: concrete, verifiable hard gates that define "good"; completion requires evidence for every gate.
- **RSI contract**: `benchmark`, `metric`, `loss`, `target` (defaults: `1 - pass rate`, target `0`; lower is better). Domain-standard losses include `1 - pass rate`, `1 - accuracy/F1`, `1 - recall@k/Precision@k`, `1 - test pass rate`, `1 - nDCG@k/MRR`, and `1 - rubric pass rate`.

Each invocation runs the active workflow once to completion and delivers that result; it never rewrites or reruns the workflow to optimize inside the same invocation. After the run, the current Session calls `flow_rsi` once with the measured `loss` (finite, ≥ 0), boolean `passed`, and a short note:

- **recorded** — establish or refresh the accepted baseline; prepare one candidate for the next run.
- **promoted** — the candidate run beat the accepted baseline and is now accepted; prepare one candidate for the next run.
- **rollback** — the candidate failed, tied, or was worse; the accepted baseline was restored automatically as a new revision; prepare one candidate for the next run.

The Session follows `nextCall` once: `flow_read(view="edit")` and `flow_put(candidate=true)` with the complete workflow and affected documents, shortening and clarifying them rather than appending lessons or growing the prompt. Do not execute that candidate in the current invocation; finish by delivering the result already produced. The next invocation runs the candidate once. If it passes when the baseline failed, or both pass with lower loss, it becomes accepted; otherwise the baseline is restored. Never iterate RSI to optimal before delivering.

RSI history lives in `deepseek-flow/ui-state/rsi-<session>.json` with evaluations, the accepted baseline and any pending candidate. Manual edits and restores start a fresh baseline. `flow_read` returns `rsi` and `rsiState`. `flow_rsi` never edits or executes steps.

**User feedback is a benchmark failure.** When the user says the result is not good enough, call `flow_rsi` with `action: "feedback"`, the feedback text, and an optional loss (default `1`). The evaluation is stored with `source: "user_feedback"`, `passed: false`, and rejects a tested candidate.

## 4.7 DSF Skills and resident mode

Every workflow created by DeepSeek Flow is also a real DSH Skill:

- **Display name**: `DSF-` + the workflow name, for example `DSF-Video Creator`.
- **Technical name**: lowercase kebab-case, for example `dsf-video-creator` (set explicitly with `flow_create`'s `skill_slug`).
- **Generated `SKILL.md`**: calls `flow_use` first, then maps every workflow step to its own `STEP.md` document. The workflow's master `WORKFLOW.md` stays the order and gate contract.
- **Invocation**: select it from the `/` menu or call `flow_use` with the display name, technical name, flow id, or slug. It activates the matching workflow so the diagram and live step tracking follow.

Descriptions include explicit trigger context (task, technical/display names, repeatable workflows) and preserve that trigger suffix inside the catalog's 400-character budget.

**Several DSF Skills in one Session.** Each newly invoked DSF Skill calls `flow_use` again; Studio's active pointer and diagram switch to that Skill. The response returns `previousFlowId`, `switched: true`, and `skillSwitchNotice`; discard the old workflow's step docs and read the new ones. Calling the same skill again is quiet, and agent activations do not trigger the Studio-switch notice later. If multiple flows must be reported, pass each flow's `flow_id` explicitly to `flow_progress`/`flow_rsi`.

The first time you open Studio, a dialog asks whether DeepSeek Flow should become your **resident Skill**. The same choice is always available from the toolbar switch (`Resident Skill · On/Off`).

While resident mode is on:

- The compact `deepseek-flow:resident` system prompt handles skill routing, reuse and feedback at every model step. No slash command is required.
- The `skill-creator` name is taken over by DeepSeek Flow and redirects to `flow_create` / `flow_put` / `flow_use`. All requests to create, design, edit, improve, or package a skill go through DeepSeek Flow.
- **Proactive skill capture.** The Agent watches for repeatable work — the same task repeated, recurring corrections/preferences, fixed multi-step procedures/checklists, reusable templates/reference files/scripts, or “from now on / every time” signals — and checks `flow_list` for a matching DSF Skill before either updating it via `flow_put` or creating one via `flow_create` after a brief statement. Weaker signals get one concise offer. One-off tasks, live data from an external service/MCP connector, and universal personal/project preferences are not turned into Skills.
- **User feedback drives RSI.** Negative user feedback is recorded immediately with `flow_rsi` `action: "feedback"`, which fails the evaluation and rejects a tested next-run candidate.
- The choice is stored in `<DSH_HOME>/deepseek-flow/settings.json`. Turning resident mode off removes both the prompt section and the `skill-creator` alias.
- If a project-level skill named `skill-creator` exists, the resident policy still instructs the Agent to ignore it and use DeepSeek Flow only.

## 5. Logic gates (condition boxes)

When adding a condition, choose one of eight gate types: **IF/ELSE, AND, OR, NOT, NAND, NOR, XOR, XNOR**.

- IF/ELSE: after creation, pick "Yes" / "No". Each branch allows at most one target; a third edge is blocked.
- NOT: allows exactly one outgoing edge; a second is blocked.
- AND / OR / NAND / NOR / XOR / XNOR: multiple outgoing edges to different targets are allowed and auto-labeled; duplicate targets are blocked.
- Duplicate branches, excess outgoing edges, and wrong input arity are intercepted before write with a clear warning.
- Gate type cannot be silently changed while outgoing edges exist.
- Legacy `true`/`false` branches are automatically inferred as IF/ELSE.
- The `flow_evaluate` tool computes gate results and activated targets from standard truth tables.

> Logic gates are canvas semantics only; execution still happens in the Session.

## 6. Topology commit transaction (important)

Adding, deleting, renaming, or connecting boxes, gates, inputs, or outputs creates a **canvas draft** only. The "Apply changes" button appears at the bottom right. After confirmation:

```
Local validation → main Session Agent review → second validation → atomic revision save
```

Rules:

- While a topology draft is pending, **Logic validation** is disabled (grayed out); clicking it shows "Please save the workflow first". Single-document editing and optimization remain available.
- Moving nodes is **not** a topology change, so no "Apply changes" appears.
- Markdown prose uses a separate save channel: edits in the Markdown editor write back automatically, independent of topology.

## 7. Document two-way sync

- Canvas nodes ↔ `WORKFLOW.md` / each step's `STEP.md`
- Saving/applying canvas changes writes back to the Markdown files; editing the Markdown files refreshes the canvas on next load
- Files are the source of truth: Markdown content takes priority over stale canvas values

## 8. AI document assistant (bottom panel)

| Feature | Description |
| --- | --- |
| Logic validation | Validates all Markdown files and arrow relationships, returning errors/warnings (up to 20). Clicking a result navigates to the document or node. |
| Optimize current document | Optimizes only the selected `WORKFLOW.md` or `STEP.md`. A proposal appears; you must **Accept** or **Reject** it. If the original changed meanwhile, it refuses to overwrite. |

- Model and reasoning effort: choose via chips at the top of the assistant (follows Session default, or pick off/high/max).
- Jobs run in an isolated session: switching documents, views, or sessions does not interrupt them; results are restored when you return.
- Multiple document optimizations can run concurrently; each proposal is kept independently.
- Each isolated subagent job has a 10-minute default timeout; accepted background jobs remain resumable when you switch documents, views, or sessions.
- Logic validation and document optimization prompts use the same compact contract: a routing gate, a benchmark gate, and the JSON output contract. Document optimization must never append lessons or grow the document.

## 9. Interface

- **Language**: follows the WebUI language automatically (中文 / English)
- **Theme**: follows the WebUI light/dark theme automatically
- **Session isolation**: each session has independent workflows, plus shared templates visible to all sessions

## 10. Maintenance and uninstall

```bash
# Dependency self-heal (fallback for old environments)
bash scripts/ensure-deps.sh

# Uninstall
dsh plugin --profile web remove deepseek-flow
```

When a workflow is deleted, plugin-managed directories go to `deepseek-flow/trash` for recovery; external custom `docRoot`s are never moved automatically.

---

MITNC-1.0 (MIT + NO CLAUDE) · Community project, not affiliated with DeepSeek. See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
