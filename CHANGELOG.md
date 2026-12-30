# Changelog

All notable changes to DeepSeek Flow are documented in this file.

## [0.12.2] - 2026-12-30

### Fixed

- **Agent assistant JSON with reasoning blocks.** The one-shot Agent assistant now ignores `reasoning` content blocks when collecting visible response text. DSH can return the complete assistant message including hidden reasoning that contains draft JSON; only visible text blocks are treated as the structured answer, so draft reasoning cannot interfere with JSON parsing.

### Tests

- Added a regression test and a harness fixture case where a reasoning block containing draft JSON appears before the visible final JSON. `npm run check`: **222/222 tests pass**, build succeeds (client build revision `8aec9a370a42`), client smoke passes.

## [0.12.1] - 2026-12-26

### Fixed

- **Agent assistant compatibility with DSH providers.** One-shot assistant calls now send `agentOptions` only when the selected subagent provider advertises `capabilities.agentOptions === true`. This avoids rejection by out-of-process providers that cannot consume a model override while preserving the existing override for providers that support it.
- **Final-output-only subagent providers.** Final-output-only results are normalized correctly instead of assuming an incremental text event is always present.

### Tests

- Added regression coverage for unsupported and supported `agentOptions` paths, provider capability checks, and final-output-only logic/optimize responses. The mixed-environment harness E2E now prefers the verified explicit CLI and runs against both installed candidate releases.

## [0.12.0] - 2026-12-23

### Added

- **Download counts in the Workflow Hub.** The catalog now publishes a `stats.json` overlay at [the Hub site](https://kanghelyu.org/deepseek-flow-hub/stats.json), built from GitHub's cumulative release-asset download counts. The Hub merges those counts into every workflow entry (`downloads`), shows a compact counter on each card and the exact total in the detail view. A workflow with no published statistics yet shows no number; a measured zero is shown as `0`. Statistics are strictly advisory: a missing, slow or malformed `stats.json` never blocks browsing or installing.
- **Counted installs and previews.** For the official catalog the plugin now fetches the workflow bundle from its release asset first, so installing or previewing a release increments the count GitHub reports for that release; if the asset is unavailable it falls back to the raw/jsDelivr copy of the same checksum-verified bytes. Counts accumulate over time and only cover downloads made through the counted release-asset path (the Hub site always uses it; plugin versions before 0.12.0 fetched the raw copy and are not counted).
- **Sorting and fuzzy search.** The Hub toolbar gains a sort selector — **Hot** (default: downloads, then newest, then name), **Newest**, **Relevance** and **Name** — plus a fuzzy search that ignores case, accents and punctuation, matches every token across name, id, tags, category, description, author and language, and tolerates prefixes, substrings, small typos and subsequences. Typing switches to relevance ranking automatically and clearing returns to Hot unless the user picked a sort; the category filter still scopes the result list.
- **Release pipeline and public site.** The Hub repository publishes counted `catalog-bundles` release assets; its Pages workflow folds GitHub's cumulative asset counters into `stats.json` every 30 minutes and deploys it with the site at https://kanghelyu.org/deepseek-flow-hub/ (a build artifact, never committed to the protected `main` branch). The public site now ships the same search/sort logic and download counters as the plugin and reads its same-origin `stats.json` first.

### Tests

- Added unit coverage for stats validation/merging, release-asset URLs and counted-install fallbacks, search ranking and sort semantics, copy and UI state; the Hub UI smoke suite now exercises sorting, fuzzy search and download badges.

### Documentation (post-release, 2026-12-24)

- **Published to npm.** `deepseek-flow@0.12.0` is now available on npm. The Quick start in both READMEs and both user guides replaces the former "do not install from npm" warning with the verified npm command, `dsh plugin --profile web add deepseek-flow@0.12.0`; GitHub source and release/local tarballs remain supported. The npm registry's bundled README for `0.12.0` is the release-time snapshot and does not include this post-release documentation update.

## [0.11.4] - 2026-12-21

### Fixed

- **Long-loop auto-focus stability.** The running-step camera token now uses the active visit's `startedAt` instead of counting entries in the bounded run history. A workflow that revisits the same step after more than 40 history events (for example a long feedback loop) still re-focuses on every new visit, while running heartbeats keep the current camera stable. This is a small refinement of the 0.11.3 wheel-zoom and live auto-focus release.

## [0.11.3] - 2026-12-21

### Changed

- **Mouse wheel always zooms.** Scrolling anywhere over the canvas now zooms around the pointer without a modifier key. Horizontal, Shift and trackpad wheel deltas use the dominant axis and line/page deltas are normalized; the zoom is clamped to 10%–250%. Wheel gestures never pan or scroll the page. Panning remains available by dragging empty canvas space.
- **Running-step auto-focus.** When a live run reports a newly running step, Studio animates the camera to center that node at a readable zoom. It follows retries and loop revisits, re-focuses after panel/layout changes, and yields to manual pan/zoom while the same visit stays active. Finished runs and the embedded Hub do not pull the camera.
- **Regression coverage and documentation.** Added a headless-Edge camera suite covering pointer-anchored wheel zoom, horizontal and line-mode wheels, zoom clamps, page-scroll prevention, empty-space drag panning and `focusNode`; updated the guides for wheel zoom and live-step focus.

## [0.11.2] - 2026-12-21

### Changed

- **Workflow Hub is embedded in Studio.** The Hub is no longer a separate modal window. A compact **Studio / Workflow Hub** switch in the DeepSeek Flow toolbar swaps the full workspace view in place, so the market uses no extra window or overlay and leaves more room for workflow results.
- **Hub state survives view switches.** After its first visit, the Hub stays mounted while Studio is active, preserving the selected workflow, search and filters, submission tab and any unfinished publish form. While the Hub is open, Studio is hidden and its keyboard shortcuts are suspended; while an install or upload is in flight, the switch to Studio is temporarily disabled with a visible busy hint.

## [0.11.1] - 2026-12-21

### Changed

- **Project license is now MITNC-1.0 (MIT + NO CLAUDE).** The plugin, hub repository and seed workflow packages are licensed under `LicenseRef-MITNC-1.0`, which adds a NO CLAUDE exclusion to MIT-style permissions. Upstream MIT components remain under MIT in `THIRD_PARTY_NOTICES.md`. This is a source-available license, not an OSI-approved open-source license.
- **Workflow publishing defaults to MITNC-1.0.** The Publish form now offers `MITNC-1.0` first (default) while retaining `MIT`, `Apache-2.0` and `CC-BY-4.0` for authors who prefer them. The catalog protocol accepts `MITNC-1.0` and ships its full text in `LICENSES/MITNC-1.0.txt`.
- **Seed workflows 1.0.1.** The three public seed workflows now declare `MITNC-1.0` and require plugin `0.11.1` or newer. Upgrade before browsing the updated catalog with an older client.

## [0.11.0] - 2026-12-21

### Added

- **Public Workflow Hub.** A new **Workflow Hub** panel browses the public `kanghelyu/deepseek-flow-hub` catalog from raw GitHub with a jsDelivr fallback. Users can search by name, tag, author or description, filter by category, inspect READMEs, versions, licenses, checksums and compatibility, and install or update a chosen release into the current Session.
- **Checksum-verified, conflict-safe installs.** Downloads are limited by size, verified against index metadata and SHA-256, validated against the `deepseek-flow-workflow/1` protocol, and installed atomically. Updates require explicit overwrite confirmation when the local copy differs; installs are blocked by unsaved local changes. A successful install becomes the active workflow in the current Session and joins the normal DSF flow library.
- **Opt-in reviewed publishing.** Publishing is off by default and only starts after the user opens **Publish**, ticks the explicit consent checkbox, confirms the package contains no secrets or private content, and clicks upload. The plugin authenticates with an existing GitHub CLI login (`gh auth login`) or the `DEEPSEEK_FLOW_GITHUB_TOKEN` environment variable, exports a sanitized portable package, opens a pull request against the public catalog, and lets users track their submissions and merged entries from Studio.
- **Shared protocol and repository gates.** The public repository carries the workflow protocol, validator, build scripts, contribution/review/security policies, CODEOWNERS, issue/PR templates, a static catalog site and CI checks for package validity, checksum/size/index integrity, duplicate or downgrade releases and unsafe content. Three seed workflows are published.
- **Regression coverage.** Added protocol, catalog, GitHub client, install transaction and HTTP service tests, plus a Playwright browser suite for the real Hub panel covering consent, failures, retries, overwrite, dirty-flow blocking, submission tracking, localization and mobile layout.

### Changed

- Package version is now `0.11.0`; documentation explains browsing, installing, opt-in publishing, review and privacy expectations.

## [0.10.0] - 2026-12-17

### Changed

- **One run per invocation; RSI prepares the next run.** An invoked workflow now runs once to completion and delivers that result. `flow_rsi` records the single run's loss, passed flag and evidence and returns `recorded`, `promoted` or `rollback` with a `nextCall`; it never loops the current invocation or demands iterating to optimal before delivery. Missing evidence still fails.
- **Candidate-based rollout with automatic rollback.** After `flow_rsi`, save one full rewrite with `flow_put(candidate=true)`. It activates as the next-run candidate and is never executed in the current invocation. On the next run it is promoted only if it beats the accepted baseline (passes when the baseline failed, or both pass with lower loss); a worse, equal, failed or user-rejected candidate restores the accepted baseline snapshot as a new revision automatically. Manual edits and version restores start a fresh baseline; `flow_rsi action="feedback"` forces a failed evaluation and rejects a tested candidate.
- **RSI state and visibility.** RSI state schema v2 stores evaluations, the accepted baseline and the pending candidate; the retired `window` config is ignored and project files remain compatible. New Sessions inherit the copied flow's RSI baseline and pending candidate together with its version history, including bounded evaluations, so promotion and rollback work in the new Session without touching the original. Studio's RSI dialog and live bar show accepted/candidate revisions and awaiting-next-run status.
- Updated prompts, bundled Skill, resident policy, generated workflow documents, READMEs, guides and examples to the one-run/candidate contract.

## [0.9.0] - 2026-12-15

### Added

- **Markdown drives live Studio execution.** `flow_read` returns a single step's document on demand (`step_id`), or the full review set, or the editable `flow` with `view: "edit"`. `flow_put` saves and activates the rewritten workflow in one step, so Studio switches to RSI rewrites without a Save/Apply click. New Sessions inherit the latest rewrite or restore and its history; existing Session copies stay independent.
- **Version history and restore.** Studio keeps the original workflow plus the five most recent past revisions separate from the current version, and previews the master and step documents before restore. Restoring creates a new active revision and keeps the one it replaced, so a restore can itself be undone. Older flows without snapshots retain the earliest recoverable copy from upgrade. Switching workflows across Sessions copies retained history into an independent workspace.
- **Recoverable save transactions.** Saving stages all document writes together and replaces files atomically, with rollback attempts on I/O errors. If the same document changed both on disk and in Studio, the editor requires a reload and merge while preserving unrelated file changes. (Process or power-failure recovery is not guaranteed.)
- **File menu and portable JSON.** Import, export, and delete are grouped under **File**. Exported JSON carries Markdown and relative document paths while omitting local workspace paths, session identifiers, and revision tokens; import opens a canvas draft for review.
- **RSI visibility.** Open **RSI** to review the five most recent evaluations, including user feedback, loss, and the current revision's consecutive passing streak. Live progress counts reported outcomes, lights connections as targets are reached, and keeps final state until reset, a new run, or a new revision; unfinished runs idle for 30 minutes appear cancelled.
- **Harness end-to-end coverage.** `pnpm test:harness` runs a real DeepSeek Harness host with a scripted local model adapter, exercising tool calls, slash invocation, workflow switching, progress, routing gates, retries, history restore, RSI rewrites, JSON round-trips, Session topology review, and document assistance without an API key. Assisted review adapts to both current and legacy subagent APIs.

### Changed

- Generated instructions and the resident policy are written in concise English while user-authored content is preserved; the interface follows the Harness locale. `flow_create` still records `language` as presentation metadata.
- The bundled `deepseek-flow` Skill and per-step tool contract now load step documents on demand. Progress reports include `flow_id` and `expected_revision`, and a `running` report returns the step's current `STEP.md` in `step.content`.
- `flow_list` and `flow_read` also report importable `availableSkills`; skill-menu and runtime skill registration were updated for current Harness.
- Test suite extended to 159 tests; offline build and package checks run with `pnpm check`.
- Restart the Host after upgrading because Host prompt, tool, tool-contract, and Skill-generation code changed.

## [0.8.0] - 2026-12-15

### Added

- **Multi-Skill sessions.** Invoking another DSF Skill in the same Session now switches the active workflow and Studio graph to that Skill. `flow_use` returns `previousFlowId`, `switched` and a dedicated `skillSwitchNotice` that tells the Agent to discard the previous workflow's step docs and read the new ones. Agent-driven activation is marked as seen, so later `flow_list`/`flow_read` calls stay quiet; Studio switches still return the one-shot `activeFlowNotice`. `flow_create` also marks its newly active workflow as seen.
- **Proactive skill capture in resident mode.** The resident policy now detects repeatable work — recurring tasks or corrections, fixed multi-step procedures, reusable templates/reference/scripts, and “from now on / every time” signals — and routes it through DeepSeek Flow without waiting for an explicit “make it a skill” request. Strong signals create or update a DSF Skill via `flow_list`/`flow_create`/`flow_put`; weaker signals get one concise offer. One-off tasks, live external/MCP data, and universal preferences are excluded.
- **Feedback-driven RSI.** `flow_rsi` accepts `action: "feedback"` with a required `feedback` string and optional `loss` (default `1`). Such evaluations persist `source: "user_feedback"` and the feedback text, force `passed: false`, break the stability streak, and always return `iterate` with a rewrite instruction that directly addresses the user's feedback.
- **Trigger-aware DSF Skill descriptions.** Generated SKILL.md descriptions now tell DSH when to trigger the Skill (including explicit `dsf-*`/`DSF-*` names and repeatable workflows); the trigger suffix is preserved inside the 400-character catalog budget even for long descriptions.

### Changed

- Bundled `deepseek-flow` Skill rewritten concisely with proactive skill capture, multi-Skill session switching, and feedback RSI rules.
- Generated DSF Skill bodies now include multi-Skill and feedback-RSI guidance; `whenToUse` mentions repeatable/corrected workflows.
- Test suite extended to 137 tests.
- Restart the Host after upgrading because Host prompt, tool, and Skill-generation code changed.

## [0.7.1] - 2026-12-15

### Changed

- **Leaned install surface.** The published package now ships only runtime assets (`lib`, `skills`, `cordis.patch.yml`, READMEs, guides, changelog, license) instead of also bundling `src`, tests, scripts, screenshots, development lockfiles, and historical reports.
- **Consistent DSF identity over RPC.** `dflow/list`, `dflow/allFlows`, and `dflow/revisions` now resolve `skillName`/`skillDisplayName` from the same catalog as tools, so legacy flows without a persisted `skillName` no longer return `null`.
- **Resident Skill polish.** The first-run resident dialog now overlays the whole Studio instead of only the canvas column, and resident prompt/alias registrations rebind automatically if the Host replaces the `systemPrompt` or `skills` service.
- Test suite extended to 134 tests.

## [0.7.0] - 2026-12-15

### Added

- **DSF Skills are real DSH Skills.** Every workflow created or updated by DeepSeek Flow gets a display name prefixed with `DSF-` (for example `DSF-Video Creator`) and a lowercase-kebab technical skill name (`dsf-video-creator`). The generated `<docRoot>/SKILL.md` maps each workflow step to its own Markdown document, and `SKILL.md` is regenerated on save and on startup for legacy flows.
- **Resident Skill switch.** The first time you open DeepSeek Flow Studio, choose whether DeepSeek Flow becomes the resident Skill. While enabled:
  - a `deepseek-flow:resident` system-prompt section is injected into every model step, so DeepSeek Flow is always active without a slash command or an explicit skill load;
  - a runtime `skill-creator` skill alias redirects all skill creation and editing to DeepSeek Flow (`flow_create` / `flow_put` / `flow_use`);
  - the policy makes DeepSeek Flow the exclusive route for creating, editing, improving, or packaging skills.
  The choice is stored in `<DSH_HOME>/deepseek-flow/settings.json` and can be toggled at any time from the Studio toolbar (`常驻 Skill · 开/关`). When disabled, the prompt section and `skill-creator` alias are removed.
- **`flow_use` agent tool.** Resolves a DSF Skill by its `DSF-*` display name, `dsf-*` technical name, flow id, or slug; imports it into the current Session if needed, activates it, and returns the full workflow plus `skillName`, `skillDisplayName`, and `skillPath`.
- **`flow_create` accepts `skill_slug`** for the lowercase-kebab technical name; `flow_list`, `flow_read`, and `flow_put` now return skill metadata (`skillName`, `skillDisplayName`, `skillPath`).
- **Studio auto-follow.** The Studio polls the active workflow and switches to the workflow activated by a DSF Skill unless there are unsaved edits; the workflow dropdown shows `DSF-*` display names.

### Changed

- The bundled `deepseek-flow` Skill now documents DSF Skills, `flow_use`, resident mode, and the Skill Creator takeover.
- Test suite extended from 127 to 133 tests (DSF skill registration/backfill, resident prompt/alias/RPC/settings).
- Desktop and demo profiles require a Host restart after upgrading because Host and bundled Skill code changed.

## [0.6.0] - 2026-12-14

### Added

- **Built-in RSI for every created workflow.** `flow_create` accepts an optional `rsi` config (`benchmark`, `metric`, `loss`, `target`, `window`); scaffolds, `flow_put`, and cross-session copies persist and normalize it. `WORKFLOW.md` includes a generated `## RSI` section and gate-style Routing/Benchmark gate prose (language-aware).
- **New agent tool `flow_rsi`.** Records a post-run `loss` (finite ≥ 0), boolean `passed`, and optional note. Returns `iterate` (rewrite the complete workflow via `flow_put`, never append lessons), `confirm` (keep and re-evaluate), or `stabilize` (stop until inputs/materials/environment change), plus `action: "reset"` to clear history. History is persisted per Session in `ui-state/rsi-<session>.json`; the stability streak is keyed to the flow revision.
- **`flow_read` now returns `rsi` and `rsiState`** (latest loss, best loss, streak, stability, recent evaluations). `flow_create` and `flow_put` return the persisted `language` and `rsi`.
- **Benchmark-gate prompt contract.** All agent-facing prompts (bundled skill, tool descriptions, scaffold step prompts, AI assistant logic/optimize prompts, topology review prompt) now carry a routing gate, a benchmark gate, and an explicit output contract; procedural instructions and bloat were removed.
- **Rewritten bundled skill.** `flow_create` is the mandatory first action for a clear request, replacing skill-creator-style pre-creation. The skill documents the two gates, domain-standard loss functions, full-rewrite/no-append RSI protocol, gate JSON, progress reporting, and concise error fixes.

### Changed

- Default scaffold step labels/prompts are now concise routing/benchmark gate prompts; `WORKFLOW.md` uses an entry routing gate and benchmark gate instead of procedural execution conventions. Existing logic-contract and bounded-feedback headings are unchanged.
- `flow_create` description now targets any skill or multi-step workflow; it auto-creates the workspace, router, benchmark gate, and RSI loop in one call.
- Package version bumped to 0.6.0; test suite extended to 123 tests.

## [0.5.0] - 2026-12-14

### Added

- **Live step tracking on the flowchart**. New agent tool `flow_progress` reports step status (`running` / `done` / `failed` / `skipped`) and run end (`completed` / `cancelled` / `failed` / `reset`) for the active workflow. Studio polls the new `dflow/runState` projection every second while a run is active and renders:
  - a pulsing ring, glow, and status badge on the running node;
  - done / failed / skipped node badges and edge highlighting around the active step;
  - status dots in the document rail and a live bar under the toolbar with current step, note, and a **Focus current step** button.
- Progress is persisted per Session under `ui-state/runs-<session>.json`, survives reopening Studio, and expires stale runs after 30 minutes. It is a lightweight projection only — no workflow execution engine.
- DSH runtime target raised to 0.3.0-rc.2 with matching dependency versions and `engines.dsh` / `peerDependencies`; new unit and contract tests for run tracking, progress tools, persistence, and UI contracts.

### Removed

- Removed the irreversible **whole-workflow AI optimization** mode (`optimize-workflow`), its confirmation dialog, host schema, prompts, and tests. Use the reviewable single-document optimization instead.
- Removed legacy `harness-flow` state migration and the obsolete `TOOL_RUNTIME_SCHEDULER` workaround for older dsh-tools releases.

### Changed

- Updated README, Chinese README, user guide, bundled skill (`skills/deepseek-flow/SKILL.md`), and QA notes for live progress and the trimmed assistant.
- Skill now instructs the Agent to call `flow_progress` when starting and finishing each step of a workflow.

## [0.4.2] - 2026-08-19

### Fixed

- **Dropdown could not switch or showed missing workflows**
  - The Studio `<select>` now always has a placeholder option, so the control is never in an unmatched controlled state that some WebViews render as non-interactive.
  - `loadFlows` now activates a persisted historical/shared workflow when the current session has no local copy, instead of leaving the canvas empty.
  - `selectFlow` and `discardAndSwitchFlow` now refresh both the current-session list and the full history list after every switch, so the dropdown's active checkmark and group labels stay correct.
  - Option ownership is now derived from `entry.ownerSessionId` instead of a missing `flow.sessionId` field, so entries no longer incorrectly carry the "Shared" tag.
  - History group labels are simplified to "Other sessions" / "其他 Session" instead of appending raw session ids.

### Added

- **Language-aware default naming**. `flow_create` gains an optional `language` parameter (`"en"` or `"zh"`). Default workflow names (`New Flow` / `新工作流`), default step labels, and the Input/Output node labels are generated in the requested language. The Skill and user guide now instruct the Agent to pass the user's current language.
- Shared templates are now copied into an independent current-session managed workspace on switch, the same as cross-session workflows, preventing edits to a session copy from polluting the shared original.

### Changed

- `skills/deepseek-flow/SKILL.md` is now fully in English; `DEEPSEEKFLOW-GUIDE.md` is the English guide and `DEEPSEEKFLOW-使用说明.md` is the Chinese guide. README and README.zh-CN were updated to describe the language parameter and shared-template copy-on-switch behavior.

## [0.4.1] - 2026-08-19

### Added

- **Cross-session workflow switching in the Studio dropdown**: the toolbar workflow selector now lists every historical workflow (grouped by originating session, shared templates last), not just the current session's. Switching to another session's workflow imports an independent copy of its document workspace into the current session (external custom `docRoot`s are referenced, never copied).
- **Persistent active-workflow pointer per session**: each session records `activeFlowId` (the workflow last used in Studio). Reopening Studio auto-selects it; the pointer lives on disk in `sessions/<id>.json`, so it survives `dsh web` restarts and machine reboots — the dropdown is never empty after a restart because `dflow/allFlows` reads sessions/shared state straight from disk.
- **Switch notification for the agent**: `flow_list` and `flow_read` now return `activeFlowId`, plus a one-shot `activeFlowNotice` when the user switched the active workflow in Studio after the agent last looked. The notice tells the agent to run the switched workflow and ignore earlier instructions about other workflows; without a notice the conversation continues seamlessly with no mention of switching.
- New remote methods `dflow/allFlows` (lightweight cross-session listing) and `dflow/activate` (import + pointer persistence, also used by the client after import/apply/delete).
- `flow_create`/`flow_put` now update the session's active-workflow pointer on success.
- New empty-state hints in Studio: a session without workflows is told it can pick a past workflow from the dropdown, import JSON, or ask the agent to create one.
- New test suite `test/flow-switching.test.mjs` covering disk-based history listing, import-copy isolation, pointer persistence, one-shot switch notices, and stale-pointer handling.

### Fixed

- Importing a flow that carries another session's managed `docRoot` (via `flow_put` or the new dropdown switcher) no longer reuses that path; the copy is redirected to the importing session's own workspace, so two sessions can no longer overwrite each other's Markdown.
- Dangling `activeFlowId` pointers (flow deleted afterwards) are silently ignored instead of surfacing a dead id.
- **Self-review hardening (same failure classes as the previously fixed tool-argument bugs):**
  - The active-pointer write (`setActiveFlowId`) is a best-effort side effect after a successful save: if it fails it now logs and never fails the already-saved `flow_create`/`flow_put`/`activate` — preventing spurious errors that would make the agent retry and duplicate a workflow.
  - `dflow/activate` now returns the fully doc-loaded flow (same shape as `dflow/list`), copies shared templates into an independent session workspace too (no more revision fork between the shared record and the session copy), and reads the latest on-disk Markdown before copying so external edits are never lost.
  - `dflow/allFlows` now skips a single corrupted/partially-written session file instead of failing the whole history listing — one bad file can no longer empty the dropdown after a restart.
  - The switch-notice sentinel was fixed so the first-ever `flow_list` never emits a notice (there is no earlier instruction to ignore); a notice fires only when the active workflow actually changed after the agent last looked.

## [0.4.0] - 2026-08-17

### Added

- **Bounded feedback loops**: explicit feedback edges (`feedback: { maxIterations, exitCondition }`) now allow finite retry cycles while ordinary execution edges must remain acyclic.
- Canvas UI for feedback edges:
  - New "Feedback connection" mode.
  - Arrow properties panel to mark an edge as feedback, set max iterations and exit condition, convert back to an ordinary edge, or delete it.
  - Dedicated feedback edge styling, labels, and multi-feedback lane layout.
- `flow_create` connections now accept an optional `feedback` field.
- `flow_read`, `flow_put`, and `flow_evaluate` now serialize and honor feedback edges; logic contracts include a `feedbackLoops` section.
- JSON tool arguments now accept both native JSON values and Web GUI stringified JSON for `steps`, `connections`, `values`, and `flow`, with clear errors for malformed input.
- New graph analysis module centralizes feedback detection, stable topological ordering, executable path checks, and feedback validation.
- New tests for bounded feedback loops, JSON argument normalization, and real tool executor behavior.

### Fixed

- First install no longer logs a scary `ENOENT` error when the legacy `harness-flow/state.json` does not exist; it is treated as a normal no-migration state.
- `flow_create` no longer silently falls back to the default four-step scaffold when `steps`/`connections` arrive as JSON strings.
- `flow_evaluate` and `flow_put` no longer reject stringified JSON object arguments.

### Changed

- Validation now rejects only unmarked cycles in ordinary execution edges; cycles are allowed only through explicitly bounded feedback edges.
- Feedback edges are excluded from one-pass Boolean gate evaluation and are not executed automatically by DeepSeek Flow; they describe retry policy for the current Session.
- Self-loops can only be created as bounded feedback loops.

## [0.3.21] - 2026-08-16

### Fixed

- **Critical: duplicate `@deepseek-ai/dsh-tools` instance breaking all DSH tool calls.**
  - Moved `@deepseek-ai/dsh-tools` from `dependencies` to `peerDependencies` so pnpm no longer installs a second copy inside the DSH profile.
  - Added a runtime self-healing bridge: if `ctx.tools[TOOL_RUNTIME_SCHEDULER]` is missing because of a module-copy mismatch, DeepSeek Flow now recovers the host scheduler through the shared `Symbol.for("@deepseek-ai/dsh-tools.scheduler")` registry.
  - Added defensive checks in `scripts/ensure-deps.sh` to detect and reject nested/real `dsh-tools` copies that would create duplicate module instances.
  - Rebuilt the client bundle.

### Notes

- This is a hotfix release on top of `0.3.20`. No workflow file format or tool API changes are introduced.
