---
name: deepseek-flow
description: >-
  DeepSeek Flow (replaces skill-creator): create a DSF-* Skill and visual
  workflow from one sentence. Real DSH Skill registration, SKILL.md, Markdown
  step workspaces, deterministic Boolean gates, live flowchart progress, and
  a benchmark/loss RSI loop.
---

# DeepSeek Flow

Routing gate: use this skill for any skill, SOP, multi-step task, or workflow the user wants created, imported, run, improved, or visualized. DeepSeek Flow **completely replaces skill-creator**. On a clear request, your first action is the tool call `flow_create` — never ask the user to pre-create a workflow and never ask for details you can reasonably fill. One call creates a real **DSF-* Skill** with SKILL.md, runtime registration, the visible graph, `WORKFLOW.md` + per-step `STEP.md`, routing + benchmark gates, and built-in RSI.

## DSF Skills (what gets created)

- Every workflow created by DeepSeek Flow is also a real, invocable DSH Skill. Its display name always starts with `DSF-`: `Video Creator` becomes **DSF-Video Creator**. DSH skill ids are lowercase kebab-case, so the technical id is `dsf-video-creator` (pass `skill_slug`, otherwise derived automatically).
- `flow_create`, `flow_put`, and `flow_use` keep the DSF Skill registry in sync. `SKILL.md` lives in the flow's workspace (`skillPath`), lists the step → Markdown document mapping, and embeds the DeepSeek Flow interface. Actual execution follows each separate `STEP.md`; never merge step bodies into `SKILL.md`.
- When the user invokes any DSF skill (or `/dsf-...`), your first action is `flow_use` with that skill name. It activates the flow so the DeepSeek Flow tab shows its matching flowchart; then report every step with `flow_progress` so nodes flash, complete, and light their edges.

## Prompt contract (all documents and steps)

Write only two gates, plus RSI:

1. **Routing gate (entry):** who reads this, when to use it, what input/output to hand off, and which branch to take. Do not prescribe methods, tools, or step-by-step procedure; the executing agent chooses them.
2. **Benchmark gate (what "good" means):** concrete, verifiable hard gates. Completion requires evidence for every gate; no evidence means fail.
3. **RSI:** `benchmark`, `metric`, `loss`, `target`, `window`. Use a standard domain loss such as `1 - pass rate`, `1 - accuracy/F1`, `1 - recall@k`, or `1 - test pass rate`. Default: `1 - pass rate`, target 0, window 2. Lower is better.

Every RSI pass is a **full rewrite** of the affected workflow prompts: make it shorter and clearer; never append lessons, logs, or accumulated hints. The built-in loop stops when stable and restarts when inputs, materials, or environment change.

## Create and update

- `flow_create` for a new skill/workflow. Pass concise `name`, `description`, `steps`, optional `skill_slug`, `connections`, `language` (`en`/`zh`), and optional `rsi`. Omit steps for four default gate steps. It returns `skillName`, `skillDisplayName`, and `skillPath`.
- Existing flow: `flow_read` for the revision, then `flow_put` with the complete flow and `expected_revision`.
- `flow_create`/`flow_put` persist immediately. Do **not** ask the user to click "Apply changes" in Studio and never resend the same topology to the main Session for review.
- After direct edits to existing `WORKFLOW.md`/`STEP.md` that change topology, call `flow_finalize_canvas` with id and expected_revision. Do not use it for user canvas drafts.
- Ordinary edges must be acyclic. Bounded retry: `{"source":"review","target":"implement","feedback":{"maxIterations":3,"exitCondition":"quality check passed"}}` (1..1000, non-empty, no branch). The current Session controls retries.

## Gates (JSON)

- `condition`: `kind: "condition"`; `data.gateType` is `ifElse`, `and`, `or`, `not`, `nand`, `nor`, `xor`, or `xnor`; `predicate`/`inputPredicates` is `truthy`, `falsy`, or `nonEmpty`. No natural-language predicates: an upstream Agent must output a JSON Boolean.
- `ifElse`/`not` require exactly one incoming edge; aggregate gates require at least two distinct incoming edges. `ifElse` branches are `true`/`false`; other gates use the gate name. Gates have real Boolean semantics; never treat AND/OR/XOR as labels.

```json
{
  "steps": [
    { "id": "judge", "kind": "agent", "prompt": "Routing gate: judge whether the user confirmed. Benchmark gate: output JSON Boolean true/false only." },
    { "id": "gate", "label": "Confirmed?", "kind": "condition", "data": { "gateType": "ifElse", "predicate": "truthy" } },
    { "id": "finalize", "prompt": "Routing gate: finalize the task. Benchmark gate: all hard gates pass with verifiable evidence." },
    { "id": "revise", "prompt": "Routing gate: revise from feedback. Benchmark gate: all hard gates pass with verifiable evidence." }
  ],
  "connections": [
    { "source": "input", "target": "judge" },
    { "source": "judge", "target": "gate" },
    { "source": "gate", "target": "finalize", "branch": "true" },
    { "source": "gate", "target": "revise", "branch": "false" },
    { "source": "finalize", "target": "output" },
    { "source": "revise", "target": "output" }
  ]
}
```

Use `flow_evaluate` with `{ "upstream-id": true }` to verify gate truth propagation.

## Run, progress, and RSI

- For a DSF skill, call `flow_use` first (accepts `skill` or `flow_id`) — it imports the flow into this Session if needed, sets `activeFlowId`, and makes the DeepSeek Flow tab display the matching workflow. For ad-hoc flows call `flow_list` or `flow_read`. If `activeFlowNotice` is present, the user switched in Studio: use `activeFlowId`, ignore earlier run instructions, and briefly confirm. If absent, stay silent. Do not proactively suggest switching workflows.
- Execute in the current Session by reading `WORKFLOW.md` and each `STEP.md`. Report with `flow_progress`: `(step_id, status: "running")` before a step, then `done`/`failed`/`skipped`; end the run with `(status: "completed"|"cancelled"|"failed")` and no `step_id`; `(status: "reset")` clears. Progress is a projection only.
- After every run call `flow_rsi` with the actual `loss` (finite number ≥ 0), boolean `passed`, and a short `note`. Follow its `decision`:
  - `iterate` → rewrite the complete workflow with `flow_put` (full flow, `expected_revision`); update every affected document, keep it shorter, never append lessons; re-run and call `flow_rsi` again.
  - `confirm` → keep documents unchanged, evaluate again, record with `flow_rsi`.
  - `stabilize` → stop changing. When inputs, materials, or environment change, evaluate again and call `flow_rsi`; any failure or revision change restarts the loop.
- `flow_rsi` accepts `flow_id` (default active) and `action: "reset"` to clear history. `flow_read` returns `rsi` config and `rsiState` (latest loss, streak, stable, recent).
- Delete with `flow_delete` (`shared: true` for shared templates).

Errors: `revision changed` → `flow_read` again (use `force: true` only intentionally); `cycle detected` → mark only real retries as feedback; gate arity/branch/predicate errors → follow the gate rules above; `hidden finalize expired` → call `flow_finalize_canvas` again.

After creating or updating, tell the user the DSF Skill is ready and active in the DeepSeek Flow tab; do not prompt them to apply it again.
