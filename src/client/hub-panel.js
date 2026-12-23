// Public Workflow Hub panel. All network and filesystem work happens in the
// Host's WorkflowHubService; this module only renders state and sends RPCs.
// It deliberately renders public READMEs as plain text (never HTML) and keeps
// publication behind an explicit, unchecked-by-default confirmation.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hubCopy, hubErrorText, isHubCatalogStale } from "./hub-copy.js";
import {
  HUB_SORT_OPTIONS, entryDownloadCount, formatHubDownloads, formatHubDownloadsExact,
  hasHubQuery, rankHubWorkflows, suggestedHubSort
} from "./hub-search.js";

// A hoisted wrapper keeps the dependency-free offline bundle from reading
// React before the entry module has initialized it.
function e(...args) { return React.createElement(...args); }
const HUB_REPOSITORY_URL = "https://github.com/kanghelyu/deepseek-flow-hub";
const HUB_LICENSE_OPTIONS = ["MITNC-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"];
const SORT_COPY_KEYS = Object.freeze({
  hot: "sortHot", newest: "sortNewest", relevance: "sortRelevance", name: "sortName"
});

// Shared by the Studio toolbar and the browser fixture. The Hub is an in-app
// view, never a separate window: the active Studio view keeps its toolbar,
// while the Hub replaces the canvas and side panels in the same main area.
export function HubViewSwitch({ language, active, busy, compact, onChange }) {
  const copy = hubCopy(language);
  const locked = active && busy;
  return e("div", { className: "df-viewswitch", role: "group", "aria-label": copy.viewSwitchLabel },
    e("button", {
      type: "button", className: "df-viewswitch__btn", "data-df-action": "view-studio",
      "aria-pressed": !active, title: locked ? copy.hubBusyHint : copy.viewStudioTitle,
      disabled: locked, onClick: () => onChange?.(false)
    }, copy.viewStudio),
    e("button", {
      type: "button", className: "df-viewswitch__btn", "data-df-action": "view-hub",
      "aria-pressed": Boolean(active), title: copy.entryTitle,
      onClick: () => onChange?.(true)
    }, compact ? copy.entryShort : copy.entry)
  );
}

function formatDate(value, language) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", {
      year: "numeric", month: "short", day: "numeric"
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatSize(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function downloadIcon() {
  return e("svg", {
    className: "df-hub-download-icon", viewBox: "0 0 12 12", width: "11", height: "11",
    "aria-hidden": "true", focusable: "false"
  }, e("path", {
    d: "M6 1.5v6.1M3.6 5.2 6 7.6l2.4-2.4M2.2 9.8h7.6",
    fill: "none", stroke: "currentColor", strokeWidth: "1.35",
    strokeLinecap: "round", strokeLinejoin: "round"
  }));
}

// Compact measured-download stat for catalog cards. Unmeasured entries render
// nothing at all so hosts without stats keep the original card layout.
function downloadBadge(entry, copy) {
  const downloads = entryDownloadCount(entry);
  if (downloads === null) return null;
  const exact = formatHubDownloadsExact(downloads);
  const label = copy.downloadsCount(exact);
  return e("span", {
    className: "df-hub-downloads", role: "img", title: label, "aria-label": label
  }, downloadIcon(), e("span", { "aria-hidden": "true" }, formatHubDownloads(downloads)));
}

// Detail metric cell: exact measured count, or nothing when unmeasured.
function downloadMeta(entry, copy) {
  const downloads = entryDownloadCount(entry);
  if (downloads === null) return null;
  const exact = formatHubDownloadsExact(downloads);
  return e("div", { className: "df-hub-meta-downloads" },
    e("span", null, copy.downloads),
    e("strong", { title: copy.downloadsCount(exact) }, exact)
  );
}

function parseTags(value) {
  return Array.from(new Set(String(value ?? "").split(/[,，]/).map((tag) => tag.trim().toLowerCase()).filter(Boolean)));
}

function defaultUploadForm(prep) {
  return {
    workflowId: String(prep.workflowIdSuggestion ?? "").slice(0, 48),
    version: "1.0.0",
    name: String(prep.nameSuggestion ?? "").slice(0, 80),
    description: String(prep.descriptionSuggestion ?? "").slice(0, 280),
    category: "general",
    tags: "",
    license: HUB_LICENSE_OPTIONS[0],
    authorName: "",
    readme: "",
    consent: false
  };
}

export function HubPanel({ call, language, sessionId, initialFlowId, flows, onInstalled, beforeInstall, onBusyChange, hidden = false }) {
  const copy = useMemo(() => hubCopy(language), [language]);
  const copyRef = useRef(copy);
  copyRef.current = copy;

  const viewRef = useRef(null);
  const aliveRef = useRef(true);
  const catalogRef = useRef(null);
  const submissionsRef = useRef(null);
  const catalogSeq = useRef(0);
  const previewSeq = useRef(0);
  const prepSeq = useRef(0);
  const submissionsSeq = useRef(0);
  const installingRef = useRef(false);
  const uploadingRef = useRef(false);
  const busyRef = useRef(false);

  const [tab, setTab] = useState("browse");
  const [catalog, setCatalog] = useState(null);
  const [catalogState, setCatalogState] = useState("loading");
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("hot");
  const [sortPinned, setSortPinned] = useState(false);
  const [selection, setSelection] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewState, setPreviewState] = useState("idle");
  const [previewError, setPreviewError] = useState("");
  const [previewNonce, setPreviewNonce] = useState(0);
  const [installing, setInstalling] = useState(false);
  const [installNotice, setInstallNotice] = useState(null);
  const [overwriteConfirm, setOverwriteConfirm] = useState(null);

  const [uploadFlowId, setUploadFlowId] = useState(initialFlowId || null);
  const [prep, setPrep] = useState(null);
  const [prepState, setPrepState] = useState("idle");
  const [prepError, setPrepError] = useState("");
  const [prepareNonce, setPrepareNonce] = useState(0);
  const [uploadForm, setUploadForm] = useState(defaultUploadForm({}));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadResult, setUploadResult] = useState(null);

  const [submissions, setSubmissions] = useState(null);
  const [submissionsState, setSubmissionsState] = useState("idle");
  const [submissionsBusy, setSubmissionsBusy] = useState(false);
  const [submissionsError, setSubmissionsError] = useState("");

  const localFlows = Array.isArray(flows) ? flows : [];
  busyRef.current = installing || uploading;

  const loadCatalog = useCallback(async (force) => {
    const seq = ++catalogSeq.current;
    setCatalogBusy(true);
    setCatalogError("");
    try {
      const result = await call("hubCatalog", { sessionId, force: Boolean(force) });
      if (!aliveRef.current || seq !== catalogSeq.current) return;
      if (!result?.catalog || !Array.isArray(result.catalog.workflows)) throw new Error(copyRef.current.catalogFailedTitle);
      catalogRef.current = result;
      setCatalog(result);
      setCatalogState("ready");
      setPreviewNonce((value) => value + 1);
    } catch (error) {
      if (!aliveRef.current || seq !== catalogSeq.current) return;
      const message = hubErrorText(error, copyRef.current);
      setCatalogError(message);
      setCatalogState(catalogRef.current ? "ready" : "error");
    } finally {
      if (aliveRef.current && seq === catalogSeq.current) setCatalogBusy(false);
    }
  }, [call, sessionId]);

  const loadSubmissions = useCallback(async (refresh) => {
    const seq = ++submissionsSeq.current;
    setSubmissionsBusy(true);
    setSubmissionsError("");
    if (!submissionsRef.current) setSubmissionsState("loading");
    try {
      const result = await call("hubSubmissions", { sessionId, refresh: Boolean(refresh) });
      if (!aliveRef.current || seq !== submissionsSeq.current) return;
      if (!result || !Array.isArray(result.submissions)) throw new Error(copyRef.current.statusErrorTitle);
      submissionsRef.current = result;
      setSubmissions(result);
      setSubmissionsState("ready");
    } catch (error) {
      if (!aliveRef.current || seq !== submissionsSeq.current) return;
      const message = hubErrorText(error, copyRef.current);
      setSubmissionsError(message);
      setSubmissionsState(submissionsRef.current ? "ready" : "error");
    } finally {
      if (aliveRef.current && seq === submissionsSeq.current) setSubmissionsBusy(false);
    }
  }, [call, sessionId]);

  // The Hub is an ordinary in-Studio view. Mounting focuses its landmark so
  // keyboard and screen-reader users enter at the top; unmounting only marks
  // this instance as gone so late RPC responses cannot touch a remounted view.
  useEffect(() => {
    aliveRef.current = true;
    viewRef.current?.focus?.({ preventScroll: true });
    return () => {
      aliveRef.current = false;
      onBusyChange?.(false);
    };
  }, []);

  useEffect(() => {
    onBusyChange?.(installing || uploading);
  }, [installing, uploading, onBusyChange]);

  // Initial catalog load for this Session.
  useEffect(() => {
    void loadCatalog(false);
  }, [loadCatalog]);

  // Keep a valid selection whenever the catalog is replaced/refreshed.
  useEffect(() => {
    if (!catalog) return;
    const list = catalog.catalog?.workflows ?? [];
    setSelection((previous) => {
      const entry = list.find((item) => item.id === previous?.id) ?? list[0];
      if (!entry) return null;
      const release = entry.versions.find((item) => item.version === previous?.version)
        ?? entry.versions.find((item) => item.version === entry.latest)
        ?? entry.versions[0];
      if (!release) return null;
      if (previous && previous.id === entry.id && previous.version === release.version) return previous;
      return { id: entry.id, version: release.version };
    });
  }, [catalog]);

  // Verify and preview the selected release (downloads and checksums on Host).
  useEffect(() => {
    const seq = ++previewSeq.current;
    setOverwriteConfirm(null);
    if (!selection) {
      setPreview(null);
      setPreviewState("idle");
      setPreviewError("");
      return undefined;
    }
    let active = true;
    setPreview(null);
    setPreviewState("loading");
    setPreviewError("");
    call("hubPreviewInstall", { sessionId, workflowId: selection.id, version: selection.version })
      .then((result) => {
        if (!active || seq !== previewSeq.current || !aliveRef.current) return;
        setPreview(result);
        setPreviewState("ready");
      })
      .catch((error) => {
        if (!active || seq !== previewSeq.current || !aliveRef.current) return;
        setPreviewError(hubErrorText(error, copyRef.current));
        setPreviewState("error");
      });
    return () => { active = false; };
  }, [selection?.id, selection?.version, previewNonce, sessionId, call]);

  // Publish tab: make sure a saved local flow is selected.
  useEffect(() => {
    if (tab !== "publish") return;
    if (localFlows.some((flow) => flow.id === uploadFlowId)) return;
    const preferred = localFlows.find((flow) => flow.id === initialFlowId) ?? localFlows[0] ?? null;
    setUploadFlowId(preferred?.id ?? null);
  }, [tab, localFlows, initialFlowId, uploadFlowId]);

  // Build a portable package preview whenever the selected flow changes.
  useEffect(() => {
    const seq = ++prepSeq.current;
    if (tab !== "publish" || !uploadFlowId) {
      setPrep(null);
      setPrepState("idle");
      setPrepError("");
      return undefined;
    }
    let active = true;
    setPrep(null);
    setPrepState("loading");
    setPrepError("");
    setUploadError("");
    call("hubPrepareUpload", { sessionId, flowId: uploadFlowId })
      .then((result) => {
        if (!active || seq !== prepSeq.current || !aliveRef.current) return;
        setPrep(result);
        setUploadForm(defaultUploadForm(result));
        setPrepState("ready");
      })
      .catch((error) => {
        if (!active || seq !== prepSeq.current || !aliveRef.current) return;
        setPrepError(hubErrorText(error, copyRef.current));
        setPrepState("error");
      });
    return () => { active = false; };
  }, [tab, uploadFlowId, prepareNonce, sessionId, call]);

  // Load submission statuses each time the tab is opened.
  useEffect(() => {
    if (tab === "submissions") void loadSubmissions(true);
  }, [tab, loadSubmissions]);

  const workflows = catalog?.catalog?.workflows ?? [];
  const categories = useMemo(() => {
    const seen = new Set();
    for (const item of workflows) if (item.category) seen.add(item.category);
    return Array.from(seen).sort();
  }, [workflows]);

  // "Hot" is the default; relevance is selected automatically while a query is
  // being typed unless the user pinned a sort manually.
  const effectiveSort = useMemo(() => suggestedHubSort(query, sort, sortPinned), [query, sort, sortPinned]);

  const filtered = useMemo(() => {
    const scoped = category === "all" ? workflows : workflows.filter((item) => item.category === category);
    return rankHubWorkflows(scoped, { query, sort: effectiveSort });
  }, [workflows, query, category, effectiveSort]);

  const installedFor = (workflowId) => (catalog?.installed ?? []).find((item) => item.workflowId === workflowId) ?? null;
  const selectedEntry = selection ? workflows.find((item) => item.id === selection.id) ?? null : null;

  function changeTab(next) {
    if (busyRef.current || next === tab) return;
    setTab(next);
  }

  function changeQuery(next) {
    setQuery(next);
    setSort((current) => suggestedHubSort(next, current, sortPinned));
  }

  function changeSort(next) {
    setSort(next);
    setSortPinned(true);
  }

  function selectEntry(entry) {
    if (busyRef.current) return;
    setInstallNotice(null);
    setSelection((previous) => {
      if (previous?.id === entry.id && previous?.version === entry.latest) return previous;
      return { id: entry.id, version: entry.latest };
    });
  }

  function selectVersion(version) {
    if (!selectedEntry || busyRef.current) return;
    setInstallNotice(null);
    setSelection({ id: selectedEntry.id, version });
  }

  async function performInstall(previewData, options = {}) {
    if (installingRef.current || uploadingRef.current) return;
    installingRef.current = true;
    setInstalling(true);
    setOverwriteConfirm(null);
    setInstallNotice(null);
    try {
      if (typeof beforeInstall === "function") {
        const allowed = await beforeInstall(previewData.targetFlowId);
        if (allowed === false) {
          setInstallNotice({ kind: "error", message: copy.dirtyTarget });
          setPreviewNonce((value) => value + 1);
          return;
        }
      }
      const result = await call("hubInstall", {
        sessionId,
        workflowId: previewData.workflowId,
        version: previewData.release.version,
        overwrite: options.overwrite === true,
        expectedRevision: options.overwrite === true ? options.expectedRevision : undefined,
        overwriteToken: options.overwrite === true ? options.overwriteToken : undefined
      });
      if (!result?.ok || !result?.flow?.id) {
        setInstallNotice({ kind: "error", message: copy.installUnconfirmed });
        return;
      }
      if (typeof onInstalled === "function") await onInstalled(result.flow, result);
      setInstallNotice({ kind: "ok", message: copy.installSuccess(result.workflow?.name ?? previewData.workflow.name) });
      await loadCatalog(false);
      setPreviewNonce((value) => value + 1);
    } catch (error) {
      setInstallNotice({ kind: "error", message: hubErrorText(error, copyRef.current) });
      if (isHubCatalogStale(error)) {
        await loadCatalog(true);
      } else {
        setPreviewNonce((value) => value + 1);
      }
    } finally {
      installingRef.current = false;
      setInstalling(false);
    }
  }

  function requestInstall() {
    if (!preview || previewState !== "ready" || installing || uploading) return;
    if (!preview.compatible || preview.conflict === "foreign") return;
    setInstallNotice(null);
    const needsOverwrite = Boolean(preview.installed) && (preview.conflict === "installed" || preview.conflict === "modified");
    if (needsOverwrite) {
      setOverwriteConfirm(preview);
      return;
    }
    void performInstall(preview, { overwrite: false });
  }

  function installButtonLabel(previewData) {
    if (previewState === "loading") return copy.installing;
    if (!previewData) return copy.install;
    if (previewData.installed) {
      // Compare the selected release with the installed copy, not with the
      // catalog's latest version: re-selecting the installed version while a
      // newer one exists is a reinstall, not an "update" to the old version.
      if (previewData.release.version === previewData.installed.version) return copy.reinstall;
      if (previewData.isDowngrade) return copy.installOlder(previewData.release.version);
      return copy.updateTo(previewData.release.version);
    }
    return copy.install;
  }

  function updateField(field) {
    return (event) => {
      const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
      setUploadForm((previous) => ({ ...previous, [field]: value }));
      if (uploadError) setUploadError("");
    };
  }

  async function handleUpload(event) {
    event.preventDefault();
    if (uploadingRef.current || prepState !== "ready" || !prep) return;
    if (!uploadForm.consent) {
      setUploadError(copy.consentRequired);
      return;
    }
    const tags = parseTags(uploadForm.tags);
    if (tags.length > 8) {
      setUploadError(copy.tagsTooMany);
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    setUploadError("");
    try {
      const result = await call("hubUpload", {
        sessionId,
        flowId: uploadFlowId,
        consent: true,
        metadata: {
          workflowId: uploadForm.workflowId.trim(),
          version: uploadForm.version.trim(),
          name: uploadForm.name.trim(),
          description: uploadForm.description.trim(),
          category: uploadForm.category,
          tags,
          license: uploadForm.license,
          authorName: uploadForm.authorName.trim() || undefined,
          readme: uploadForm.readme
        }
      });
      if (!result?.ok || !result?.submission?.prUrl) {
        setUploadError(copy.uploadUnconfirmed);
        return;
      }
      setUploadResult(result);
      setUploadForm((previous) => ({ ...previous, consent: false }));
    } catch (error) {
      setUploadError(hubErrorText(error, copyRef.current));
      if (isHubCatalogStale(error)) await loadCatalog(true);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  }

  function prepareAnotherUpload() {
    if (uploadingRef.current) return;
    setUploadResult(null);
    setUploadError("");
    setPrepareNonce((value) => value + 1);
  }

  async function refreshCatalogFromMerged() {
    setTab("browse");
    await loadCatalog(true);
  }

  const modal = e("div", { className: "df-hub-modal" },
    e("header", { className: "df-hub-head" },
      e("div", { className: "df-hub-heading" },
        e("div", { className: "df-hub-kicker" }, copy.kicker),
        e("h2", { id: "df-hub-title", className: "df-hub-title" }, copy.title),
        e("p", { className: "df-hub-sub" }, copy.subtitle)
      ),
      e("div", { className: "df-hub-head-actions" },
        e("a", {
          className: "df-hub-repo-link",
          href: catalog?.repositoryUrl || HUB_REPOSITORY_URL,
          target: "_blank", rel: "noopener noreferrer"
        }, copy.openRepo)
      )
    ),
    e("div", { className: "df-hub-tabs", role: "tablist", "aria-label": copy.title },
      [
        ["browse", copy.tabBrowse],
        ["publish", copy.tabUpload],
        ["submissions", copy.tabSubmissions]
      ].map(([id, label]) => e("button", {
        key: id, type: "button", role: "tab", id: `df-hub-tab-${id}`,
        "aria-selected": tab === id, "aria-controls": `df-hub-pane-${id}`,
        className: `df-hub-tab${tab === id ? " is-active" : ""}`,
        disabled: installing || uploading,
        onClick: () => changeTab(id)
      }, label))
    ),
    e("div", { className: "df-hub-body" },
      tab === "browse" ? renderBrowse() : tab === "publish" ? renderPublish() : renderSubmissions()
    ),
    e("footer", { className: "df-hub-foot" },
      e("span", null, copy.footerNote),
      e("span", { className: "df-hub-version" }, catalog?.pluginVersion ? copy.pluginVersion(catalog.pluginVersion) : "")
    ),
    overwriteConfirm ? e("div", { className: "df-hub-confirm-layer", role: "presentation" },
      e("div", { className: "df-hub-confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "df-hub-confirm-title" },
        e("h3", { id: "df-hub-confirm-title", className: "df-hub-confirm-title" }, copy.overwriteTitle),
        e("p", { className: "df-hub-confirm-body" }, copy.overwriteBody(
          overwriteConfirm.workflow.name,
          overwriteConfirm.installed?.version ?? "—",
          overwriteConfirm.release.version,
          overwriteConfirm.conflict === "modified"
        )),
        e("div", { className: "df-hub-confirm-actions" },
          e("button", {
            type: "button", className: "df-btn is-ghost", disabled: installing,
            onClick: () => setOverwriteConfirm(null)
          }, copy.cancel),
          e("button", {
            type: "button", className: "df-btn is-primary", disabled: installing,
            onClick: () => void performInstall(overwriteConfirm, {
              overwrite: true,
              expectedRevision: overwriteConfirm.installed?.revision,
              overwriteToken: overwriteConfirm.overwriteToken
            })
          }, installing ? copy.installing : copy.overwriteConfirm)
        )
      )
    ) : null
  );

  return e("section", {
    ref: viewRef, id: "df-hub-view", className: "df-hub-view", tabIndex: -1,
    "aria-labelledby": "df-hub-title", hidden
  }, modal);

  function renderBrowse() {
    if (catalogState === "loading" && !catalog) {
      return e("div", { className: "df-hub-state", role: "status", "aria-live": "polite" },
        e("span", { className: "df-hub-spinner", "aria-hidden": "true" }),
        e("p", null, copy.loadingCatalog)
      );
    }
    if (catalogState === "error" && !catalog) {
      return e("div", { className: "df-hub-state df-hub-state-error", role: "alert" },
        e("h3", null, copy.catalogFailedTitle),
        e("p", null, catalogError || copy.unknownError),
        e("button", { type: "button", className: "df-btn is-primary", onClick: () => void loadCatalog(true), disabled: catalogBusy },
          catalogBusy ? copy.refreshing : copy.retry)
      );
    }
    if (!catalog) return null;
    return e("div", { className: "df-hub-pane", id: "df-hub-pane-browse", role: "tabpanel", "aria-labelledby": "df-hub-tab-browse" },
      (catalogError || catalog.stale) ? e("div", { className: "df-hub-banner is-warn", role: "status" },
        e("span", null, catalogError || copy.staleCatalog),
        e("button", { type: "button", className: "df-hub-link", disabled: catalogBusy, onClick: () => void loadCatalog(true) },
          catalogBusy ? copy.refreshing : copy.retry)
      ) : null,
      e("div", { className: "df-hub-toolbar" },
        e("div", { className: "df-hub-search" },
          e("label", { htmlFor: "df-hub-search", className: "df-hub-sr" }, copy.searchLabel),
          e("input", {
            id: "df-hub-search", type: "search", value: query, autoComplete: "off",
            placeholder: copy.searchPlaceholder, "aria-label": copy.searchLabel,
            onChange: (event) => changeQuery(event.target.value)
          })
        ),
        e("label", { className: "df-hub-sr", htmlFor: "df-hub-category" }, copy.category),
        e("select", {
          id: "df-hub-category", value: category, "aria-label": copy.category,
          onChange: (event) => setCategory(event.target.value)
        },
          e("option", { value: "all" }, copy.allCategories),
          categories.map((item) => e("option", { key: item, value: item }, copy.categoryNames[item] ?? item))
        ),
        e("div", { className: "df-hub-sort" },
          e("label", { htmlFor: "df-hub-sort" }, copy.sortLabel),
          e("select", {
            id: "df-hub-sort", value: effectiveSort,
            onChange: (event) => changeSort(event.target.value)
          }, HUB_SORT_OPTIONS.map((option) => e("option", { key: option, value: option }, copy[SORT_COPY_KEYS[option]])))
        ),
        e("span", { className: "df-hub-count" }, copy.resultsCount(filtered.length, workflows.length)),
        e("button", {
          type: "button", className: "df-btn is-ghost df-hub-refresh", disabled: catalogBusy,
          onClick: () => void loadCatalog(true)
        }, catalogBusy ? copy.refreshing : copy.refresh)
      ),
      workflows.length === 0
        ? e("div", { className: "df-hub-state" },
            e("h3", null, copy.emptyCatalog), e("p", null, copy.emptyCatalogHint))
        : e("div", { className: "df-hub-browse" },
            e("div", { className: "df-hub-list", role: "list", "aria-label": copy.tabBrowse },
              filtered.length === 0
                ? e("div", { className: "df-hub-list-empty" },
                    e("strong", null, copy.noMatches), e("span", null, copy.noMatchesHint),
                    hasHubQuery(query) ? e("span", { className: "df-hub-fuzzy-hint" }, copy.fuzzySearchHint) : null)
                : filtered.map((entry) => {
                    const record = installedFor(entry.id);
                    const selected = selection?.id === entry.id;
                    const hasUpdate = record && record.version !== entry.latest;
                    return e("button", {
                      key: entry.id, type: "button", role: "listitem",
                      className: `df-hub-card${selected ? " is-selected" : ""}`,
                      "aria-current": selected ? "true" : undefined,
                      onClick: () => selectEntry(entry)
                    },
                      e("div", { className: "df-hub-card-top" },
                        e("strong", { className: "df-hub-card-name" }, entry.name),
                        hasUpdate ? e("span", { className: "df-hub-badge is-update" }, copy.updateBadge)
                          : record ? e("span", { className: "df-hub-badge is-installed" },
                              record.modified ? copy.installedModifiedBadge : copy.installedBadge) : null
                      ),
                      e("p", { className: "df-hub-card-desc" }, entry.description),
                      e("div", { className: "df-hub-card-meta" },
                        e("span", null, `@${entry.author?.github ?? "community"}`),
                        e("span", null, copy.categoryNames[entry.category] ?? entry.category),
                        e("span", null, `v${entry.latest}`),
                        downloadBadge(entry, copy)
                      ),
                      Array.isArray(entry.tags) && entry.tags.length > 0
                        ? e("div", { className: "df-hub-tags" }, entry.tags.slice(0, 4).map((tag) => e("span", { key: tag, className: "df-hub-tag" }, tag)))
                        : null
                    );
                  })
            ),
            e("section", { className: "df-hub-detail", "aria-live": "polite" }, renderDetail(selectedEntry))
          )
    );
  }

  function renderDetail(entry) {
    if (!entry) {
      return e("div", { className: "df-hub-detail-empty" }, copy.selectHint);
    }
    const release = preview?.release ?? entry.versions.find((item) => item.version === selection?.version) ?? null;
    const busy = installing || uploading;
    return e("div", { className: "df-hub-detail-inner" },
      e("div", { className: "df-hub-detail-head" },
        e("div", null,
          e("h3", { className: "df-hub-detail-title" }, entry.name),
          e("div", { className: "df-hub-detail-by" }, `@${entry.author?.github ?? "community"}${entry.author?.name ? ` · ${entry.author.name}` : ""}`)
        ),
        e("div", { className: "df-hub-version-picker" },
          e("label", { htmlFor: "df-hub-version" }, copy.versionLabel),
          e("select", {
            id: "df-hub-version", value: selection?.version ?? "",
            disabled: busy || entry.versions.length <= 1,
            onChange: (event) => selectVersion(event.target.value)
          }, entry.versions.map((item) => e("option", { key: item.version, value: item.version },
            `v${item.version}${item.version === entry.latest ? ` · ${copy.latestLabel}` : ""}`)))
        )
      ),
      e("p", { className: "df-hub-detail-desc" }, entry.description),
      e("div", { className: "df-hub-metas" },
        e("div", null, e("span", null, copy.licenseLabel), e("strong", null, entry.license)),
        e("div", null, e("span", null, copy.category), e("strong", null, copy.categoryNames[entry.category] ?? entry.category)),
        downloadMeta(entry, copy),
        release ? e("div", null, e("span", null, copy.minPluginLabel), e("strong", null, `v${release.minPluginVersion}`)) : null,
        release ? e("div", null, e("span", null, copy.publishedLabel), e("strong", null, formatDate(release.publishedAt, language))) : null,
        release ? e("div", null, e("span", null, copy.sizeLabel), e("strong", null, formatSize(release.size))) : null
      ),
      Array.isArray(entry.tags) && entry.tags.length > 0
        ? e("div", { className: "df-hub-tags df-hub-detail-tags" }, entry.tags.map((tag) => e("span", { key: tag, className: "df-hub-tag" }, tag)))
        : null,
      installNotice ? e("div", { className: `df-hub-banner ${installNotice.kind === "ok" ? "is-ok" : "is-error"}`, role: installNotice.kind === "ok" ? "status" : "alert" }, installNotice.message) : null,
      previewState === "loading"
        ? e("div", { className: "df-hub-inline-state", role: "status" },
            e("span", { className: "df-hub-spinner", "aria-hidden": "true" }), e("span", null, copy.loadingPreview))
        : null,
      previewState === "error"
        ? e("div", { className: "df-hub-banner is-error", role: "alert" },
            e("div", null, e("strong", null, copy.previewFailedTitle), e("p", null, previewError)),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: () => setPreviewNonce((value) => value + 1) }, copy.retry)
          )
        : null,
      previewState === "ready" && preview
        ? e("div", { className: "df-hub-preview" },
            !preview.compatible
              ? e("div", { className: "df-hub-banner is-warn", role: "status" }, copy.incompatible(preview.release.minPluginVersion, preview.pluginVersion))
              : null,
            preview.conflict === "foreign"
              ? e("div", { className: "df-hub-banner is-error", role: "alert" }, copy.foreignConflict)
              : null,
            preview.bundle?.warnings?.length
              ? e("div", { className: "df-hub-banner is-warn" },
                  e("div", null, e("strong", null, copy.packageWarnings),
                    e("ul", { className: "df-hub-warnings" }, preview.bundle.warnings.map((warning, index) => e("li", { key: index }, warning))))
                )
              : null,
            e("div", { className: "df-hub-install-row" },
              e("button", {
                type: "button", className: "df-btn is-primary df-hub-install", disabled: busy || !preview.compatible || preview.conflict === "foreign",
                onClick: requestInstall
              }, installing ? copy.installing : installButtonLabel(preview)),
              e("span", { className: "df-hub-compat" }, preview.compatible ? copy.compatible : "")
            ),
            e("div", { className: "df-hub-hash" },
              e("span", null, copy.checksumLabel),
              e("code", { title: preview.bundle?.checksum ?? preview.release.checksum }, preview.bundle?.checksum ?? preview.release.checksum)
            ),
            e("p", { className: "df-hub-install-note" }, copy.installNote),
            e("div", { className: "df-hub-readme-wrap" },
              e("h4", null, copy.readmeLabel),
              e("pre", { className: "df-hub-readme" }, preview.package?.readme ?? "")
            )
          )
        : null
    );
  }

  function renderPublish() {
    if (localFlows.length === 0) {
      return e("div", { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
        e("div", { className: "df-hub-state" }, e("h3", null, copy.noLocalFlows))
      );
    }
    if (uploadResult) {
      const submission = uploadResult.submission;
      const pkg = uploadResult.package ?? {};
      return e("div", { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
        e("div", { className: "df-hub-success" },
          e("div", { className: "df-hub-success-mark", "aria-hidden": "true" }, "✓"),
          e("h3", null, copy.uploadSuccessTitle),
          e("p", null, copy.uploadSuccessBody(pkg.name ?? submission.name ?? "", submission.workflowId ?? pkg.id ?? "", submission.version ?? pkg.version ?? "")),
          e("p", { className: "df-hub-muted" }, copy.uploadReviewNote),
          uploadResult.recorded === false
            ? e("div", { className: "df-hub-banner is-warn", role: "status" }, copy.uploadLedgerWarning)
            : null,
          e("div", { className: "df-hub-success-actions" },
            e("a", { className: "df-btn is-primary", href: submission.prUrl, target: "_blank", rel: "noopener noreferrer" }, copy.openPullRequest),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: () => changeTab("submissions") }, copy.viewSubmission),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: prepareAnotherUpload }, copy.uploadAnother)
          )
        )
      );
    }
    return e("div", { className: "df-hub-pane", id: "df-hub-pane-publish", role: "tabpanel", "aria-labelledby": "df-hub-tab-publish" },
      e("div", { className: "df-hub-upload-intro" },
        e("h3", null, copy.uploadTitle),
        e("p", null, copy.uploadIntro),
        e("div", { className: "df-hub-banner is-warn" }, copy.uploadExplicit)
      ),
      e("div", { className: "df-hub-field" },
        e("label", { htmlFor: "df-hub-flow-select" }, copy.selectFlow),
        e("select", {
          id: "df-hub-flow-select", value: uploadFlowId ?? "", disabled: uploading,
          onChange: (event) => { setUploadFlowId(event.target.value); setUploadError(""); }
        }, localFlows.map((flow) => e("option", { key: flow.id, value: flow.id }, flow.name ?? flow.id)))
      ),
      prepState === "loading"
        ? e("div", { className: "df-hub-inline-state", role: "status" },
            e("span", { className: "df-hub-spinner", "aria-hidden": "true" }), e("span", null, copy.preparing))
        : null,
      prepState === "error"
        ? e("div", { className: "df-hub-banner is-error", role: "alert" },
            e("div", null, e("strong", null, copy.prepareFailed), e("p", null, prepError)),
            e("button", { type: "button", className: "df-btn is-ghost", onClick: () => setPrepareNonce((value) => value + 1) }, copy.retry)
          )
        : null,
      prepState === "ready" && prep
        ? e("form", { className: "df-hub-form", onSubmit: handleUpload },
            e("div", { className: "df-hub-prep-summary" }, copy.prepSummary(prep.nodeCount, prep.edgeCount, prep.docCount)),
            e("div", { className: "df-hub-grid-2" },
              e("div", { className: "df-hub-field" },
                e("label", { htmlFor: "df-hub-upload-id" }, copy.workflowId),
                e("input", {
                  id: "df-hub-upload-id", type: "text", value: uploadForm.workflowId, required: true,
                  pattern: "[a-z0-9][a-z0-9\\-]{1,47}", maxLength: 48, autoComplete: "off", disabled: uploading,
                  onChange: updateField("workflowId")
                }),
                e("small", null, copy.workflowIdHint)
              ),
              e("div", { className: "df-hub-field" },
                e("label", { htmlFor: "df-hub-upload-version" }, copy.version),
                e("input", {
                  id: "df-hub-upload-version", type: "text", value: uploadForm.version, required: true,
                  pattern: "(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)",
                  autoComplete: "off", disabled: uploading, onChange: updateField("version")
                }),
                e("small", null, copy.versionHint)
              )
            ),
            e("div", { className: "df-hub-field" },
              e("label", { htmlFor: "df-hub-upload-name" }, copy.name),
              e("input", {
                id: "df-hub-upload-name", type: "text", value: uploadForm.name, required: true,
                minLength: 2, maxLength: 80, autoComplete: "off", disabled: uploading, onChange: updateField("name")
              })
            ),
            e("div", { className: "df-hub-field" },
              e("label", { htmlFor: "df-hub-upload-desc" }, copy.description),
              e("textarea", {
                id: "df-hub-upload-desc", value: uploadForm.description, required: true,
                minLength: 10, maxLength: 280, rows: 2, disabled: uploading, onChange: updateField("description")
              }),
              e("small", null, copy.descriptionHint)
            ),
            e("div", { className: "df-hub-grid-3" },
              e("div", { className: "df-hub-field" },
                e("label", { htmlFor: "df-hub-upload-category" }, copy.category),
                e("select", { id: "df-hub-upload-category", value: uploadForm.category, disabled: uploading, onChange: updateField("category") },
                  ["general", "research", "engineering", "writing", "data", "automation", "education", "productivity"].map((item) =>
                    e("option", { key: item, value: item }, copy.categoryNames[item] ?? item)))
              ),
              e("div", { className: "df-hub-field" },
                e("label", { htmlFor: "df-hub-upload-license" }, copy.license),
                e("select", { id: "df-hub-upload-license", value: uploadForm.license, disabled: uploading, onChange: updateField("license") },
                  HUB_LICENSE_OPTIONS.map((item) => e("option", { key: item, value: item }, item)))
              ),
              e("div", { className: "df-hub-field" },
                e("label", { htmlFor: "df-hub-upload-author" }, copy.authorName),
                e("input", {
                  id: "df-hub-upload-author", type: "text", value: uploadForm.authorName, maxLength: 80,
                  autoComplete: "off", disabled: uploading, onChange: updateField("authorName")
                })
              )
            ),
            e("div", { className: "df-hub-field" },
              e("label", { htmlFor: "df-hub-upload-tags" }, copy.tags),
              e("input", {
                id: "df-hub-upload-tags", type: "text", value: uploadForm.tags, autoComplete: "off", required: true,
                disabled: uploading, onChange: updateField("tags")
              }),
              e("small", null, copy.tagsHint)
            ),
            e("div", { className: "df-hub-field" },
              e("label", { htmlFor: "df-hub-upload-readme" }, copy.readme),
              e("textarea", {
                id: "df-hub-upload-readme", value: uploadForm.readme, required: true,
                minLength: 20, maxLength: 20000, rows: 7, disabled: uploading, onChange: updateField("readme")
              }),
              e("small", null, copy.readmeHint)
            ),
            e("p", { className: "df-hub-login-hint" }, copy.loginHint),
            e("label", { className: "df-hub-consent", htmlFor: "df-hub-upload-consent" },
              e("input", {
                id: "df-hub-upload-consent", type: "checkbox", checked: uploadForm.consent,
                required: true, disabled: uploading, onChange: updateField("consent")
              }),
              e("span", null, copy.consent)
            ),
            uploadError ? e("div", { className: "df-hub-banner is-error", role: "alert" }, uploadError) : null,
            e("div", { className: "df-hub-form-actions" },
              e("button", { type: "submit", className: "df-btn is-primary", disabled: uploading || !uploadForm.consent },
                uploading ? copy.uploading : copy.uploadButton)
            )
          )
        : null
    );
  }

  function renderSubmissions() {
    const list = submissions?.submissions ?? [];
    const statusLabel = (status) => ({
      pending: copy.statusPending, draft: copy.statusDraft, merged: copy.statusMerged, closed: copy.statusClosed
    }[status] ?? status);
    return e("div", { className: "df-hub-pane", id: "df-hub-pane-submissions", role: "tabpanel", "aria-labelledby": "df-hub-tab-submissions" },
      e("div", { className: "df-hub-sub-head" },
        e("div", null,
          e("h3", null, copy.submissionsTitle),
          e("p", null, copy.submissionsIntro)
        ),
        e("button", {
          type: "button", className: "df-btn is-ghost", disabled: submissionsBusy,
          onClick: () => void loadSubmissions(true)
        }, submissionsBusy ? copy.refreshing : copy.refreshStatus)
      ),
      submissionsState === "loading" && !submissions
        ? e("div", { className: "df-hub-inline-state", role: "status" },
            e("span", { className: "df-hub-spinner", "aria-hidden": "true" }), e("span", null, copy.loadingSubmissions))
        : null,
      submissionsError && !submissions
        ? e("div", { className: "df-hub-state df-hub-state-error", role: "alert" },
            e("h3", null, copy.statusErrorTitle), e("p", null, submissionsError),
            e("button", { type: "button", className: "df-btn is-primary", disabled: submissionsBusy, onClick: () => void loadSubmissions(true) }, copy.retry)
          )
        : null,
      submissionsError && submissions
        ? e("div", { className: "df-hub-banner is-warn", role: "status" },
            e("span", null, `${copy.submissionWarnings}: ${submissionsError}`),
            e("button", { type: "button", className: "df-hub-link", disabled: submissionsBusy, onClick: () => void loadSubmissions(true) }, copy.retry)
          )
        : null,
      submissions && list.length === 0
        ? e("div", { className: "df-hub-state" },
            e("h3", null, copy.noSubmissions), e("p", null, copy.noSubmissionsHint),
            e("button", { type: "button", className: "df-btn is-primary", onClick: () => changeTab("publish") }, copy.tabUpload)
          )
        : null,
      list.length > 0
        ? e("div", { className: "df-hub-sub-list" },
            list.slice().sort((a, b) => String(b.submittedAt ?? "").localeCompare(String(a.submittedAt ?? ""))).map((item) =>
              e("article", { key: item.id ?? item.prNumber, className: "df-hub-sub-card" },
                e("div", { className: "df-hub-sub-top" },
                  e("div", null,
                    e("h4", null, `${item.name ?? item.workflowId} · v${item.version ?? ""}`),
                    e("span", { className: "df-hub-sub-id" }, `${item.workflowId} · ${copy.prLabel} #${item.prNumber}`)
                  ),
                  e("span", { className: `df-hub-status is-${item.status}` }, statusLabel(item.status))
                ),
                e("div", { className: "df-hub-sub-meta" },
                  e("span", null, `${copy.submittedLabel}: ${formatDate(item.submittedAt, language)}`),
                  e("span", null, `${copy.updatedLabel}: ${formatDate(item.updatedAt ?? item.submittedAt, language)}`)
                ),
                item.status === "merged" ? e("p", { className: "df-hub-sub-note" }, copy.mergedHint) : null,
                item.status === "closed" ? e("p", { className: "df-hub-sub-note" }, copy.closedHint) : null,
                e("div", { className: "df-hub-sub-actions" },
                  e("a", { className: "df-btn is-ghost", href: item.prUrl, target: "_blank", rel: "noopener noreferrer" }, copy.openPullRequest),
                  item.status === "merged"
                    ? e("button", { type: "button", className: "df-btn is-primary", onClick: () => void refreshCatalogFromMerged() }, copy.mergedRefresh)
                    : null
                )
              )
            )
          )
        : null,
      e("p", { className: "df-hub-review-note" }, copy.statusReviewNote)
    );
  }
}
