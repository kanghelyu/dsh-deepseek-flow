// Public DeepSeek Flow Hub protocol, v1. This module is intentionally free of
// Node APIs: the Host uses it for enforcement and Studio uses the same rules
// to give immediate feedback before an upload is prepared.

import { validateFlow } from "./flow-validation.js";

export const HUB_PROTOCOL = "deepseek-flow-workflow/1";
export const HUB_INDEX_SCHEMA = 1;
export const HUB_REPOSITORY = "kanghelyu/deepseek-flow-hub";
export const HUB_REPOSITORY_URL = `https://github.com/${HUB_REPOSITORY}`;
export const HUB_RAW_BASE = `https://raw.githubusercontent.com/${HUB_REPOSITORY}/main`;
export const HUB_MIRROR_BASE = `https://cdn.jsdelivr.net/gh/${HUB_REPOSITORY}@main`;
// Public site (GitHub Pages, custom domain). Download statistics are published
// here by the Pages workflow and do not exist on main: main is protected and
// the workflow never pushes to it.
export const HUB_SITE_BASE = "https://kanghelyu.org/deepseek-flow-hub/";
export const HUB_CATEGORIES = ["general", "research", "engineering", "writing", "data", "automation", "education", "productivity"];
export const HUB_LICENSES = ["MITNC-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"];

export const HUB_LIMITS = Object.freeze({
  idLength: 48,
  nameLength: 80,
  shortDescriptionLength: 280,
  longDescriptionLength: 4000,
  readmeLength: 20000,
  nameDocumentLength: 80000,
  tagCount: 8,
  tagLength: 24,
  nodes: 64,
  edges: 160,
  packageBytes: 1048576,
  indexBytes: 2097152
});

const PACKAGE_KEYS = new Set([
  "protocol", "id", "name", "version", "description", "author", "license",
  "category", "tags", "publishedAt", "minPluginVersion", "readme", "flow"
]);
const FLOW_KEYS = new Set([
  "id", "name", "description", "language", "rsi", "nodes", "edges", "inputs", "outputs",
  "order", "docs", "workflowDoc", "workflowContent", "skillName", "skillDisplayName", "skillDescription"
]);
const LOCAL_FLOW_KEYS = new Set([
  "docRoot", "sessionId", "revision", "originalRevision", "revisionSource", "documentBase",
  "skillPath", "createdAt", "updatedAt", "workflowStructureSignature"
]);
const NODE_KINDS = new Set(["input", "agent", "mapAgent", "condition", "merge", "output"]);

const ID_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const TAG_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const GITHUB_LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

// JSON.stringify cannot inspect an object's prototype, but a browser payload
// can. Structured cloning in Typert gives us JSON objects; these checks keep
// the pure validator safe when called directly in tests as well.
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value, min, max) => typeof value === "string" && value.trim().length >= min && textLength(value) <= max;
const textLength = (value) => Array.from(value).length;
const hasBadControl = (value) => CONTROL_RE.test(value);
const isPlainObject = (value) => {
  if (!isObject(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const oneLine = (value) => typeof value === "string" && !/[\r\n\t]/.test(value) && !hasBadControl(value);

export function isValidHubId(value) {
  return typeof value === "string" && value.length >= 2 && value.length <= HUB_LIMITS.idLength && ID_RE.test(value);
}

export function isValidSemver(value) {
  return typeof value === "string" && SEMVER_RE.test(value);
}

export function compareSemver(left, right) {
  if (!isValidSemver(left) || !isValidSemver(right)) throw new Error("Expected strict semantic versions (major.minor.patch).");
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}

export function pluginSatisfies(currentVersion, minimumVersion) {
  try {
    return compareSemver(currentVersion, minimumVersion) >= 0;
  } catch {
    return false;
  }
}

export function slugifyWorkflowId(value) {
  const slug = String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, HUB_LIMITS.idLength)
    .replace(/-+$/g, "");
  return isValidHubId(slug) ? slug : "workflow";
}

export function validateHubTags(tags) {
  if (!Array.isArray(tags) || tags.length < 1) return ["tags: add at least one tag"];
  if (tags.length > HUB_LIMITS.tagCount) return [`tags: at most ${HUB_LIMITS.tagCount} tags are allowed`];
  const errors = [];
  const seen = new Set();
  for (let index = 0; index < tags.length; index += 1) {
    const tag = tags[index];
    if (typeof tag !== "string" || !TAG_RE.test(tag) || tag.length > HUB_LIMITS.tagLength) {
      errors.push(`tags[${index}]: use lowercase letters, digits or single hyphens (1-${HUB_LIMITS.tagLength} characters)`);
    } else if (seen.has(tag)) {
      errors.push(`tags[${index}]: duplicate tag "${tag}"`);
    }
    seen.add(tag);
  }
  return errors;
}

export function normalizeHubTags(tags) {
  if (!Array.isArray(tags)) return [];
  return [...new Set(tags.map((tag) => String(tag ?? "").trim().toLowerCase()))];
}

function validateIdentityFields(pkg, options = {}) {
  const errors = [];
  const prefix = options.prefix ?? "";
  if (!isValidHubId(pkg.id)) errors.push(`${prefix}id: use 2-${HUB_LIMITS.idLength} lowercase letters, digits or single hyphens`);
  if (!isText(pkg.name, 2, HUB_LIMITS.nameLength) || !oneLine(pkg.name) || pkg.name !== pkg.name.trim()) {
    errors.push(`${prefix}name: use a trimmed single-line name (2-${HUB_LIMITS.nameLength} characters)`);
  }
  if (!isText(pkg.description, 10, HUB_LIMITS.shortDescriptionLength) || !oneLine(pkg.description) || pkg.description !== pkg.description.trim()) {
    errors.push(`${prefix}description: use a trimmed single-line summary (10-${HUB_LIMITS.shortDescriptionLength} characters)`);
  }
  if (!isObject(pkg.author) || typeof pkg.author.github !== "string" || !GITHUB_LOGIN_RE.test(pkg.author.github)) {
    errors.push(`${prefix}author.github: provide a valid GitHub login`);
  } else {
    for (const key of Object.keys(pkg.author)) {
      if (key !== "github" && key !== "name") errors.push(`${prefix}author: unknown field "${key}"`);
    }
    if (pkg.author.name !== undefined && (!isText(pkg.author.name, 1, HUB_LIMITS.nameLength) || !oneLine(pkg.author.name) || pkg.author.name !== pkg.author.name.trim())) {
      errors.push(`${prefix}author.name: use a trimmed single-line display name`);
    }
  }
  if (!HUB_LICENSES.includes(pkg.license)) errors.push(`${prefix}license: choose one of ${HUB_LICENSES.join(", ")}`);
  if (!HUB_CATEGORIES.includes(pkg.category)) errors.push(`${prefix}category: choose one of ${HUB_CATEGORIES.join(", ")}`);
  errors.push(...validateHubTags(pkg.tags));
  return errors;
}

export function validateUploadMetadata(metadata) {
  const errors = [];
  if (!isPlainObject(metadata)) return ["metadata must be an object"];
  const allowed = new Set(["workflowId", "name", "version", "description", "readme", "category", "tags", "license", "authorName"]);
  for (const key of Object.keys(metadata)) if (!allowed.has(key)) errors.push(`metadata: unknown field "${key}"`);
  if (!isValidHubId(metadata.workflowId)) errors.push(`workflowId: use 2-${HUB_LIMITS.idLength} lowercase letters, digits or single hyphens`);
  if (!isValidSemver(metadata.version)) errors.push("version: use strict semantic versioning such as 1.0.0");
  errors.push(...validateIdentityFields({
    id: metadata.workflowId,
    name: metadata.name,
    description: metadata.description,
    author: { github: "placeholder", ...(metadata.authorName ? { name: metadata.authorName } : {}) },
    license: metadata.license,
    category: metadata.category,
    tags: metadata.tags
  }, { prefix: "metadata." }));
  if (!isText(metadata.readme, 20, HUB_LIMITS.readmeLength)) {
    errors.push(`readme: write at least 20 characters and at most ${HUB_LIMITS.readmeLength} characters`);
  } else if (hasBadControl(metadata.readme) && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(metadata.readme)) {
    errors.push("readme: contains unsupported control characters");
  }
  return [...new Set(errors)];
}

function safeRelativeMarkdownPath(value) {
  if (typeof value !== "string" || !value || value.length > 300 || value !== value.trim() || value.includes("\\") || value.includes(":") || hasBadControl(value)) return false;
  if (/[<>"|?*]/.test(value)) return false;
  if (value.startsWith("/") || !value.toLowerCase().endsWith(".md")) return false;
  const segments = value.split("/");
  return segments.every((segment) => segment.length > 0 && segment.length <= 120 && segment !== "." && segment !== ".."
    && !segment.endsWith(".") && !segment.endsWith(" ")
    // Windows device names (CON, NUL, COM1...) cannot be created as files or
    // folders even with an extension; reject them in the shared protocol.
    && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment));
}

function validateFlowForPackage(flow, pkg) {
  const errors = [];
  if (!isPlainObject(flow)) return ["flow: must be an object"];
  for (const key of Object.keys(flow)) {
    if (LOCAL_FLOW_KEYS.has(key)) errors.push(`flow.${key}: local-only field must not be published`);
    else if (!FLOW_KEYS.has(key)) errors.push(`flow.${key}: unsupported field in protocol v1`);
  }
  if (flow.id !== pkg.id) errors.push("flow.id: must equal the package id");
  if (flow.name !== pkg.name) errors.push("flow.name: must equal the package name");
  if (flow.description !== pkg.description) errors.push("flow.description: must equal the package description");
  if (flow.skillName !== pkg.id) errors.push("flow.skillName: must equal the package id");
  if (typeof flow.skillDisplayName !== "string" || !/^DSF-\S/.test(flow.skillDisplayName) || !oneLine(flow.skillDisplayName) || textLength(flow.skillDisplayName) > 120) {
    errors.push("flow.skillDisplayName: use a single-line DSF-* skill name");
  }
  if (flow.skillDescription !== undefined && (!isText(flow.skillDescription, 1, HUB_LIMITS.shortDescriptionLength) || !oneLine(flow.skillDescription))) {
    errors.push("flow.skillDescription: use a single-line skill summary");
  }
  if (flow.language !== "zh" && flow.language !== "en") errors.push("flow.language: use zh or en");
  if (!Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) {
    errors.push("flow.nodes and flow.edges: must be arrays");
    return errors;
  }
  if (flow.nodes.length < 2 || flow.nodes.length > HUB_LIMITS.nodes) errors.push(`flow.nodes: use 2-${HUB_LIMITS.nodes} nodes`);
  if (flow.edges.length > HUB_LIMITS.edges) errors.push(`flow.edges: at most ${HUB_LIMITS.edges} edges are allowed`);
  if (!isText(flow.workflowContent, 1, HUB_LIMITS.nameDocumentLength)) errors.push(`flow.workflowContent: provide the WORKFLOW.md entry document (1-${HUB_LIMITS.nameDocumentLength} characters)`);
  const workflowDoc = flow.workflowDoc;
  if (!safeRelativeMarkdownPath(workflowDoc)) errors.push("flow.workflowDoc: use a safe relative Markdown path");
  else if (workflowDoc.toLowerCase() === "skill.md") errors.push("flow.workflowDoc: must not be SKILL.md");
  if (!isPlainObject(flow.docs)) {
    errors.push("flow.docs: include a STEP.md binding for every node");
  } else {
    const docPaths = new Set();
    const reserved = new Set([String(workflowDoc).toLowerCase(), "skill.md"]);
    for (const node of flow.nodes) {
      if (!isObject(node) || typeof node.id !== "string") continue;
      const docPath = flow.docs[node.id];
      if (!safeRelativeMarkdownPath(docPath)) {
        errors.push(`flow.docs.${node.id}: use a safe relative Markdown path`);
        continue;
      }
      const lower = docPath.toLowerCase();
      if (reserved.has(lower)) errors.push(`flow.docs.${node.id}: must not overwrite the workflow or SKILL document`);
      if (docPaths.has(lower)) errors.push(`flow.docs.${node.id}: duplicates another node document path`);
      docPaths.add(lower);
    }
    for (const key of Object.keys(flow.docs)) {
      if (!flow.nodes.some((node) => isObject(node) && node.id === key)) errors.push(`flow.docs.${key}: has no matching node`);
    }
  }
  if (flow.order !== undefined) {
    if (!Array.isArray(flow.order) || flow.order.length !== flow.nodes.length) errors.push("flow.order: must list every node exactly once");
    else if (new Set(flow.order).size !== flow.order.length || flow.order.some((id) => !flow.nodes.some((node) => isObject(node) && node.id === id))) errors.push("flow.order: must list every node exactly once");
  }
  if (flow.rsi !== undefined && !isPlainObject(flow.rsi)) errors.push("flow.rsi: must be an object");
  for (const node of flow.nodes) {
    if (!isObject(node)) continue;
    if (!NODE_KINDS.has(node.kind)) errors.push(`flow node ${String(node.id ?? "?")}: unsupported kind`);
    if (node.position !== undefined && (!isObject(node.position) || !Number.isFinite(node.position.x) || !Number.isFinite(node.position.y))) errors.push(`flow node ${String(node.id ?? "?")}: position must have finite x and y`);
    if (node.data !== undefined && !isPlainObject(node.data)) errors.push(`flow node ${String(node.id ?? "?")}: data must be an object`);
    if (isObject(node.data)) {
      for (const key of ["prompt", "instructions"]) {
        if (node.data[key] !== undefined && (typeof node.data[key] !== "string" || node.data[key].length > HUB_LIMITS.nameDocumentLength)) errors.push(`flow node ${String(node.id ?? "?")}: ${key} must be text within the document limit`);
      }
    }
  }
  if (errors.length === 0) {
    try {
      validateFlow(flow);
    } catch (error) {
      errors.push(`flow: ${error?.message ?? String(error)}`);
    }
  }
  return errors;
}

export function validateWorkflowPackage(value) {
  if (!isPlainObject(value)) return ["package: must be a JSON object"];
  let errors = [];
  for (const key of Object.keys(value)) if (!PACKAGE_KEYS.has(key)) errors.push(`package: unknown field "${key}"`);
  if (value.protocol !== HUB_PROTOCOL) errors.push(`protocol: must be "${HUB_PROTOCOL}"`);
  errors.push(...validateIdentityFields(value, { prefix: "package." }));
  if (!isValidSemver(value.version)) errors.push("version: use strict semantic versioning such as 1.0.0");
  if (typeof value.publishedAt !== "string" || !Number.isFinite(Date.parse(value.publishedAt)) || new Date(value.publishedAt).toISOString() !== value.publishedAt) {
    errors.push("publishedAt: use an ISO-8601 UTC timestamp");
  }
  if (!isValidSemver(value.minPluginVersion)) errors.push("minPluginVersion: use strict semantic versioning such as 0.10.0");
  if (!isText(value.readme, 20, HUB_LIMITS.readmeLength) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value.readme ?? "")) {
    errors.push(`readme: write at least 20 characters and at most ${HUB_LIMITS.readmeLength} characters`);
  }
  errors.push(...validateFlowForPackage(value.flow, value));
  let bytes = 0;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    errors.push("package: must be JSON-serializable");
  }
  if (bytes > HUB_LIMITS.packageBytes) errors.push(`package: exceeds the ${HUB_LIMITS.packageBytes}-byte limit`);
  return [...new Set(errors)];
}

export function assertWorkflowPackage(value) {
  const errors = validateWorkflowPackage(value);
  if (errors.length) throw new Error(`Invalid workflow package:\n- ${errors.join("\n- ")}`);
  return value;
}

const cloneJson = (value) => JSON.parse(JSON.stringify(value));

function sanitizePortableFlow(flow) {
  if (!isObject(flow) || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) {
    throw new Error("The saved workflow is missing nodes or edges.");
  }
  const clean = {};
  for (const key of ["language", "rsi", "inputs", "outputs", "order", "docs", "workflowDoc", "workflowContent"]) {
    if (flow[key] !== undefined) clean[key] = cloneJson(flow[key]);
  }
  clean.nodes = flow.nodes.map((node) => {
    const data = isObject(node?.data) ? cloneJson(node.data) : {};
    delete data.docPath;
    delete data.language;
    delete data.workspace;
    delete data.kind;
    return {
      id: node.id,
      kind: node.kind,
      ...(node.position === undefined ? {} : { position: { x: node.position.x, y: node.position.y } }),
      data
    };
  });
  clean.edges = flow.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    ...(edge.sourceHandle === undefined || edge.sourceHandle === null ? {} : { sourceHandle: edge.sourceHandle }),
    ...(edge.targetHandle === undefined || edge.targetHandle === null ? {} : { targetHandle: edge.targetHandle }),
    ...(edge.label === undefined ? {} : { label: edge.label }),
    ...(edge.feedback === undefined ? {} : { feedback: cloneJson(edge.feedback) })
  }));
  if (clean.inputs === undefined) clean.inputs = clean.nodes.filter((node) => node.kind === "input").map((node) => node.id);
  if (clean.outputs === undefined) clean.outputs = clean.nodes.filter((node) => node.kind === "output").map((node) => node.id);
  if (clean.workflowDoc === undefined) clean.workflowDoc = "WORKFLOW.md";
  return clean;
}

// Deterministic JSON makes exact-byte SHA-256 checks straightforward across
// PowerShell, Node, GitHub Actions and browsers. It is used only to author
// packages/indexes; readers always verify the original downloaded bytes.
export function stableStringify(value, space = 2) {
  const indent = typeof space === "number" ? " ".repeat(space) : String(space);
  const seen = new Set();
  const visit = (current, depth) => {
    if (current === null || typeof current !== "object") {
      if (typeof current === "number" && !Number.isFinite(current)) throw new Error("Cannot serialize a non-finite number.");
      return JSON.stringify(current);
    }
    if (typeof current.toJSON === "function") return visit(current.toJSON(), depth);
    if (seen.has(current)) throw new Error("Cannot serialize a circular value.");
    seen.add(current);
    const next = depth + 1;
    if (Array.isArray(current)) {
      const result = current.length === 0 ? "[]" : `[\n${current.map((item) => `${indent.repeat(next)}${visit(item, next)}`).join(",\n")}\n${indent.repeat(depth)}]`;
      seen.delete(current);
      return result;
    }
    const keys = Object.keys(current).filter((key) => current[key] !== undefined);
    const result = keys.length === 0 ? "{}" : `{\n${keys.map((key) => `${indent.repeat(next)}${JSON.stringify(key)}: ${visit(current[key], next)}`).join(",\n")}\n${indent.repeat(depth)}}`;
    seen.delete(current);
    return result;
  };
  return visit(value, 0);
}

export function buildWorkflowPackage({ flow, metadata, author, publishedAt = new Date().toISOString(), minPluginVersion }) {
  const normalizedMetadata = {
    ...metadata,
    workflowId: metadata?.workflowId,
    name: metadata?.name,
    version: metadata?.version,
    description: metadata?.description,
    readme: metadata?.readme,
    category: metadata?.category,
    tags: normalizeHubTags(metadata?.tags),
    license: metadata?.license
  };
  const metadataErrors = validateUploadMetadata(normalizedMetadata);
  if (metadataErrors.length) throw new Error(`Invalid upload metadata:\n- ${metadataErrors.join("\n- ")}`);
  if (!isObject(author) || typeof author.github !== "string" || !GITHUB_LOGIN_RE.test(author.github)) throw new Error("A verified GitHub login is required.");
  const cleanFlow = sanitizePortableFlow(flow);
  const displayName = /^DSF-\S/.test(flow.skillDisplayName ?? "") ? flow.skillDisplayName : `DSF-${normalizedMetadata.name.replace(/^DSF-\s*/i, "")}`;
  Object.assign(cleanFlow, {
    id: normalizedMetadata.workflowId,
    name: normalizedMetadata.name,
    description: normalizedMetadata.description,
    skillName: normalizedMetadata.workflowId,
    skillDisplayName: displayName,
    skillDescription: normalizedMetadata.description
  });
  const pkg = {
    protocol: HUB_PROTOCOL,
    id: normalizedMetadata.workflowId,
    name: normalizedMetadata.name,
    version: normalizedMetadata.version,
    description: normalizedMetadata.description,
    author: { github: author.github, ...(author.name ? { name: author.name } : {}) },
    license: normalizedMetadata.license,
    category: normalizedMetadata.category,
    tags: normalizedMetadata.tags,
    publishedAt: new Date(publishedAt).toISOString(),
    minPluginVersion: minPluginVersion ?? "0.10.0",
    readme: normalizedMetadata.readme.replace(/\r\n/g, "\n").trim(),
    flow: cleanFlow
  };
  assertWorkflowPackage(pkg);
  return pkg;
}

export function packageText(pkg) {
  return `${stableStringify(pkg, 2)}\n`;
}

export function makeCatalogEntry(pkg, { path, checksum, size }) {
  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    author: pkg.author,
    license: pkg.license,
    category: pkg.category,
    tags: pkg.tags,
    latest: pkg.version,
    versions: [{
      version: pkg.version,
      path,
      checksum,
      size,
      publishedAt: pkg.publishedAt,
      minPluginVersion: pkg.minPluginVersion
    }]
  };
}

export function validateHubIndex(value) {
  const errors = [];
  if (!isPlainObject(value)) return ["index: must be a JSON object"];
  for (const key of Object.keys(value)) if (!["schema", "generatedAt", "workflows"].includes(key)) errors.push(`index: unknown field "${key}"`);
  if (value.schema !== HUB_INDEX_SCHEMA) errors.push(`index.schema: must be ${HUB_INDEX_SCHEMA}`);
  if (typeof value.generatedAt !== "string" || !Number.isFinite(Date.parse(value.generatedAt))) errors.push("index.generatedAt: must be an ISO timestamp");
  if (!Array.isArray(value.workflows)) {
    errors.push("index.workflows: must be an array");
    return errors;
  }
  const ids = new Set();
  const paths = new Set();
  for (let index = 0; index < value.workflows.length; index += 1) {
    const entry = value.workflows[index];
    const where = `workflows[${index}]`;
    if (!isPlainObject(entry)) {
      errors.push(`${where}: must be an object`);
      continue;
    }
    for (const key of Object.keys(entry)) {
      if (!["id", "name", "description", "author", "license", "category", "tags", "latest", "versions"].includes(key)) errors.push(`${where}: unknown field "${key}"`);
    }
    errors.push(...validateIdentityFields({ ...entry, tags: entry.tags }, { prefix: `${where}.` }).map((message) => message.replace("package.", "")));
    if (ids.has(entry.id)) errors.push(`${where}.id: duplicate workflow id "${entry.id}"`);
    ids.add(entry.id);
    if (!Array.isArray(entry.versions) || entry.versions.length === 0) {
      errors.push(`${where}.versions: include at least one published version`);
      continue;
    }
    let newest = null;
    for (let versionIndex = 0; versionIndex < entry.versions.length; versionIndex += 1) {
      const release = entry.versions[versionIndex];
      const at = `${where}.versions[${versionIndex}]`;
      if (!isPlainObject(release)) {
        errors.push(`${at}: must be an object`);
        continue;
      }
      for (const key of Object.keys(release)) {
        if (!["version", "path", "checksum", "size", "publishedAt", "minPluginVersion"].includes(key)) errors.push(`${at}: unknown field "${key}"`);
      }
      if (!isValidSemver(release.version)) errors.push(`${at}.version: must be strict semantic versioning`);
      if (typeof release.path !== "string" || !safePackagePath(release.path) || !release.path.startsWith(`workflows/${entry.id}/`) || !release.path.endsWith(`/${release.version}.json`)) {
        errors.push(`${at}.path: expected workflows/${entry.id}/${release.version}.json`);
      } else if (paths.has(release.path.toLowerCase())) errors.push(`${at}.path: duplicate package path`);
      else paths.add(release.path.toLowerCase());
      if (typeof release.checksum !== "string" || !SHA256_RE.test(release.checksum)) errors.push(`${at}.checksum: expected 64 lowercase hexadecimal characters`);
      if (!Number.isInteger(release.size) || release.size <= 0 || release.size > HUB_LIMITS.packageBytes) errors.push(`${at}.size: expected a positive package byte count within the limit`);
      if (typeof release.publishedAt !== "string" || !Number.isFinite(Date.parse(release.publishedAt))) errors.push(`${at}.publishedAt: must be an ISO timestamp`);
      if (!isValidSemver(release.minPluginVersion)) errors.push(`${at}.minPluginVersion: must be strict semantic versioning`);
      if (isValidSemver(release.version) && (!newest || compareSemver(release.version, newest) > 0)) newest = release.version;
    }
    if (new Set(entry.versions.map((release) => release?.version)).size !== entry.versions.length) errors.push(`${where}.versions: duplicate versions are not allowed`);
    if (!isValidSemver(entry.latest)) errors.push(`${where}.latest: must be strict semantic versioning`);
    else if (newest && entry.latest !== newest) errors.push(`${where}.latest: must equal the highest published version (${newest})`);
  }
  return [...new Set(errors)];
}

function safePackagePath(value) {
  if (typeof value !== "string" || value.length > 200 || value.startsWith("/") || value.includes("\\") || value.includes(":") || /[?#]/.test(value) || CONTROL_RE.test(value)) return false;
  const segments = value.split("/");
  return segments.length >= 3 && segments.every((segment) => segment && segment !== "." && segment !== "..");
}

export function assertHubIndex(value) {
  const errors = validateHubIndex(value);
  if (errors.length) throw new Error(`Invalid workflow hub index:\n- ${errors.join("\n- ")}`);
  return value;
}

export function buildHubIndex(entries, generatedAt = new Date().toISOString()) {
  return { schema: HUB_INDEX_SCHEMA, generatedAt, workflows: entries };
}

export const hubProtocolInternals = {
  safeRelativeMarkdownPath,
  safePackagePath,
  sanitizePortableFlow,
  isPlainObject,
  oneLine
};
