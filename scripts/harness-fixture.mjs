// Script only the model's choices. DSH assembles the prompt, resolves and
// executes real tools, updates the skill catalog and serves the Studio client.
import { createScaffoldFlow } from "../lib/document-workflow.js";
import { topologyProjection } from "../lib/topology-model.js";
import { LlmAdapter } from "@deepseek-ai/dsh-llm";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const model = { provider: "flow-test", id: "scripted", name: "Flow Test", context: { contextWindow: 128000 } };
const report = (step_id, status, note) => ["flow_progress", { step_id, status, note }];
const baseline = ["flow_rsi", { loss: 0.6, passed: false, note: "Initial run" }];
const promoted = ["flow_rsi", { loss: 0.2, passed: true, note: "Checks passed" }];
const rejected = ["flow_rsi", { loss: 0.5, passed: true, note: "Not better" }];
// The model must follow tool output, including the dynamic id and current
// revision. Extract JSON results from the host's message content blocks.
function toolResults(messages) {
  const results = [];
  function collect(value) {
    if (typeof value === "string" && value.trimStart().startsWith("{")) {
      try { results.push(JSON.parse(value)); } catch { /* user prose */ }
    } else if (value && typeof value === "object") {
      if (!Array.isArray(value)) results.push(value);
      Object.values(value).forEach(collect);
    }
  }
  collect(messages);
  return results;
}

function followNext(results) {
  const { nextCall } = results.findLast((result) => result.nextCall);
  return [nextCall.tool, nextCall.arguments];
}

const revisedStep = "Include the exact deadline and verify it.";
function rewrite(results) {
  const { flow, revision } = results.findLast((result) => result.flow?.nodes);
  flow.workflowContent = "# DSF-Digest\n\n## Routing gate\nWrite the digest.\n\n## Benchmark gate\nRequire the exact deadline.";
  flow.nodes.find((node) => node.id === "draft").data.prompt = revisedStep;
  return ["flow_put", { flow, expected_revision: revision, candidate: true }];
}

const calls = [
  ["flow_list", {}],
  ["flow_create", { name: "Digest", steps: [{ id: "draft", label: "Draft", prompt: "Write one line." }] }],
  ["flow_create", { name: "Quality Check", steps: [{ id: "verify", label: "Verify", prompt: "Check each field." }] }],
  ["flow_use", { skill: "dsf-digest" }],
  report("input", "done"),
  report("draft", "running", "Checking the brief"),
  "draft-visible",
  report("draft", "done"),
  report("output", "done"),
  report(undefined, "completed"),
  baseline,
  followNext, rewrite,
  "candidate-saved-visible",
  ["flow_use", { skill: "dsf-digest" }],
  report("input", "done"),
  report("draft", "running", "Checking the candidate"),
  "candidate-run-visible",
  report("draft", "done"),
  report("output", "done"),
  report(undefined, "completed"),
  promoted,
  followNext, rewrite,
  "promoted-visible",
  ["flow_use", { skill: "dsf-digest" }],
  report("input", "done"),
  report("draft", "running", "Checking the candidate again"),
  "rollback-run-visible",
  report("draft", "done"),
  report("output", "done"),
  report(undefined, "completed"),
  rejected,
  "rollback-visible",
  ["flow_use", { skill: "dsf-quality-check" }],
  report("verify", "running"),
  "verify-visible",
  report("verify", "done"),
  report(undefined, "completed"),
  ["flow_use", { skill: "dsf-digest" }]
];

const checks = createScaffoldFlow({
  id: "checks", name: "Checks",
  steps: [
    { id: "draft", label: "Draft" },
    { id: "facts", label: "Facts" },
    { id: "style", label: "Style" },
    { id: "both", label: "Both", kind: "condition", data: { gateType: "and" } },
    { id: "route", label: "Route", kind: "condition", data: { gateType: "ifElse" } },
    { id: "accept", label: "Accept" },
    { id: "fix", label: "Fix" }
  ],
  connections: [
    { source: "input", target: "draft" },
    { source: "draft", target: "facts" },
    { source: "draft", target: "style" },
    { source: "facts", target: "both" },
    { source: "style", target: "both" },
    { source: "both", target: "route", branch: "and" },
    { source: "route", target: "accept", branch: "true" },
    { source: "route", target: "fix", branch: "false" },
    { source: "fix", target: "draft", feedback: { exitCondition: "Both checks pass", maxIterations: 2 } },
    { source: "accept", target: "output" },
    { source: "fix", target: "output" }
  ]
});
const gateCalls = [
  ["flow_put", { flow: checks }],
  ["flow_use", { flow_id: checks.id }],
  ["flow_evaluate", { id: checks.id, expected_revision: 1, values: { facts: true, style: false } }],
  report("route", "done"),
  report("fix", "running"),
  "fix-visible",
  report("fix", "done"),
  report("draft", "running"),
  "retry-visible",
  ["flow_evaluate", { id: checks.id, expected_revision: 1, values: { facts: true, style: true } }],
  report("draft", "done"),
  report("accept", "done"),
  report(undefined, "completed")
];

class ScriptedModel extends LlmAdapter {
  cursor = 0;
  slashActivated = false;
  gateCursor = 0;
  async listModels() { return [model]; }
  async resolveModel() { return model; }
  async *stream(options) {
    const index = 0;
    if (options.purpose === "compaction") {
      const text = "Flow integration. Use only DeepSeek Flow. Run the selected skill. Test the routing gate.";
      yield { type: "block-start", index, blockType: "text" };
      yield { type: "text-delta", index, text };
      yield { type: "block-end", index, block: { type: "text", text } };
      yield { type: "finish", reason: { kind: "stop" } };
      return;
    }
    const messages = JSON.stringify(options.messages);
    const active = !options.purpose && messages.includes("Flow integration");
    const resident = messages.includes("Use only DeepSeek Flow");
    const slash = active && messages.includes("Run the selected skill");
    const plain = messages.replaceAll('\\"', '"');
    const loaded = slash && plain.includes('First call `flow_use({"skill": "dsf-quality-check"})');
    const gates = active && messages.includes("Test the routing gate");
    let call = active && resident && calls[this.cursor++];
    let finalJson;
    const structuredOutput = Array.isArray(options.tools)
      && options.tools.some((tool) => tool.name === "structured_output");
    if (loaded && !this.slashActivated) {
      this.slashActivated = true;
      call = ["flow_use", { skill: "dsf-quality-check" }];
    }
    if (gates) call = gateCalls[this.gateCursor++];
    if (messages.includes("Topology draft the user confirmed")) {
      const { id, ...topology } = topologyProjection(checks);
      const payload = { summary: "Checks topology reviewed", topology };
      if (structuredOutput) call = ["structured_output", payload];
      else finalJson = JSON.stringify(payload);
    }
    if (messages.includes("validate one DeepSeek Flow workflow")) {
      const payload = { summary: "One ambiguous instruction", findings: [{
        severity: "warning", documentId: "facts", message: "Check evidence for dates", suggestion: "Require a dated source."
      }] };
      if (structuredOutput) call = ["structured_output", payload];
      else finalJson = JSON.stringify(payload);
    }
    if (messages.includes("rewrite only the Markdown document below")) {
      const payload = { summary: "Check date evidence", suggestedContent: "Routing gate: check all dates. Benchmark gate: require dated sources." };
      if (structuredOutput) call = ["structured_output", payload];
      else finalJson = JSON.stringify(payload);
    }
    if (typeof call === "string") {
      // Synchronize on an observed browser state, independent of machine speed.
      const until = Date.now() + 30000;
      while (!existsSync(join(process.env.DSH_HOME, call))) {
        if (Date.now() > until) throw new Error(`Timed out awaiting ${call}`);
        await delay(100, undefined, { signal: options.signal });
      }
      call = gates ? gateCalls[this.gateCursor++] : calls[this.cursor++];
    }
    if (typeof call === "function") call = call(toolResults(options.messages));
    if (call) {
      const [name, args] = call;
      const id = `flow-fixture-${this.cursor}`;
      const data = JSON.stringify(args);
      yield { type: "block-start", index, blockType: "tool-call" };
      yield { type: "tool-call-delta", index, id, name, argumentsDelta: data };
      yield { type: "block-end", index, block: { type: "tool-call", id, name, arguments: data } };
      yield { type: "finish", reason: { kind: "tool-calls" } };
    } else {
      const correct = plain.includes('"activeTargets":["fix"]') && plain.includes('"activeTargets":["accept"]');
      const text = finalJson ?? (gates ? (correct ? "Gate routing passed" : "Gate routing failed")
        : slash ? (loaded ? "Slash skill loaded" : "Slash skill missing")
        : !active ? "Flow test" : resident ? "Fixture complete" : "Resident prompt missing");
      if (finalJson) {
        const reasoning = 'The draft might be {"summary":"wrong","findings":[]}, but I will answer below.';
        yield { type: "block-start", index, blockType: "reasoning" };
        yield { type: "reasoning-delta", index, text: reasoning };
        yield { type: "block-end", index, block: { type: "reasoning", text: reasoning } };
      }
      const textIndex = finalJson ? index + 1 : index;
      yield { type: "block-start", index: textIndex, blockType: "text" };
      yield { type: "text-delta", index: textIndex, text };
      yield { type: "block-end", index: textIndex, block: { type: "text", text } };
      yield { type: "finish", reason: { kind: "stop" } };
    }
  }
}

export const inject = ["llm"];
export function apply(ctx) {
  ctx.llm.registerAdapter([model.provider], new ScriptedModel());
}
