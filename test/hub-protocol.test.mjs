import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createScaffoldFlow, loadFlowDocuments, normalizeDocumentFlow, writeFlowDocuments } from "../lib/document-workflow.js";
import {
  HUB_PROTOCOL,
  HUB_LICENSES,
  assertHubIndex,
  assertWorkflowPackage,
  buildHubIndex,
  buildWorkflowPackage,
  compareSemver,
  makeCatalogEntry,
  normalizeHubTags,
  packageText,
  pluginSatisfies,
  slugifyWorkflowId,
  stableStringify,
  validateHubIndex,
  validateUploadMetadata,
  validateWorkflowPackage
} from "../lib/hub-protocol.js";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "dflow-hub-protocol-"));
  const flow = normalizeDocumentFlow(createScaffoldFlow({
    id: "local-research-brief",
    name: "Research Brief",
    description: "Turn sources into a concise evidence-backed brief.",
    steps: ["Collect evidence", "Write the brief"]
  }), { storageRoot: root, scope: "session-a" });
  const documented = await writeFlowDocuments(flow);
  const loaded = await loadFlowDocuments(documented, { policy: "prefer-flow" });
  return { root, flow: loaded };
}

function metadata(overrides = {}) {
  return {
    workflowId: "research-brief",
    name: "Research Brief",
    version: "1.0.0",
    description: "Turn sources into a concise evidence-backed brief.",
    readme: "## Research Brief\n\nUse this workflow when you need a short, source-backed brief from a defined research question.",
    category: "research",
    tags: ["research", "writing"],
    license: "MIT",
    ...overrides
  };
}

function packageFor(flow, overrides = {}, packageOverrides = {}) {
  return buildWorkflowPackage({
    flow,
    metadata: metadata(overrides),
    author: { github: "kanghelyu" },
    publishedAt: "2026-12-20T15:00:00.000Z",
    minPluginVersion: "0.10.0",
    ...packageOverrides
  });
}

test("shared protocol builds a portable, deterministic package from one workflow", async () => {
  const { flow } = await fixture();
  const pkg = packageFor(flow);
  assert.equal(pkg.protocol, HUB_PROTOCOL);
  assert.equal(pkg.id, "research-brief");
  assert.equal(pkg.version, "1.0.0");
  assert.equal(pkg.flow.id, "research-brief");
  assert.equal(pkg.flow.skillName, "research-brief");
  assert.equal(pkg.flow.name, "Research Brief");
  for (const localKey of ["docRoot", "sessionId", "revision", "originalRevision", "revisionSource", "publishedAt", "documentBase", "skillPath"]) {
    assert.equal(Object.hasOwn(pkg.flow, localKey), false, `local-only ${localKey} must not leak into a public workflow`);
  }
  assert.equal(typeof pkg.flow.workflowContent, "string");
  assert.ok(pkg.flow.workflowContent.length > 20);
  assert.ok(Object.values(pkg.flow.docs).every((path) => path.endsWith(".md") && !path.startsWith("/") && !path.includes("\\")));
  assert.equal(Object.keys(pkg.flow.docs).length, pkg.flow.nodes.length);
  assert.deepEqual(validateWorkflowPackage(pkg), []);
  assertWorkflowPackage(structuredClone(pkg));

  // Serialization is deterministic and round-trips through the shared parser.
  const text = packageText(pkg);
  assert.equal(text, packageText(JSON.parse(text)));
  assert.equal(text, `${stableStringify(pkg, 2)}\n`);
  assert.deepEqual(JSON.parse(text), pkg);
});

test("MITNC-1.0 is the first allowed license and builds a valid package", async () => {
  const { flow } = await fixture();
  assert.deepEqual(HUB_LICENSES, ["MITNC-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"]);
  assert.deepEqual(validateUploadMetadata(metadata({ license: "MITNC-1.0" })), []);
  const pkg = packageFor(flow, { license: "MITNC-1.0" });
  assert.equal(pkg.license, "MITNC-1.0");
  assert.deepEqual(validateWorkflowPackage(pkg), []);
  assert.throws(() => packageFor(flow, { license: "MIT-NC" }), /license/);
});

test("protocol rejects an entry document that would overwrite SKILL.md", async () => {
  const { flow } = await fixture();
  for (const workflowDoc of ["SKILL.md", "skill.MD"]) {
    const pkg = packageFor(flow);
    pkg.flow.workflowDoc = workflowDoc;
    const issues = validateWorkflowPackage(pkg);
    assert.ok(issues.some((issue) => /flow\.workflowDoc: must not be SKILL\.md/.test(issue)));
    assert.throws(() => normalizeDocumentFlow(pkg.flow, { storageRoot: flow.docRoot, scope: "session-a" }), /WORKFLOW\.md and SKILL\.md must be separate documents/);
  }
});

test("catalog entries and index bind the package identity, path, size and checksum", async () => {
  const { flow } = await fixture();
  const pkg = packageFor(flow);
  const text = packageText(pkg);
  const bytes = Buffer.from(text, "utf8");
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const path = `workflows/${pkg.id}/${pkg.version}.json`;
  const entry = makeCatalogEntry(pkg, { path, checksum, size: bytes.length });
  const index = buildHubIndex([entry], "2026-12-20T15:05:00.000Z");
  assertHubIndex(index);
  assert.deepEqual(validateHubIndex(index), []);
  assert.equal(index.workflows[0].latest, "1.0.0");
  assert.equal(index.workflows[0].versions[0].path, path);
  assert.equal(index.workflows[0].versions[0].checksum, checksum);
  assert.equal(index.workflows[0].versions[0].size, bytes.length);

  const badLatest = structuredClone(index);
  badLatest.workflows[0].latest = "9.9.9";
  assert.ok(validateHubIndex(badLatest).some((issue) => /latest/.test(issue)));

  const malformedLatest = structuredClone(index);
  malformedLatest.workflows[0].latest = "not-a-version";
  assert.ok(validateHubIndex(malformedLatest).some((issue) => /latest: must be strict semantic versioning/.test(issue)));

  const traversal = structuredClone(index);
  traversal.workflows[0].versions[0].path = `workflows/${pkg.id}/${pkg.version}/../../escape.json`;
  assert.ok(validateHubIndex(traversal).some((issue) => /path/.test(issue)));

  const duplicate = structuredClone(index);
  duplicate.workflows.push(structuredClone(entry));
  assert.ok(validateHubIndex(duplicate).some((issue) => /duplicate workflow id/.test(issue)));
});

test("protocol validators reject local-only fields, path traversal, unsafe tags and invalid metadata", async () => {
  const { flow } = await fixture();
  const pkg = packageFor(flow);

  const localField = structuredClone(pkg);
  localField.flow.docRoot = "C:\\Users\\someone\\private-workflow";
  assert.throws(() => assertWorkflowPackage(localField), /local-only field/);

  const nestedDoc = structuredClone(pkg);
  nestedDoc.flow.docs["input"] = "../outside.md";
  assert.throws(() => assertWorkflowPackage(nestedDoc), /document path|invalid/i);

  const deviceNameDoc = structuredClone(pkg);
  deviceNameDoc.flow.docs["input"] = "CON.md";
  assert.throws(() => assertWorkflowPackage(deviceNameDoc), /flow\.docs\.input: use a safe relative Markdown path/);

  const invalidCharacterDoc = structuredClone(pkg);
  invalidCharacterDoc.flow.docs["input"] = "bad?name.md";
  assert.throws(() => assertWorkflowPackage(invalidCharacterDoc), /flow\.docs\.input: use a safe relative Markdown path/);

  const wrongFlowIdentity = structuredClone(pkg);
  wrongFlowIdentity.flow.id = "another-id";
  assert.throws(() => assertWorkflowPackage(wrongFlowIdentity), /flow.id/);

  const wrongProtocol = structuredClone(pkg);
  wrongProtocol.protocol = "deepseek-flow-workflow/2";
  assert.throws(() => assertWorkflowPackage(wrongProtocol), /protocol/);

  assert.throws(() => packageFor(flow, { workflowId: "Bad ID" }), /workflowId/);
  assert.throws(() => packageFor(flow, { version: "1.0" }), /version/);
  assert.throws(() => packageFor(flow, { category: "unknown" }), /category/);
  assert.throws(() => packageFor(flow, { license: "not-a-license" }), /license/);
  assert.throws(() => packageFor(flow, { readme: "too short" }), /readme/);
  assert.throws(() => packageFor(flow, { tags: ["Not Valid"] }), /tags/);
  assert.ok(validateUploadMetadata(metadata({ tags: ["Not Valid"] })).length > 0);

  const nestedFlowMetadata = { ...metadata(), unknown: true };
  assert.ok(validateUploadMetadata(nestedFlowMetadata).some((issue) => /unknown field/.test(issue)));
  assert.deepEqual(normalizeHubTags([" Research ", "research", "Writing"]), ["research", "writing"]);
});

test("semver ordering, plugin compatibility and id normalization are strict", () => {
  assert.equal(compareSemver("1.0.0", "1.0.0"), 0);
  assert.equal(compareSemver("1.0.10", "1.0.2"), 1);
  assert.equal(compareSemver("2.0.0", "1.99.99"), 1);
  assert.equal(compareSemver("1.2.0", "1.10.0"), -1);
  assert.throws(() => compareSemver("v1.0.0", "1.0.0"));
  assert.equal(pluginSatisfies("0.10.0", "0.10.0"), true);
  assert.equal(pluginSatisfies("0.10.0", "0.11.0"), false);
  assert.equal(pluginSatisfies("1.0.0", "0.10.0"), true);
  assert.equal(pluginSatisfies("bad", "0.10.0"), false);
  assert.equal(slugifyWorkflowId("Research Brief v2"), "research-brief-v2");
  assert.equal(slugifyWorkflowId("研究简报"), "workflow");
  assert.equal(slugifyWorkflowId("---"), "workflow");
  assert.equal(slugifyWorkflowId("a".repeat(80)).length, 48);
});
