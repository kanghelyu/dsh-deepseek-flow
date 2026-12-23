// Copy for the public Workflow Hub. Kept separate from the editor dictionary
// so the hub can be translated and reviewed on its own.

export function hubCopy(language) {
  if (language === "zh") return zh;
  return en;
}

export function hubErrorCode(error) {
  if (typeof error?.code === "string" && /^HUB_[A-Z0-9_]+$/.test(error.code)) return error.code;
  const raw = String(error?.message ?? error ?? "");
  return raw.match(/\bHUB_[A-Z0-9_]+\b/)?.[0] ?? null;
}

// Refresh public catalog data only for failures that mean the previewed
// catalog or installed copy is stale. Other errors (validation, auth, rate
// limits, missing workflow) keep the current preview so the user can retry.
export function isHubCatalogStale(error) {
  const code = hubErrorCode(error);
  return code === "HUB_INDEX_CHANGED" || code === "HUB_FLOW_CHANGED" || code === "HUB_GITHUB_CONFLICT";
}

export function hubErrorText(error, copy) {
  const raw = String(error?.message ?? error ?? "").replace(/^Error:\s*/i, "").trim();
  if (!raw) return copy.unknownError;
  const code = hubErrorCode(error);
  if (!code) return raw;
  const detail = raw
    .replace(new RegExp(`^${code}\\s*:?\\s*`), "")
    .replace(new RegExp(`^${code}\\b[^A-Za-z0-9_]*`), "")
    .trim();
  switch (code) {
    case "HUB_GITHUB_AUTH": return copy.errGithubAuth;
    case "HUB_GITHUB_RATE_LIMIT": return copy.errRateLimit;
    case "HUB_UNAVAILABLE": return copy.errUnavailable;
    case "HUB_DOWNLOAD_FAILED": return copy.errDownloadFailed;
    case "HUB_GITHUB_FORBIDDEN": return copy.errForbidden;
    case "HUB_GITHUB_CONFLICT": return copy.errGithubConflict;
    case "HUB_INDEX_CHANGED": return copy.errIndexChanged;
    case "HUB_FLOW_CHANGED": return copy.errChanged;
    case "HUB_CONSENT_REQUIRED": return copy.consentRequired;
    case "HUB_UPLOAD_LOCAL_ONLY": return copy.errUploadLocalOnly;
    case "HUB_UPLOAD_INCOMPLETE": return copy.errUploadIncomplete;
    case "HUB_UPLOAD_UNAVAILABLE": return copy.errUploadUnavailable;
    case "HUB_UPLOAD_INVALID": return copy.errUploadInvalid(detail);
    case "HUB_ID_TAKEN": return copy.errIdTaken;
    case "HUB_VERSION_EXISTS": return copy.errVersionExists;
    case "HUB_VERSION_ORDER": return copy.errVersionOrder;
    case "HUB_FORK_PENDING": return copy.errForkPending;
    case "HUB_FORK_SYNC": return copy.errForkSync;
    case "HUB_FORK_FAILED": return copy.errForkFailed;
    case "HUB_BRANCH_CREATE_FAILED": return copy.errBranchCreateFailed;
    case "HUB_UPLOAD_WRITE_FAILED": return copy.errUploadWriteFailed;
    case "HUB_INDEX_INVALID": return copy.errIndexInvalid;
    case "HUB_UPLOAD_FAILED": return copy.errUploadFailed;
    case "HUB_INCOMPATIBLE": return copy.errIncompatible;
    case "HUB_FLOW_EXISTS": return copy.errFlowExists;
    case "HUB_FLOW_ID_CONFLICT": return copy.errFlowIdConflict;
    case "HUB_INSTALL_FAILED": return copy.errInstallFailed;
    case "HUB_INVALID_REQUEST": return copy.errInvalidRequest;
    case "HUB_WORKFLOW_NOT_FOUND":
    case "HUB_VERSION_NOT_FOUND": return copy.errNotFound;
    case "HUB_GITHUB_RESPONSE":
    case "HUB_GITHUB_REJECTED":
    case "HUB_GITHUB_NOT_FOUND": return copy.errGithubAction;
    default:
      if (code.startsWith("HUB_GITHUB_HTTP_")) return copy.errGithubAction;
      return detail || raw;
  }
}

const en = {
  entry: "Workflow Hub",
  entryShort: "Hub",
  entryTitle: "Browse, install and publish community workflows in the public Workflow Hub",
  viewSwitchLabel: "Switch between Studio and Workflow Hub",
  viewStudio: "Studio",
  viewStudioTitle: "Return to the workflow editor",
  hubBusyHint: "Finish the current upload or installation before returning to Studio.",
  kicker: "DEEPSEEK FLOW · COMMUNITY",
  title: "Public Workflow Hub",
  subtitle: "Discover, inspect and install community-built DSF workflows. Publishing is always opt-in.",
  openRepo: "View repository",
  close: "Close",
  tabBrowse: "Discover",
  tabUpload: "Publish",
  tabSubmissions: "My submissions",
  refresh: "Refresh",
  refreshing: "Refreshing…",
  retry: "Retry",
  cancel: "Cancel",
  loadingCatalog: "Loading the public catalog…",
  loadingPreview: "Verifying the package and preparing installation…",
  loadingSubmissions: "Checking your submissions…",
  searchLabel: "Search workflows",
  searchPlaceholder: "Search name, tag, author or description",
  sortLabel: "Sort",
  sortHot: "Hot",
  sortNewest: "Newest",
  sortRelevance: "Relevance",
  sortName: "Name",
  allCategories: "All categories",
  resultsCount: (shown, total) => `${shown} of ${total} workflows`,
  noMatches: "No workflows match these filters.",
  noMatchesHint: "Try another keyword or choose all categories.",
  fuzzySearchHint: "Search tolerates typos and matches names, tags and descriptions — try fewer words.",
  emptyCatalog: "No workflows have been published yet.",
  emptyCatalogHint: "The first approved workflow will appear here.",
  catalogFailedTitle: "Could not load the public catalog",
  selectHint: "Select a workflow to inspect its details.",
  versionLabel: "Version",
  latestLabel: "latest",
  category: "Category",
  licenseLabel: "License",
  tagsLabel: "Tags",
  sizeLabel: "Package size",
  downloads: "Downloads",
  downloadsCount: (exact) => `${exact} downloads`,
  checksumLabel: "SHA-256",
  minPluginLabel: "Requires DeepSeek Flow",
  publishedLabel: "Published",
  installedLabel: "Status",
  notInstalled: "Not installed in this Session",
  installedVersion: (version) => `Installed v${version}`,
  installedModified: (version) => `Installed v${version} · edited locally`,
  installedBadge: "Installed",
  installedModifiedBadge: "Installed · edited",
  updateBadge: "Update available",
  compatible: "Compatible with this plugin version.",
  incompatible: (needed, current) => `Needs DeepSeek Flow ${needed} or newer. The running plugin is ${current}.`,
  install: "Install in this Session",
  updateTo: (version) => `Update to v${version}`,
  reinstall: "Reinstall this version",
  installOlder: (version) => `Install v${version} (older)`,
  installing: "Installing…",
  installUnconfirmed: "The Host did not confirm the installed workflow. Check the Session before retrying.",
  installSuccess: (name) => `“${name}” is installed in this Session.`,
  installDone: "Installed",
  installNote: "The Host verifies the package checksum, protocol and catalog metadata before installing. Installation creates an ordinary editable workflow in this Session.",
  overwriteTitle: "Replace the installed workflow?",
  overwriteBody: (name, from, to, edited) => `“${name}” is currently installed at v${from}${edited ? " with local edits" : ""}. Installing v${to} replaces the saved local copy in this Session with the reviewed public package.`,
  overwriteConfirm: "Replace installed copy",
  overwriteLatest: "Replace saved copy",
  dirtyTarget: "Save or discard your changes to this installed workflow before updating it from the Hub. No changes were installed.",
  foreignConflict: "This Session already contains a local workflow with the reserved id for this Hub entry, but it was not installed from the Hub. Rename or remove that local workflow before installing.",
  previewFailedTitle: "Could not verify this package",
  readmeLabel: "Workflow README",
  packageWarnings: "Package notes",
  staleCatalog: "Showing the last cached catalog because the public index could not be refreshed.",
  uploadTitle: "Publish a workflow to the public hub",
  uploadIntro: "Choose a workflow saved in this Session. The Host builds a portable package from its saved Markdown documents, then opens a GitHub pull request for maintainer review. Nothing is uploaded until you explicitly confirm below.",
  uploadExplicit: "Upload is off by default. Submitting does not publish immediately: a maintainer must review the package and its license, safety and ownership, then merge the pull request. Only workflows in the merged public index become installable.",
  selectFlow: "Workflow to publish",
  noLocalFlows: "There is no saved workflow in this Session to publish. Create and save one in Studio first.",
  preparing: "Preparing a portable package preview…",
  prepareFailed: "Could not prepare this workflow for upload",
  prepSummary: (nodes, edges, docs) => `${nodes} nodes · ${edges} edges · ${docs} step documents`,
  loginHint: "GitHub authentication is required for the final upload step. Use an existing `gh auth login` session or configure DEEPSEEK_FLOW_GITHUB_TOKEN on the Host. The plugin never stores or displays your token.",
  workflowId: "Workflow id",
  workflowIdHint: "Lowercase letters, digits and hyphens; 2–48 characters. Must be unique in the public hub.",
  version: "Version",
  versionHint: "Strict semantic version, for example 1.0.0.",
  name: "Display name",
  description: "Short description",
  descriptionHint: "10–280 characters, shown on catalog cards.",
  tags: "Tags",
  tagsHint: "Comma-separated lowercase tags, up to 8.",
  tagsTooMany: "Use at most 8 tags.",
  license: "License",
  licenseHint: "You must have the right to publish this workflow under the selected license.",
  authorName: "Author display name (optional)",
  authorNameHint: "Defaults to your verified GitHub login.",
  readme: "Public README",
  readmeHint: "At least 20 characters. Explain what the workflow does, its inputs and outputs, and any requirements. Do not include secrets or private data.",
  consent: "I confirm that I own or have permission to publish this workflow under the selected license, that it contains no secrets or private data, and that I consent to public distribution through a GitHub pull request. I understand that it becomes public only after maintainer review and merge.",
  consentRequired: "Tick the explicit publication confirmation before submitting.",
  uploadButton: "Open review pull request",
  uploading: "Submitting for review…",
  uploadUnconfirmed: "GitHub did not return the created pull request. Check your GitHub notifications before retrying.",
  uploadSuccessTitle: "Pull request opened for review",
  uploadSuccessBody: (name, id, version) => `“${name}” (${id} v${version}) is waiting for maintainer review. It is not in the public catalog until the pull request is merged.`,
  uploadReviewNote: "After merging, the public catalog refreshes automatically. You can track the pull request here or on GitHub.",
  uploadLedgerWarning: "The pull request was created, but its review status could not be saved locally. Keep the pull request link to track it on GitHub — do not submit again.",
  openPullRequest: "Open pull request on GitHub",
  viewSubmission: "View submission status",
  uploadAnother: "Prepare another upload",
  uploadErrorTitle: "Upload was not submitted",
  submissionsTitle: "Your hub submissions",
  submissionsIntro: "Track pull requests opened from this Host. Status is refreshed from GitHub when possible.",
  refreshStatus: "Refresh statuses",
  noSubmissions: "No submissions from this Host yet.",
  noSubmissionsHint: "Use the Publish tab to prepare an explicit pull request.",
  prLabel: "Pull request",
  submittedLabel: "Submitted",
  updatedLabel: "Updated",
  statusPending: "In review",
  statusDraft: "Draft",
  statusMerged: "Merged",
  statusClosed: "Closed",
  mergedHint: "Merged: refresh the public catalog to see it in Discover.",
  closedHint: "Closed without merging. See the pull request for reviewer feedback.",
  mergedRefresh: "Refresh catalog",
  submissionWarnings: "Some statuses could not be refreshed",
  statusErrorTitle: "Could not load submission statuses",
  statusReviewNote: "Only a maintainer merge publishes a workflow. Pending and closed pull requests never appear as installable entries.",
  footerNote: "Public packages are validated and checksum-verified before installation. Review the README and license before installing.",
  pluginVersion: (version) => `DeepSeek Flow ${version}`,
  categoryNames: {
    general: "General", research: "Research", engineering: "Engineering", writing: "Writing",
    data: "Data", automation: "Automation", education: "Education", productivity: "Productivity"
  },
  unknownError: "The operation failed. Check your connection and try again.",
  errGithubAuth: "GitHub authentication is required. Run `gh auth login` or set DEEPSEEK_FLOW_GITHUB_TOKEN on the Host, then retry. If an earlier attempt may have created a fork, branch or pull request, check GitHub first.",
  errRateLimit: "GitHub rate limit reached. Wait a little and try again. If an earlier attempt created a fork, branch or pull request, check GitHub before retrying.",
  errUnavailable: "The public Workflow Hub is unreachable. Check your connection and retry.",
  errDownloadFailed: "Could not download or verify the package from the public hub. Check your connection and retry.",
  errForbidden: "GitHub denied this action for the authenticated account. Check repository permissions and retry.",
  errChanged: "The installed workflow or public catalog changed after the preview. Refreshing now; review the latest details before retrying.",
  errIndexChanged: "The public catalog changed while you were working. The catalog is being refreshed; review the latest details before retrying. If a submission branch was already created, check your GitHub fork before submitting again.",
  errGithubConflict: "GitHub reported a repository conflict while submitting. The catalog is being refreshed; if a branch or pull request was already created, check your GitHub fork before retrying.",
  errUploadInvalid: (detail) => detail ? `Check the upload details and try again.\n${detail}` : "Check the upload details and try again.",
  errUploadLocalOnly: "Only a workflow saved in this Session can be published. Save or copy it into this Session first.",
  errUploadIncomplete: "The saved workflow has no WORKFLOW.md entry document. Save it in Studio before uploading.",
  errUploadUnavailable: "Upload is unavailable on this Host because the local workflow loader is not configured.",
  errIdTaken: "That workflow id is already owned by another GitHub account in the public hub. Choose a different id.",
  errVersionExists: "This version is already published. Increase the version number.",
  errVersionOrder: "The new version must be greater than the latest published version.",
  errForkPending: "Your GitHub fork is still being created or synced. Wait a moment, check GitHub, and retry.",
  errForkSync: "Could not sync your GitHub fork with the public repository. Open your fork on GitHub, sync it with upstream, then retry.",
  errForkFailed: "GitHub did not accept the fork request. Check your GitHub account access, then retry.",
  errBranchCreateFailed: "Could not create the submission branch on your GitHub fork. Check your GitHub permissions and try again.",
  errUploadWriteFailed: "GitHub did not accept the workflow files on your fork. Another submission may have used the same path; check your fork and retry.",
  errIndexInvalid: "The public hub index could not be read for preflight. No pull request was opened; retry shortly.",
  errUploadFailed: "The upload did not complete. Check your GitHub fork for a partial submission before retrying.",
  errIncompatible: "This workflow is not compatible with the running DeepSeek Flow version.",
  errFlowExists: "This workflow is already installed in this Session. Review the latest preview and confirm an explicit update before retrying.",
  errFlowIdConflict: "This Session already has a local workflow using the hub's reserved ID. Rename or remove it, or install from another Session.",
  errInstallFailed: "The Host did not confirm the installation. Refresh the preview and try again.",
  errInvalidRequest: "The request was incomplete. Refresh the preview and try again.",
  errNotFound: "The requested workflow or version is no longer in the public catalog. Refresh the catalog and try again.",
  errGithubAction: "GitHub could not complete this action. Check your GitHub account and repository access, then retry. If an upload was in progress, check your GitHub fork for a branch or pull request first."
};

const zh = {
  entry: "工作流市场",
  entryShort: "市场",
  entryTitle: "在公开工作流市场浏览、安装和发布社区工作流",
  viewSwitchLabel: "在 Studio 和工作流市场之间切换",
  viewStudio: "Studio",
  viewStudioTitle: "返回工作流编辑器",
  hubBusyHint: "请等待当前上传或安装完成后再返回 Studio。",
  kicker: "DEEPSEEK FLOW · 社区",
  title: "公开工作流市场",
  subtitle: "发现、检查并安装社区制作的 DSF 工作流。发布始终由你明确开启。",
  openRepo: "查看公开仓库",
  close: "关闭",
  tabBrowse: "发现",
  tabUpload: "发布",
  tabSubmissions: "我的提交",
  refresh: "刷新",
  refreshing: "刷新中…",
  retry: "重试",
  cancel: "取消",
  loadingCatalog: "正在加载公开目录…",
  loadingPreview: "正在校验工作流包并准备安装…",
  loadingSubmissions: "正在查询提交状态…",
  searchLabel: "搜索工作流",
  searchPlaceholder: "搜索名称、标签、作者或说明",
  sortLabel: "排序",
  sortHot: "热门",
  sortNewest: "最新发布",
  sortRelevance: "相关度",
  sortName: "名称",
  allCategories: "全部分类",
  resultsCount: (shown, total) => `显示 ${shown} / ${total} 个工作流`,
  noMatches: "没有符合筛选条件的工作流。",
  noMatchesHint: "换一个关键词，或选择全部分类。",
  fuzzySearchHint: "搜索支持拼写容错，会匹配名称、标签和说明 — 可以少输几个词。",
  emptyCatalog: "还没有已发布的工作流。",
  emptyCatalogHint: "第一个通过审核的工作流会显示在这里。",
  catalogFailedTitle: "无法加载公开目录",
  selectHint: "选择一个工作流查看详情。",
  versionLabel: "版本",
  latestLabel: "最新",
  category: "分类",
  licenseLabel: "许可证",
  tagsLabel: "标签",
  sizeLabel: "包大小",
  downloads: "下载",
  downloadsCount: (exact) => `${exact} 次下载`,
  checksumLabel: "SHA-256",
  minPluginLabel: "所需 DeepSeek Flow 版本",
  publishedLabel: "发布时间",
  installedLabel: "安装状态",
  notInstalled: "当前 Session 未安装",
  installedVersion: (version) => `已安装 v${version}`,
  installedModified: (version) => `已安装 v${version} · 本地已修改`,
  installedBadge: "已安装",
  installedModifiedBadge: "已安装 · 有修改",
  updateBadge: "有更新",
  compatible: "与当前插件版本兼容。",
  incompatible: (needed, current) => `需要 DeepSeek Flow ${needed} 或更新版本，当前插件为 ${current}。`,
  install: "安装到当前 Session",
  updateTo: (version) => `更新到 v${version}`,
  reinstall: "重新安装此版本",
  installOlder: (version) => `安装 v${version}（旧版本）`,
  installing: "正在安装…",
  installUnconfirmed: "Host 没有确认安装结果。重试前请先检查当前 Session。",
  installSuccess: (name) => `“${name}”已安装到当前 Session。`,
  installDone: "已安装",
  installNote: "Host 会在安装前校验工作流包的大小、SHA-256、协议和目录元数据。安装后会在当前 Session 创建一个普通、可编辑的工作流。",
  overwriteTitle: "替换已安装的工作流？",
  overwriteBody: (name, from, to, edited) => `“${name}”当前安装的是 v${from}${edited ? "，并包含本地修改" : ""}。安装 v${to} 会用经过校验的公开工作流包替换当前 Session 中保存的本地副本。`,
  overwriteConfirm: "替换已安装副本",
  overwriteLatest: "替换已保存副本",
  dirtyTarget: "请先保存或放弃这个已安装工作流中的修改，再从市场更新。本次没有安装任何内容。",
  foreignConflict: "当前 Session 已有一个本地工作流占用了此市场条目的保留 id，但它不是从市场安装的。请先重命名或删除该本地工作流，再安装。",
  previewFailedTitle: "无法校验这个工作流包",
  readmeLabel: "工作流 README",
  packageWarnings: "包提示",
  staleCatalog: "公开索引刷新失败，正在显示上一次缓存的目录。",
  uploadTitle: "发布工作流到公开市场",
  uploadIntro: "选择当前 Session 中已保存的工作流。Host 会用它已保存的 Markdown 文档构建可移植的工作流包，然后创建一个 GitHub Pull Request 供维护者审核。在你于下方明确确认之前，不会上传任何内容。",
  uploadExplicit: "上传默认关闭。提交不会立即发布：维护者必须审核工作流包及其许可证、安全性和归属，然后合并 Pull Request。只有进入已合并公开索引的工作流才可安装。",
  selectFlow: "要发布的工作流",
  noLocalFlows: "当前 Session 没有已保存的工作流可供发布。请先在 Studio 中创建并保存一个工作流。",
  preparing: "正在准备可移植的工作流包预览…",
  prepareFailed: "无法准备这个工作流的上传",
  prepSummary: (nodes, edges, docs) => `${nodes} 个节点 · ${edges} 条连线 · ${docs} 份步骤文档`,
  loginHint: "最后上传步骤需要 GitHub 登录。可使用已有的 `gh auth login` 会话，或在 Host 配置 DEEPSEEK_FLOW_GITHUB_TOKEN。插件不会保存或显示你的令牌。",
  workflowId: "工作流 id",
  workflowIdHint: "小写字母、数字和连字符，2–48 个字符；在公开市场中必须唯一。",
  version: "版本",
  versionHint: "严格语义化版本，例如 1.0.0。",
  name: "显示名称",
  description: "简短说明",
  descriptionHint: "10–280 个字符，显示在目录卡片上。",
  tags: "标签",
  tagsHint: "用英文逗号分隔的小写标签，最多 8 个。",
  tagsTooMany: "标签最多填写 8 个。",
  license: "许可证",
  licenseHint: "你必须有权以所选许可证公开发布这个工作流。",
  authorName: "作者显示名（可选）",
  authorNameHint: "留空时使用已验证的 GitHub 用户名。",
  readme: "公开 README",
  readmeHint: "至少 20 个字符。说明工作流做什么、输入输出和要求；不要包含密钥或隐私数据。",
  consent: "我确认本人拥有该工作流的发布权，或以所选许可证获得发布许可；它不包含密钥或隐私数据；我同意通过 GitHub Pull Request 公开分发，并理解只有经过维护者审核并合并后它才会公开。",
  consentRequired: "请先勾选明确的公开发布确认，再提交。",
  uploadButton: "创建审核 Pull Request",
  uploading: "正在提交审核…",
  uploadUnconfirmed: "GitHub 没有返回已创建的 Pull Request。重试前请先检查你的 GitHub 通知。",
  uploadSuccessTitle: "已创建待审核 Pull Request",
  uploadSuccessBody: (name, id, version) => `“${name}”（${id} v${version}）正在等待维护者审核。Pull Request 合并前，它不会出现在公开目录中。`,
  uploadReviewNote: "合并后公开目录会自动刷新。你可以在这里或 GitHub 上跟踪该 Pull Request。",
  uploadLedgerWarning: "Pull Request 已创建，但审核状态未能保存到本机。请保留 Pull Request 链接并在 GitHub 上跟踪，不要重复提交。",
  openPullRequest: "在 GitHub 打开 Pull Request",
  viewSubmission: "查看提交状态",
  uploadAnother: "准备上传另一个工作流",
  uploadErrorTitle: "上传未提交",
  submissionsTitle: "你的市场提交",
  submissionsIntro: "跟踪从本 Host 创建的 Pull Request。联网时会从 GitHub 刷新状态。",
  refreshStatus: "刷新状态",
  noSubmissions: "本 Host 还没有提交记录。",
  noSubmissionsHint: "到“发布”页签准备一个明确的 Pull Request。",
  prLabel: "Pull Request",
  submittedLabel: "提交时间",
  updatedLabel: "更新时间",
  statusPending: "审核中",
  statusDraft: "草稿",
  statusMerged: "已合并",
  statusClosed: "已关闭",
  mergedHint: "已合并：刷新公开目录后即可在“发现”中看到。",
  closedHint: "未合并即关闭。请到 Pull Request 查看审核意见。",
  mergedRefresh: "刷新目录",
  submissionWarnings: "部分状态未能刷新",
  statusErrorTitle: "无法加载提交状态",
  statusReviewNote: "只有维护者合并才会发布工作流。待审核或已关闭的 Pull Request 绝不会出现在可安装目录中。",
  footerNote: "公开工作流包在安装前会校验协议和 SHA-256。安装前请阅读 README 和许可证。",
  pluginVersion: (version) => `DeepSeek Flow ${version}`,
  categoryNames: {
    general: "通用", research: "研究", engineering: "工程", writing: "写作",
    data: "数据", automation: "自动化", education: "教育", productivity: "效率"
  },
  unknownError: "操作失败，请检查网络后重试。",
  errGithubAuth: "需要 GitHub 登录。请在 Host 运行 `gh auth login` 或配置 DEEPSEEK_FLOW_GITHUB_TOKEN 后重试。如果之前的尝试可能已创建 fork、分支或 Pull Request，请先到 GitHub 查看。",
  errRateLimit: "达到 GitHub 频率限制，请稍后再试。如果之前的尝试已创建 fork、分支或 Pull Request，重试前请先到 GitHub 查看。",
  errUnavailable: "无法连接公开工作流市场，请检查网络后重试。",
  errDownloadFailed: "无法从公开市场下载或校验这个工作流包，请检查网络后重试。",
  errForbidden: "GitHub 拒绝了当前账号的此操作，请检查仓库权限后重试。",
  errChanged: "预览后已安装的工作流或公开目录发生了变化。正在刷新，请查看最新信息后再重试。",
  errIndexChanged: "处理期间公开目录发生了变化。正在刷新目录，请查看最新信息后再重试。如果已创建提交分支，请先到 GitHub fork 查看，避免重复提交。",
  errGithubConflict: "提交时 GitHub 报告仓库发生冲突。正在刷新目录；如果已创建分支或 Pull Request，请先到 GitHub fork 查看后再重试。",
  errUploadInvalid: (detail) => detail ? `请检查上传信息后重试。\n${detail}` : "请检查上传信息后重试。",
  errUploadLocalOnly: "只有当前 Session 中已保存的工作流才能发布。请先保存或复制到当前 Session。",
  errUploadIncomplete: "已保存的工作流缺少 WORKFLOW.md 入口文档，请先在 Studio 中保存后再上传。",
  errUploadUnavailable: "当前 Host 未配置本地工作流加载器，暂时无法上传。",
  errIdTaken: "这个工作流 id 已被公开市场中的另一个 GitHub 账号占用，请换一个 id。",
  errVersionExists: "这个版本已经发布，请提高版本号。",
  errVersionOrder: "新版本必须高于已发布的最新版本。",
  errForkPending: "你的 GitHub fork 仍在创建或同步中。请稍等片刻，查看 GitHub 后再重试。",
  errForkSync: "无法将你的 GitHub fork 与公开仓库同步。请到 GitHub 打开 fork，与上游同步后重试。",
  errForkFailed: "GitHub 没有接受创建 fork 的请求。请检查 GitHub 账号权限后重试。",
  errBranchCreateFailed: "无法在你的 GitHub fork 上创建提交分支。请检查 GitHub 权限后重试。",
  errUploadWriteFailed: "GitHub 没有接受 fork 上的工作流文件。可能有其他提交使用了同一路径；请检查 fork 后重试。",
  errIndexInvalid: "预检时无法读取公开索引，尚未创建 Pull Request，请稍后重试。",
  errUploadFailed: "上传没有完成。重试前请先到 GitHub fork 检查是否已有部分提交。",
  errIncompatible: "这个工作流与当前运行的 DeepSeek Flow 版本不兼容。",
  errFlowExists: "当前 Session 已安装这个工作流。请查看最新预览，并明确确认更新后再重试。",
  errFlowIdConflict: "当前 Session 已有一个占用市场保留 id 的本地工作流。请重命名或移除它，或到另一个 Session 安装。",
  errInstallFailed: "Host 没有确认安装结果。请刷新预览后重试。",
  errInvalidRequest: "请求信息不完整。请刷新预览后重试。",
  errNotFound: "请求的工作流或版本已不在公开目录中。请刷新目录后重试。",
  errGithubAction: "GitHub 未能完成此操作。请检查你的 GitHub 账号和仓库权限后重试。如果刚才正在上传，请先到 GitHub fork 检查是否已创建分支或 Pull Request。"
};
