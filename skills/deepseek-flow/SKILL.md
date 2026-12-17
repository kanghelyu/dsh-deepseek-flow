---
name: deepseek-flow
description: >-
  Design, import, edit, run or review a reusable DSF skill, SOP or visual
  Markdown workflow in DeepSeek Harness. Use for explicit workflow requests
  and recurring procedures with consistent inputs, outputs and checks.
---

# DeepSeek Flow

## Routing gate

- **Run** a named DSF skill with `flow_use` first, once per invocation. Use its exact technical name or flow ID. On `skillSwitchNotice` discard previous instructions and step documents. On `activeFlowNotice` follow the user's new Studio selection. Never combine two flows' instructions.
- **Capture** repeated tasks, recurring corrections, fixed checklists, templates or reusable scripts. Check `flow_list` across sessions first. Reuse or update a match. For a clear new procedure, briefly explain what you are saving and call `flow_create`. Offer once for weak signals and respect a refusal. Skip unsolicited capture of one-offs, live connector data and general preferences.
- **Author** in English. Specify the trigger and deliverable in `description`. Give each step an ID, label, routing gate (inputs, handoff and branch) and benchmark gate (observable checks). Keep mandatory constraints and output formats. Leave implementation choices open.
- **Edit** with `flow_read(id, view="edit")` and `flow_put(flow, expected_revision)`. On conflict reload and merge. Both create and put save immediately. Do **not** ask the user to click "Apply changes" in Studio. After direct edits to existing Markdown files use `flow_finalize_canvas`. Never finalize a user's pending canvas draft.

## Execution

Read WORKFLOW.md from `flow_use`. The Session executes the graph once to completion and delivers the result; never rewrite or rerun it to optimize inside the same invocation. Pass the returned `revision` as `expected_revision`. Use the returned `id` as `flow_id` for `flow_progress` and `flow_rsi`, and as `id` for `flow_read` and `flow_evaluate`. For each reached node call `flow_progress(step_id, status="running")` and follow only the returned `step.content` from STEP.md. Report `done`, `failed` or `skipped` with evidence. Finish with `completed`, `failed` or `cancelled` without a step ID.

Use `flow_evaluate` with upstream results keyed by ID. A judgment step must emit a JSON Boolean. Conditions use `data.gateType` and `predicate` or `inputPredicates` (truthy, falsy, nonEmpty).

- IF/ELSE and NOT take one input. For `{"gateType": "ifElse", "predicate": "truthy"}` use outgoing `"branch": "true"` and `"branch": "false"`.
- and, or, nand, nor, xor, xnor take at least two distinct inputs. Non-IF gates use their gate name as branch. False still propagates to downstream gates.
- Ordinary edges are acyclic. A retry edge has no branch. Check `feedback.exitCondition` before each retry and stop at `feedback.maxIterations` (1–1000). Report exhaustion.

## Benchmark gate

Run the invoked workflow once to completion and deliver its result; never rewrite or rerun it to optimize inside the same invocation. After the run call `flow_rsi` once with finite nonnegative loss, boolean passed and brief evidence. Missing evidence fails. Default loss is 1 - pass rate, target 0. If the user rejects the result, immediately record `action: "feedback"` with their issue against the relevant flow.

RSI prepares the NEXT run rather than looping through improvements in this one:

- After `flow_rsi`, follow `nextCall` once to prepare a full rewrite as the next-run candidate: `flow_read(id, view="edit", expected_revision)`, then `flow_put(flow, expected_revision, candidate=true)` with the complete workflow and affected documents, and never append lessons or grow the prompt; make the rewrite shorter and clearer. Do not run the candidate now—finish and report the result already delivered.
- On the next invocation the candidate is the active workflow and runs once. Its evaluation is compared with the accepted baseline: if it passes when the baseline failed, or both pass with lower loss, it becomes the accepted version. If it is worse or equal, fails, or is rejected by user feedback, the accepted baseline is restored automatically as a new revision.
- The result of the run just completed is always delivered; do not wait for RSI or iterate until optimal. `flow_rsi` returns `recorded`, `promoted` or `rollback`; prepare one candidate for the next run after it. Manual edits and restores start a fresh baseline; `action: "reset"` clears history.
