// Browser-only fixture used by scripts/hub-ui-smoke.mjs. It mounts the real
// HubPanel and exercises its UI against an in-memory mock of the Host RPCs.
import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import { HubPanel, HubViewSwitch } from "../src/client/hub-panel.js";
import { styles } from "../src/client/styles.js";
import { mergeHubDownloads } from "../src/client/hub-search.js";

const style = document.createElement("style");
style.textContent = styles + `
:root{--dsw-alias-border-l1:#d0d5dd;--dsw-alias-border-l2:#98a2b3;--dsw-alias-bg-base:#f5f6f8;--dsw-alias-bg-layer-1:#ffffff;--dsw-alias-bg-layer-2:#f2f4f7;--dsw-alias-brand-primary:#4d6bfe;--dsw-alias-state-business-primary:#4d6bfe;--dsw-alias-label-primary-inverse:#ffffff;--dsw-alias-label-primary:#101828;--dsw-alias-label-secondary:#475467;--dsw-alias-state-success-primary:#067647;--dsw-alias-state-warn-primary:#b54708;--dsw-alias-state-error-primary:#b42318}
html,body,#root{margin:0;height:100%;background:#f5f6f8}
#studio-canvas{padding:20px;color:#475467}
`;
document.head.append(style);

const checksumA = "a".repeat(64);
const checksumB = "b".repeat(64);
const alpha = {
  id: "alpha-flow", name: "Alpha Research Loop", description: "A structured research workflow for careful, evidence-driven analysis.", category: "research",
  tags: ["research", "evidence"], license: "MIT", author: { github: "kanghelyu", name: "Kang He" }, latest: "1.2.0",
  versions: [
    { version: "1.2.0", publishedAt: "2026-12-20T12:00:00.000Z", minPluginVersion: "0.10.0", checksum: checksumA, size: 2048, path: "packages/alpha-flow/1.2.0.json" },
    { version: "1.0.0", publishedAt: "2026-12-01T12:00:00.000Z", minPluginVersion: "0.10.0", checksum: checksumA, size: 1800, path: "packages/alpha-flow/1.0.0.json" }
  ]
};
const beta = {
  id: "beta-builder", name: "Beta Release Builder", description: "A practical release checklist workflow with review gates and handoffs.", category: "engineering",
  tags: ["release", "ci"], license: "Apache-2.0", author: { github: "octocat" }, latest: "2.0.0",
  versions: [
    { version: "2.0.0", publishedAt: "2026-12-21T12:00:00.000Z", minPluginVersion: "0.10.0", checksum: checksumB, size: 4096, path: "packages/beta-builder/2.0.0.json" }
  ]
};
const catalog = { repositoryUrl: "https://github.com/kanghelyu/deepseek-flow-hub", pluginVersion: "0.10.0", workflows: [alpha, beta] };

const state = {
  failCatalog: false, failPreview: false, failSubmissions: false, failUpload: false, failUploadCode: null, blockInstall: false, unrecordedUpload: false,
  uploadDelay: 0, catalogForces: [], calls: [], installedEvents: [],
  // Measured downloads served through hubCatalog's stats/catalog merge. Tests can
  // set an entry to null (unmeasured) or flip legacyHost to omit downloads/stats.
  downloads: { "alpha-flow": 1280, "beta-builder": 0 },
  legacyHost: false,
  installed: [{ workflowId: "alpha-flow", localFlowId: "hub--alpha-flow", version: "1.0.0", revision: 3, modified: false }],
  submissions: [
    { id: "s0", prNumber: 17, workflowId: "beta-builder", version: "2.0.0", name: "Beta Release Builder", status: "merged", submittedAt: "2026-12-17T10:00:00.000Z", updatedAt: "2026-12-18T10:00:00.000Z", prUrl: "https://github.com/kanghelyu/deepseek-flow-hub/pull/17" }
  ]
};
window.__state = state;

const compareSemver = (a, b) => {
  const pa = a.split(/[.-]/).map((part) => Number.parseInt(part, 10) || 0);
  const pb = b.split(/[.-]/).map((part) => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = (value) => JSON.parse(JSON.stringify(value));

// Mirrors the Host's hubCatalog result: measured download counts are merged
// from the stats document into catalog entries; older Hosts send neither.
const hubCatalogPayload = () => {
  const stats = state.legacyHost ? null : {
    schema: 1,
    generatedAt: "2026-12-22T08:00:00.000Z",
    workflows: Object.fromEntries(
      Object.entries(state.downloads)
        .filter(([, downloads]) => typeof downloads === "number")
        .map(([id, downloads]) => [id, {
          downloads,
          versions: id === "alpha-flow" ? { "1.2.0": 1180, "1.0.0": 100 } : { "2.0.0": 0 }
        }])
    )
  };
  const workflows = state.legacyHost
    ? clone(catalog.workflows)
    : mergeHubDownloads(clone(catalog.workflows), stats);
  return {
    catalog: { ...clone(catalog), workflows },
    installed: clone(state.installed), stale: false, pluginVersion: "0.10.0",
    repositoryUrl: catalog.repositoryUrl,
    ...(stats ? { stats } : {})
  };
};

const call = async (endpoint, request = {}) => {
  state.calls.push({ endpoint, request: clone(request) });
  if (endpoint === "hubCatalog") {
    if (request.force) state.catalogForces.push(request.force);
    if (state.failCatalog) throw new Error("HUB_UNAVAILABLE: offline fixture");
    return hubCatalogPayload();
  }
  if (endpoint === "hubPreviewInstall") {
    if (state.failPreview) throw new Error("HUB_DOWNLOAD_FAILED: preview fixture");
    const entry = catalog.workflows.find((item) => item.id === request.workflowId);
    if (!entry) throw new Error("HUB_WORKFLOW_NOT_FOUND: missing fixture workflow");
    const release = entry.versions.find((item) => item.version === request.version) ?? entry.versions.find((item) => item.version === entry.latest);
    const installed = state.installed.find((item) => item.workflowId === request.workflowId) ?? null;
    const readme = request.workflowId === "alpha-flow"
      ? "# Alpha Research Loop\n\n<img src=x onerror=\"window.__xss=1\">\n<script>window.__xss=2</script>\n\nUse the real evidence."
      : "# Beta Release Builder\n\nRun every gate before release.";
    const overwriteToken = installed
      ? `fixture-docs:${entry.id}:${installed.revision}:${installed.version}:${Boolean(installed.modified)}`
      : null;
    return {
      workflowId: entry.id, targetFlowId: `hub--${entry.id}`, workflow: clone(entry), release: clone(release),
      package: { id: entry.id, version: release.version, name: entry.name, description: entry.description, readme },
      bundle: { checksum: release.checksum, size: release.size, cached: false, stale: false, warnings: request.version === "1.0.0" ? ["Fixture preview warning"] : [] },
      compatible: true, pluginVersion: "0.10.0", installed: installed ? clone(installed) : null,
      conflict: installed ? (installed.modified ? "modified" : "installed") : null, exists: Boolean(installed),
      overwriteToken,
      canOverwrite: Boolean(installed), alreadyLatest: installed ? compareSemver(installed.version, entry.latest) >= 0 : false,
      updateAvailable: installed ? compareSemver(installed.version, entry.latest) < 0 : false,
      isDowngrade: installed ? compareSemver(release.version, installed.version) < 0 : false
    };
  }
  if (endpoint === "hubInstall") {
    const entry = catalog.workflows.find((item) => item.id === request.workflowId);
    const release = entry.versions.find((item) => item.version === request.version);
    const existing = state.installed.find((item) => item.workflowId === request.workflowId) ?? null;
    if (existing && request.overwrite !== true) throw new Error("HUB_FLOW_EXISTS: already installed in fixture");
    if (existing && request.overwrite === true && request.expectedRevision !== existing.revision) throw new Error("HUB_FLOW_CHANGED: revision conflict in fixture");
    if (existing && request.overwrite === true && request.overwriteToken !== `fixture-docs:${entry.id}:${existing.revision}:${existing.version}:${Boolean(existing.modified)}`) throw new Error("HUB_FLOW_CHANGED: document state changed in fixture");
    if (existing) {
      existing.version = release.version;
      existing.revision += 1;
      existing.modified = false;
    } else {
      state.installed.push({ workflowId: entry.id, localFlowId: `hub--${entry.id}`, version: release.version, revision: 1, modified: false });
    }
    const flow = { id: `hub--${entry.id}`, name: entry.name, revision: existing?.revision ?? 1 };
    state.installedEvents.push(flow.id);
    return { ok: true, flow, workflow: clone(entry), release: clone(release) };
  }
  if (endpoint === "hubPrepareUpload") {
    return { flowId: request.flowId, nameSuggestion: "My Local Flow", workflowIdSuggestion: "my-local-flow", descriptionSuggestion: "A local workflow ready for explicit review.", nodeCount: 3, edgeCount: 2, docCount: 2, language: "en", revision: 1 };
  }
  if (endpoint === "hubUpload") {
    if (request.consent !== true) throw new Error("HUB_UPLOAD_CONSENT_REQUIRED: consent fixture");
    if (state.uploadDelay) await delay(state.uploadDelay);
    if (state.failUpload) throw new Error(`${state.failUploadCode || "HUB_GITHUB_AUTH"}: GitHub rejected the token`);
    const submission = {
      id: "s1", prNumber: 42, prUrl: "https://github.com/kanghelyu/deepseek-flow-hub/pull/42", status: "pending",
      workflowId: request.metadata.workflowId, version: request.metadata.version, name: request.metadata.name,
      submittedAt: "2026-12-20T16:00:00.000Z", updatedAt: "2026-12-20T16:00:00.000Z"
    };
    state.submissions.unshift(submission);
    return {
      ok: true, submission: clone(submission), package: clone(request.metadata),
      recorded: !state.unrecordedUpload,
      warnings: state.unrecordedUpload ? ["Local review status was not saved."] : []
    };
  }
  if (endpoint === "hubSubmissions") {
    if (state.failSubmissions) throw new Error("HUB_GITHUB_RESPONSE: submissions fixture");
    return { submissions: clone(state.submissions) };
  }
  throw new Error(`Unexpected endpoint ${endpoint}`);
};

const localFlows = [{ id: "flow-1", sessionId: "sess-1", name: "My Local Flow" }];

function App() {
  const [view, setView] = useState("hub");
  const [hubMounted, setHubMounted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [language, setLanguage] = useState("en");
  window.__setLanguage = setLanguage;
  window.__setView = setView;
  window.__unmountHub = () => {
    setHubMounted(false);
    setView("studio");
  };
  const hubOpen = view === "hub";
  const stableCall = useCallback((endpoint, request) => call(endpoint, request), []);
  return (
    <div className="deepseek-flow-root" style={{ height: "100vh" }}>
      <div className={`df-studio${hubOpen ? " is-hub" : ""}`} style={{ height: "100%" }}>
        <div className={`df-toolbar${hubOpen ? " df-toolbar--hub" : ""}`}>
          <span className="df-toolbar__brand">{hubOpen ? "DeepSeek Flow" : "Fixture Studio"}</span>
          <span className="df-toolbar__spacer" />
          <HubViewSwitch
            language={language}
            active={hubOpen}
            busy={busy}
            compact={false}
            onChange={(next) => {
              if (next) setHubMounted(true);
              setView(next ? "hub" : "studio");
            }}
          />
        </div>
        <div className="df-studio-body" hidden={hubOpen}>
          <div id="studio-canvas" style={{ gridColumn: "1/-1" }}>Studio canvas</div>
        </div>
        {hubMounted ? (
        <HubPanel
          hidden={!hubOpen}
          call={stableCall}
          language={language}
          sessionId="sess-1"
          initialFlowId="flow-1"
          flows={localFlows}
          onBusyChange={setBusy}
          onInstalled={(flow) => state.installedEvents.push(`ui:${flow.id}`)}
          beforeInstall={() => !state.blockInstall}
        />
        ) : null}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
