import test from "node:test";
import assert from "node:assert/strict";
import { hubCopy, hubErrorCode, hubErrorText, isHubCatalogStale } from "../src/client/hub-copy.js";

test("Hub error copy maps codes, not message wording, in both languages", () => {
  for (const language of ["en", "zh"]) {
    const copy = hubCopy(language);
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(hubCopy("en")).sort(), "language dictionaries must stay aligned");
    assert.equal(hubErrorText(new Error("HUB_GITHUB_AUTH: anything at all"), copy), copy.errGithubAuth);
    assert.equal(hubErrorText({ code: "HUB_GITHUB_RATE_LIMIT", message: "neutral wrapper" }, copy), copy.errRateLimit);
    assert.equal(hubErrorText("Error: HUB_INDEX_CHANGED: index moved", copy), copy.errIndexChanged);
    assert.equal(hubErrorText("HUB_FLOW_CHANGED: local copy changed", copy), copy.errChanged);
    assert.equal(hubErrorText("HUB_GITHUB_CONFLICT: repository moved", copy), copy.errGithubConflict);
    assert.equal(hubErrorText("HUB_ID_TAKEN: someone else owns it", copy), copy.errIdTaken);
    assert.equal(hubErrorText("HUB_VERSION_EXISTS: already published", copy), copy.errVersionExists);
    assert.equal(hubErrorText("HUB_FORK_PENDING: wait", copy), copy.errForkPending);
    assert.equal(hubErrorText("HUB_FORK_FAILED: fork rejected", copy), copy.errForkFailed);
    assert.notEqual(copy.errForkFailed, copy.errForkSync);
    assert.equal(hubErrorText("HUB_UPLOAD_WRITE_FAILED: write rejected", copy), copy.errUploadWriteFailed);
    assert.equal(hubErrorText("HUB_FLOW_ID_CONFLICT: reserved id", copy), copy.errFlowIdConflict);
    assert.equal(hubErrorText("HUB_INSTALL_FAILED: no host confirmation", copy), copy.errInstallFailed);
    assert.equal(hubErrorText("HUB_INVALID_REQUEST: missing field", copy), copy.errInvalidRequest);
    assert.equal(hubErrorText("HUB_WORKFLOW_NOT_FOUND: gone", copy), copy.errNotFound);
    assert.equal(hubErrorText("HUB_GITHUB_HTTP_502: upstream failed", copy), copy.errGithubAction);
    assert.match(hubErrorText("HUB_UPLOAD_INVALID: readme: too short", copy), /readme: too short/);
    assert.ok(hubErrorText("HUB_UPLOAD_INVALID: readme: too short", copy).startsWith(copy.errUploadInvalid("").split("\n")[0]));
    assert.equal(hubErrorText("plain transport failure", copy), "plain transport failure");
    assert.equal(hubErrorText("", copy), copy.unknownError);
    // Auth/rate errors can happen after a fork or branch was already created.
    assert.doesNotMatch(copy.errGithubAuth, /No files were sent|未发送任何文件/);
    assert.doesNotMatch(copy.errRateLimit, /No files were sent|未发送任何文件/);
    assert.match(copy.errGithubAuth, /GitHub|github/);
  }
});

test("Hub error codes and stale detection use structured codes", () => {
  assert.equal(hubErrorCode({ code: "HUB_INDEX_CHANGED", message: "wrapped" }), "HUB_INDEX_CHANGED");
  assert.equal(hubErrorCode("Error: HUB_FLOW_CHANGED: detail"), "HUB_FLOW_CHANGED");
  assert.equal(hubErrorCode("no code here"), null);
  for (const code of ["HUB_INDEX_CHANGED", "HUB_FLOW_CHANGED", "HUB_GITHUB_CONFLICT"]) {
    assert.equal(isHubCatalogStale(new Error(`${code}: detail`)), true, code);
  }
  for (const code of ["HUB_GITHUB_AUTH", "HUB_GITHUB_RATE_LIMIT", "HUB_UPLOAD_INVALID", "HUB_ID_TAKEN", "HUB_FLOW_EXISTS"]) {
    assert.equal(isHubCatalogStale(new Error(`${code}: detail`)), false, code);
  }
  assert.equal(isHubCatalogStale(new Error("the catalog changed since the preview")), false);
});

test("Hub sort and download copy is localized in both languages", () => {
  const en = hubCopy("en");
  const zh = hubCopy("zh");
  assert.equal(en.sortLabel, "Sort");
  assert.equal(zh.sortLabel, "排序");
  assert.deepEqual([en.sortHot, en.sortNewest, en.sortRelevance, en.sortName], ["Hot", "Newest", "Relevance", "Name"]);
  assert.deepEqual([zh.sortHot, zh.sortNewest, zh.sortRelevance, zh.sortName], ["热门", "最新发布", "相关度", "名称"]);
  assert.equal(en.downloads, "Downloads");
  assert.equal(zh.downloads, "下载");
  assert.equal(typeof en.downloadsCount, "function");
  assert.equal(typeof zh.downloadsCount, "function");
  assert.equal(en.downloadsCount("1,280"), "1,280 downloads");
  assert.equal(zh.downloadsCount("1,280"), "1,280 次下载");
  assert.equal(en.downloadsCount("0"), "0 downloads");
  assert.equal(zh.downloadsCount("0"), "0 次下载");
  assert.match(en.fuzzySearchHint, /typos/i);
  assert.match(zh.fuzzySearchHint, /拼写容错/);
  // The badge tooltip and the detail label stay distinct: compact card text vs exact total.
  assert.match(en.fuzzySearchHint, /names, tags and descriptions/);
  assert.match(zh.fuzzySearchHint, /名称、标签和说明/);
});
