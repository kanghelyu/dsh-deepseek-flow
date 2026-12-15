import { test } from "node:test";
import assert from "node:assert/strict";
import { descriptors } from "../lib/typert.descriptors.js";

test("every Typert invocation exposes strict callable codec projections", () => {
  assert.ok(descriptors.length > 0);
  for (const descriptor of descriptors) {
    assert.equal(descriptor.invocation.kind, "direct");
    for (const parameter of descriptor.parameters) {
      assert.equal(parameter.codec.mode, "strict");
      assert.equal(typeof parameter.codec.typeSymbol, "string");
      assert.equal(typeof parameter.codec.create, "function");
      assert.doesNotThrow(() => parameter.codec.create());
    }
    assert.equal(descriptor.result.mode, "strict");
    assert.equal(typeof descriptor.result.typeSymbol, "string");
    assert.equal(typeof descriptor.result.create, "function");
    assert.doesNotThrow(() => descriptor.result.create());
  }
});

test("Typert descriptors cover all registered DeepSeek Flow remote methods", () => {
  const methods = new Set(descriptors.map((descriptor) => descriptor.method));
  for (const method of [
    "list",
    "allFlows",
    "activate",
    "get",
    "create",
    "put",
    "delete",
    "revisions",
    "versions",
    "runState",
    "liveState",
    "draftSave",
    "draftGet",
    "draftClear",
    "assist",
    "topologyApply",
    "finalizePending",
    "topologyFinalize",
    "assistCancel",
    "assistHistory",
    "models",
    "resident",
    "setResident"
  ]) {
    assert.ok(methods.has(method), `missing descriptor for ${method}`);
  }
});
