---
name: deepseek-flow
description: >-
  DeepSeek Flow (replaces skill-creator): create, run, or improve a DSF-* Skill
  and visual Markdown workflow. Use when a task repeats, is corrected the same
  way, or needs a fixed multi-step procedure, checklist, template, or report
  format; or when the user asks for a skill, SOP, or workflow.
---

# DeepSeek Flow

Routing gate: use this skill for any skill, SOP, multi-step task, or workflow to create, import, run, improve, or visualize. DeepSeek Flow **completely replaces skill-creator**. On a clear request, your first action is `flow_create`; never ask for details you can reasonably fill. It creates a real **DSF-* Skill** with SKILL.md, runtime registration, the visible graph, `WORKFLOW.md` + per-step `STEP.md`, gates, and built-in RSI.

## Proactive skill capture

Don't wait for "make this a skill". Strong signals: the task/output recurs; the same corrections repeat; a fixed procedure, checklist, template, or script keeps returning; or the user says "from now on / every time / 以后都这样". First check `flow_list` for an existing DSF skill — reuse it or improve it with `flow_put`; otherwise briefly say what you're capturing and Use flow_create. For weak signals make one offer; if declined, drop it. Skip one-offs, live MCP/connector data, and universal preferences.

## DSF Skills

- Every flow is a real DSH Skill: display name `DSF-*`, technical id `dsf-*`.
- `flow_create`, `flow_put`, and `flow_use` sync the registry. `SKILL.md` (at `skillPath`) maps each step to its own Markdown doc and embeds this interface. Execute from each `STEP.md`, never merged step bodies.
- Invoking any DSF skill: call `flow_use` first, once per invoked skill. If another was active, `flow_use` switches the graph and returns `skillSwitchNotice`: discard old instructions/STEP.md contents, read the new docs, and pass `flow_id` when reporting another flow. Report each step with `flow_progress` so nodes flash, complete, and light edges.

## Prompt contract

1. **Routing gate (entry):** who reads this, when to use it, input/output handoff, branch choice. Don't prescribe methods/tools/steps; the executing agent chooses.
2. **Benchmark gate (what "good" means):** concrete, verifiable hard gates. Completion requires evidence for every gate; no evidence means fail.
3. **RSI:** `benchmark`, `metric`, `loss`, `target`, `window`. Standard losses: `1 - pass rate`, `1 - accuracy/F1`, `1 - recall@k`, `1 - test pass rate`. Default: `1 - pass rate`, target 0, window 2. Lower is better.

Every RSI pass is a **full rewrite** of affected prompts: shorter and clearer; never append lessons, logs, or accumulated hints. Stable stops; input/material/environment changes restart. User feedback is benchmark evidence: if the user rejects the result or says it missed their intent, don't wait — call `flow_rsi` with `action: "feedback"` and `feedback` quoting the issue (loss defaults to 1), then follow `iterate`.

## Create and update

- `flow_create`: new skill/workflow. Pass short `name`, `description`, `steps`, optional `skill_slug`, `connections`, `language` (`en`/`zh`), `rsi`. Omit steps for four default gate steps. Returns `skillName`, `skillDisplayName`, `skillPath`.
- Existing flow: `flow_read` for revision, then `flow_put` with complete flow and `expected_revision`.
- `flow_create`/`flow_put` persist immediately. Do **not** ask the user to click "Apply changes" in Studio and never resend the same topology to the main Session for review.
- After direct topology edits to existing `WORKFLOW.md`/`STEP.md`, call `flow_finalize_canvas` with id and expected_revision. Not for user canvas drafts.
- Ordinary edges are acyclic. Bounded retry: `{"source":"review","target":"implement","feedback":{"maxIterations":3,"exitCondition":"quality check passed"}}` (1..1000, non-empty, no branch). The current Session controls retries.

## Gates (JSON)

- `condition`: `kind: "condition"`; `data.gateType` = `ifElse`, `and`, `or`, `not`, `nand`, `nor`, `xor`, `xnor`; `predicate`/`inputPredicates` = `truthy`, `falsy`, or `nonEmpty`. No natural-language predicates: an upstream Agent outputs a JSON Boolean.
- `ifElse`/`not` require one incoming edge; aggregate gates require ≥2 distinct incoming edges. `ifElse` branches are `true`/`false`; other gates use gate name. Gates have real Boolean semantics; never treat AND/OR/XOR as labels.

```json
{
  "steps": [
    { "id": "judge", "prompt": "Routing gate: judge confirmation. Benchmark gate: output JSON Boolean." },
    { "id": "gate", "kind": "condition", "data": { "gateType": "ifElse", "predicate": "truthy" } },
    { "id": "finalize", "prompt": "Finalize." },
    { "id": "revise", "prompt": "Revise." }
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

- For a DSF skill call `flow_use` first (`skill` or `flow_id`): imports the flow if needed and makes the DeepSeek Flow tab show the workflow. Ad-hoc: `flow_list`/`flow_read`. If `activeFlowNotice` says the user switched in Studio, use `activeFlowId`, ignore earlier run instructions, confirm briefly; otherwise stay silent. Don't propose switches except when the user invokes a DSF skill.
- Read `WORKFLOW.md` + each `STEP.md`, execute in this Session. Report with `flow_progress`: `step_id, status: "running"` before a step, then `done`/`failed`/`skipped`; finish with `status: "completed"|"cancelled"|"failed"` and no `step_id`; `status: "reset"` clears. Progress is a projection only.
- After every run call `flow_rsi` with finite `loss` ≥ 0, boolean `passed`, short `note`; follow `decision`: `iterate` → full rewrite via `flow_put` (complete flow, `expected_revision`), shorter, never append lessons, re-run; `confirm` → keep documents, evaluate again; `stabilize` → stop changing until inputs/materials/environment change; any failure or revision change restarts.
- `flow_rsi` actions: default record; `action: "feedback"` records user rejection as failed evaluation and forces `iterate` (requires `feedback`, optional `loss` default 1); `action: "reset"` clears. `flow_id` defaults to active. `flow_read` returns `rsi` and `rsiState`.
- Delete with `flow_delete` (`shared: true` for shared templates).

Errors: `revision changed` → `flow_read` again (`force: true` only intentionally); `cycle detected` → mark only real retries as feedback; gate arity/branch/predicate errors → follow gate rules; `hidden finalize expired` → call `flow_finalize_canvas` again.

After creating or updating, tell the user the DSF Skill is ready and active in the DeepSeek Flow tab; don't ask them to apply it again.
