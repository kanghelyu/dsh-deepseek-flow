import assert from "node:assert/strict";
import test from "node:test";
import {
  buildLogicPrompt,
  buildOptimizePrompt,
  cancelAgentAssist,
  normalizeLogicResult,
  parseAgentJson,
  runAgentAssist
} from "../lib/agent-assistant.js";

function flowFixture() {
  return {
    id: "agent-flow",
    name: "Agent review flow",
    workflowDoc: "WORKFLOW.md",
    workflowContent: "# Workflow\n\nMASTER_ONLY",
    docs: { input: "01-input/STEP.md", output: "02-output/STEP.md" },
    nodes: [
      { id: "input", kind: "input", data: { label: "Input", instructions: "# Input\n\nINPUT_ONLY" } },
      { id: "output", kind: "output", data: { label: "Output", instructions: "# Output\n\nOUTPUT_ONLY" } }
    ],
    edges: [{ id: "e1", source: "input", target: "output" }]
  };
}

test("logic Agent prompt contains every Markdown document and graph edge", () => {
  const prompt = buildLogicPrompt(flowFixture());
  assert.match(prompt, /MASTER_ONLY/);
  assert.match(prompt, /INPUT_ONLY/);
  assert.match(prompt, /OUTPUT_ONLY/);
  assert.match(prompt, /\"source\":\"input\"/);
  assert.match(prompt, /\"logicContract\":\{\"version\":1/);
  assert.match(prompt, /never treat AND\/OR\/XOR/);
  assert.match(prompt, /Do not run the workflow/);
  assert.match(prompt, /Routing gate/);
  assert.match(prompt, /Benchmark gate/);
});

test("logic Agent prompt keeps feedback policy separate from condition branches", () => {
  const flow = flowFixture();
  flow.nodes[0] = { id: "gate", kind: "condition", data: { label: "Gate", gateType: "not" } };
  flow.nodes[1] = { id: "work", kind: "agent", data: { label: "Work", prompt: "WORK_ONLY" } };
  flow.docs = { gate: "gate/STEP.md", work: "work/STEP.md" };
  flow.edges = [
    { id: "gate-work", source: "gate", target: "work", sourceHandle: "not" },
    { id: "retry", source: "work", target: "gate", feedback: { maxIterations: 2, exitCondition: "accepted" } }
  ];
  const prompt = buildLogicPrompt(flow);
  assert.match(prompt, /"feedback":\{"maxIterations":2,"exitCondition":"accepted"\}/);
  assert.equal((prompt.match(/"branch":"not"/g) ?? []).length, 1);
});

test("single-document Agent prompt includes only the selected Markdown content", () => {
  const prompt = buildOptimizePrompt(flowFixture(), "input", "保留标题");
  assert.match(prompt, /INPUT_ONLY/);
  assert.match(prompt, /保留标题/);
  assert.doesNotMatch(prompt, /MASTER_ONLY|OUTPUT_ONLY/);
  assert.match(prompt, /Routing gate/);
  assert.match(prompt, /Benchmark gate/);
  assert.match(prompt, /never append lessons/);
});

test("Agent JSON parsing accepts fenced output and normalizes clickable document targets", () => {
  const raw = parseAgentJson(undefined, [{
    type: "text",
    text: "```json\n{\"summary\":\"done\",\"findings\":[{\"severity\":\"error\",\"documentId\":\"01-input/STEP.md\",\"message\":\"missing input\",\"suggestion\":\"define it\"}]}\n```"
  }]);
  const result = normalizeLogicResult(flowFixture(), raw, { provider: "spawn", runId: "child" });
  assert.deepEqual(result.summary.counts, { error: 1, warning: 0 });
  assert.equal(result.findings[0].documentId, "input");
  assert.equal(result.findings[0].nodeId, "input");
  assert.equal(result.agent.provider, "spawn");
});

test("Agent JSON parsing ignores reasoning blocks before the visible final text", () => {
  const expected = { summary: "done", findings: [] };
  const raw = parseAgentJson(undefined, [
    { type: "reasoning", text: "The draft might be {\"summary\":\"wrong\",\"findings\":[]} but I will answer below." },
    { type: "text", text: JSON.stringify(expected) }
  ]);
  assert.deepEqual(raw, expected);
});

test("manual assist starts a one-shot child Agent, returns its structured result, and disposes it", async () => {
  const parent = { id: "session-a" };
  let startRequest;
  let disposed = 0;
  const host = {
    agentCtx: {
      agents: {
        get: (id) => id === "session-a" ? parent : undefined,
        async create(options) {
          return { agent: { id: `isolated-${options.sessionId}` }, async dispose() { disposed += 1; } };
        }
      },
      subagents: {
        list: () => ["spawn"],
        getProvider: () => ({ capabilities: { outputSchema: true } }),
        async start(provider, request) {
          assert.equal(provider, "spawn");
          startRequest = request;
          return {
            id: "child-agent",
            result: Promise.resolve({
              stopReason: "completed",
              structured: {
                summary: "one warning",
                findings: [{ severity: "warning", documentId: "output", message: "ambiguous", suggestion: "clarify" }]
              },
              output: []
            }),
            async dispose() { disposed += 1; }
          };
        }
      }
    },
    assistantProvider: undefined,
    assistantTimeoutMs: 5_000,
    assistControllers: new Map(),
    assistRuns: new Map()
  };
  const result = await runAgentAssist(host, {
    sessionId: "session-a",
    requestId: "request-a",
    flow: flowFixture(),
    mode: "logic"
  });
  assert.equal(startRequest.parent.id, "session-a");
  assert.ok(startRequest.outputSchema);
  assert.match(startRequest.prompt[0].text, /MASTER_ONLY/);
  assert.equal(result.findings[0].documentId, "output");
  assert.equal(result.agent.runId, "child-agent");
  assert.equal(disposed, 1);
  assert.equal(host.assistControllers.size, 0);
  assert.equal(host.assistRuns.size, 0);
});

test("whole-workflow optimization mode is rejected before starting a child Agent", async () => {
  let started = 0;
  const host = {
    agentCtx: {
      agents: { get: () => ({ id: "session-a" }) },
      subagents: {
        list: () => ["spawn"],
        async start() { started += 1; throw new Error("must not start"); }
      }
    },
    assistantProvider: undefined,
    assistantTimeoutMs: 5_000,
    assistControllers: new Map(),
    assistRuns: new Map()
  };
  await assert.rejects(
    runAgentAssist(host, { sessionId: "session-a", requestId: "request-workflow", flow: flowFixture(), mode: "optimize-workflow" }),
    /Unsupported Agent assistance mode: optimize-workflow/
  );
  assert.equal(started, 0);
});

test("explicit assistant selection with provider outranks host config and session default through startActivation", async () => {
  let startRequest;
  const host = {
    agentCtx: {
      agents: { get: () => ({ id: "session-a" }) },
      subagents: {
        list: () => ["spawn"],
        getProvider: () => ({ capabilities: { agentOptions: true, outputSchema: true } }),
        async startActivation(request) {
          startRequest = request;
          return {
            id: "child-agent",
            result: Promise.resolve({ stopReason: "completed", structured: { summary: "ok", suggestedContent: "# x" }, output: [] }),
            async dispose() {}
          };
        }
      }
    },
    assistantProvider: undefined,
    assistantModel: "config-model",
    assistantTimeoutMs: 5_000,
    assistControllers: new Map(),
    assistRuns: new Map(),
    ctx: { get: () => ({ currentSelection: async () => ({ provider: "deepseek-official", model: "session-model" }) }) }
  };
  await runAgentAssist(host, {
    sessionId: "session-a",
    requestId: "request-model",
    flow: flowFixture(),
    mode: "optimize",
    target: "input",
    model: "chosen-model",
    provider: "other-provider"
  });
  assert.equal(startRequest.agentOptions.provider, "other-provider");
  assert.equal(startRequest.agentOptions.model, "chosen-model");
  assert.equal(startRequest.provider, "spawn");
  assert.equal(startRequest.delivery, "caller");
  assert.ok(startRequest.outputSchema);
});

test("cancel aborts the active child Agent and still disposes its run", async () => {
  let disposed = 0;
  let cancelledTurns = 0;
  const host = {
    agentCtx: {
      agents: {
        get: () => ({ id: "session-a" }),
        async create(options) {
          return { agent: { id: `isolated-${options.sessionId}` }, async dispose() { disposed += 1; } };
        }
      },
      subagents: {
        list: () => ["spawn"],
        getProvider: () => ({ capabilities: { outputSchema: false } }),
        async start(_provider, request) {
          return {
            id: "child-agent",
            localAgent: {
              cancel() { cancelledTurns += 1; }
            },
            result: new Promise((resolve) => request.signal.addEventListener("abort", () => resolve({ stopReason: "aborted", output: [] }), { once: true })),
            async dispose() { disposed += 1; }
          };
        }
      }
    },
    assistantProvider: undefined,
    assistantTimeoutMs: 5_000,
    assistControllers: new Map(),
    assistRuns: new Map()
  };
  const pending = runAgentAssist(host, {
    sessionId: "session-a",
    requestId: "request-a",
    flow: flowFixture(),
    mode: "logic"
  });
  await Promise.resolve();
  assert.equal(cancelAgentAssist(host, "session-a", "request-a"), true);
  assert.equal(cancelledTurns, 1);
  await assert.rejects(pending, /aborted/);
  assert.equal(disposed, 1);
  assert.equal(host.assistControllers.size, 0);
  assert.equal(host.assistRuns.size, 0);
});

test("managed Harness reviews use caller delivery, host depth and the original parent", async () => {
  const parent = { id: "session-a" };
  let disposed = false;
  const host = {
    assistControllers: new Map(), assistRuns: new Map(),
    agentCtx: {
      agents: { get: () => parent },
      subagents: {
        getProvider(name) {
          return name === "fork" ? { capabilities: { outputSchema: true, depthLimit: true } } : undefined;
        },
        resolveMaxDepth: () => 1,
        async startActivation(spec) {
          assert.equal(spec.provider, "fork");
          assert.equal(spec.delivery, "caller");
          assert.equal(spec.parent, parent);
          assert.equal(spec.maxDepth, 1);
          assert.match(spec.prompt[0].text, /structured_output/);
          assert.ok(spec.outputSchema);
          return {
            childId: "managed-review",
            result: Promise.resolve({ stopReason: "completed", structured: { summary: "Ok", findings: [] } }),
            dispose: async () => { disposed = true; }
          };
        }
      }
    }
  };
  const result = await runAgentAssist(host, {
    requestId: "review", sessionId: parent.id, mode: "logic", flow: flowFixture()
  });
  assert.equal(result.agent.runId, "managed-review");
  assert.ok(disposed);
  assert.equal(host.assistRuns.size, 0);
  assert.equal(host.assistControllers.size, 0);
});

test("final-output-only providers do not receive structured_output instructions and parse text JSON", async () => {
  const parent = { id: "session-a" };
  let spec;
  let disposed = false;
  const host = {
    assistControllers: new Map(), assistRuns: new Map(),
    agentCtx: {
      agents: { get: () => parent },
      subagents: {
        getProvider: () => ({ capabilities: { agentOptions: true, agentPreset: true, depthLimit: true } }),
        resolveMaxDepth: () => 1,
        async startActivation(request) {
          spec = request;
          return {
            childId: "final-output-review",
            result: Promise.resolve({
              stopReason: "completed",
              output: [{ type: "text", text: JSON.stringify({ summary: "one warning", findings: [{ severity: "warning", documentId: "output", message: "ambiguous", suggestion: "clarify" }] }) }]
            }),
            dispose: async () => { disposed = true; }
          };
        }
      }
    }
  };
  const result = await runAgentAssist(host, {
    requestId: "review-final-output", sessionId: parent.id, mode: "logic", flow: flowFixture()
  });
  assert.doesNotMatch(spec.prompt[0].text, /structured_output/);
  assert.equal(spec.outputSchema, undefined);
  assert.equal(result.findings[0].documentId, "output");
  assert.equal(result.agent.runId, "final-output-review");
  assert.ok(disposed);
});

test("final-output-only providers do not receive agentOptions for logic or optimize", async () => {
  const parent = { id: "session-a" };
  const capabilities = { agentOptions: false, agentPreset: false, outputSchema: false, depthLimit: false };
  const requests = [];
  let disposed = 0;
  const host = {
    assistControllers: new Map(), assistRuns: new Map(),
    assistantProvider: "codex",
    ctx: {
      get: (name) => name === "agentDefaultModel"
        ? { currentSelection: async () => ({ provider: "opg", model: "deepseek-v4.1-flash" }) }
        : undefined
    },
    agentCtx: {
      agents: { get: () => parent },
      subagents: {
        getProvider: () => ({ capabilities }),
        resolveMaxDepth: () => 1,
        async startActivation(request) {
          const isLogic = request.label.includes("logic");
          requests.push(request);
          // Mirror the real DSH rc.5 capability gate before admitting a request.
          for (const [field, capability] of [["agentOptions", "agentOptions"], ["outputSchema", "outputSchema"], ["maxDepth", "depthLimit"]]) {
            if (request[field] !== undefined && !capabilities[capability]) {
              const error = new Error(`UNSUPPORTED_CAPABILITY ${field}`);
              error.code = "UNSUPPORTED_CAPABILITY";
              throw error;
            }
          }
          return {
            childId: "final-output-review",
            result: Promise.resolve({
              stopReason: "completed",
              output: [{ type: "text", text: JSON.stringify(isLogic
                ? { summary: "one warning", findings: [] }
                : { summary: "tightened", suggestedContent: "# Tightened" }) }]
            }),
            async dispose() { disposed += 1; }
          };
        }
      }
    }
  };

  const logic = await runAgentAssist(host, {
    requestId: "final-output-logic", sessionId: parent.id, mode: "logic", flow: flowFixture()
  });
  const optimize = await runAgentAssist(host, {
    requestId: "final-output-optimize", sessionId: parent.id, mode: "optimize", target: "input", flow: flowFixture()
  });

  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.provider, "codex");
    assert.equal(request.agentPreset, undefined);
    assert.equal(request.agentOptions, undefined);
    assert.equal(request.outputSchema, undefined);
    assert.equal(request.maxDepth, undefined);
    assert.doesNotMatch(request.prompt[0].text, /structured_output/);
  }
  assert.equal(logic.agent.runId, "final-output-review");
  assert.equal(optimize.agent.runId, "final-output-review");
  assert.equal(disposed, 2);
});
