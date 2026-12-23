// Browser regression test for the real Workflow Hub panel. It bundles the
// component with the in-memory Host fixture and drives it with headless Edge.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, ".tmp");
await mkdir(outDir, { recursive: true });
const bundlePath = path.join(outDir, "hub-ui-fixture.js");
const screenshotPath = path.join(outDir, "hub-ui-smoke.png");
const desktopScreenshotPath = path.join(outDir, "hub-ui-embedded.png");
const studioScreenshotPath = path.join(outDir, "hub-ui-studio-view.png");
await build({
  entryPoints: [path.join(root, "scripts/hub-ui-fixture.jsx")],
  bundle: true, format: "iife", platform: "browser", jsx: "automatic",
  outfile: bundlePath, logLevel: "silent"
});

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed += 1; console.log(`ok ${passed} - ${name}`); }
  catch (error) { console.error(`FAIL - ${name}`); throw error; }
};
const state = (name) => page.evaluate((key) => window.__state[key], name);
const calls = (endpoint) => page.evaluate((name) => window.__state.calls.filter((item) => item.endpoint === name), endpoint);
const cardNames = () => page.locator(".df-hub-card-name").allTextContents();
const waitForOrder = async (names) => {
  const expected = JSON.stringify(names);
  await page.waitForFunction((value) => JSON.stringify(Array.from(document.querySelectorAll(".df-hub-card-name")).map((el) => el.textContent)) === value, expected);
  assert.deepEqual(await cardNames(), names);
};
const alphaCard = () => page.locator(".df-hub-card", { hasText: "Alpha Research Loop" });
const betaCard = () => page.locator(".df-hub-card", { hasText: "Beta Release Builder" });
const refreshCatalog = async () => {
  const before = (await state("catalogForces")).length;
  await page.locator(".df-hub-refresh").click();
  await page.waitForFunction((count) => window.__state.catalogForces.length > count && !document.querySelector(".df-hub-refresh")?.disabled, before);
};

try {
  await page.setContent("<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'></head><body><div id='root'></div></body></html>");
  await page.addScriptTag({ path: bundlePath });

  await step("loads catalog and verifies the selected release", async () => {
    await page.locator(".df-hub-detail-title").waitFor();
    assert.equal(await page.locator(".df-studio.is-hub").count(), 1);
    assert.equal(await page.locator(".df-hub-view").evaluate((el) => el.tagName), "SECTION");
    assert.equal(await page.locator("dialog").count(), 0, "the Hub must not open a modal");
    assert.equal(await page.locator(".df-hub-close").count(), 0);
    assert.equal(await page.locator(".df-studio-body").isVisible(), false);
    assert.equal(await page.locator("#studio-canvas").isVisible(), false);
    assert.equal(await page.locator("[data-df-action=view-hub]").getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("[data-df-action=view-studio]").isDisabled(), false);
    assert.equal(await page.locator(".df-toolbar--hub .df-toolbar__brand").innerText(), "DeepSeek Flow");
    const hubBox = await page.locator(".df-hub-view").boundingBox();
    assert.ok(hubBox.width >= 1200 && hubBox.height >= 760, `Hub should fill the embedded workspace: ${JSON.stringify(hubBox)}`);
    assert.equal(await page.locator(".df-hub-detail-title").innerText(), "Alpha Research Loop");
    await page.locator(".df-hub-install").waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Update to v1.2.0" && !document.querySelector(".df-hub-install")?.disabled);
    assert.equal(await page.locator(".df-hub-card").count(), 2);
    assert.equal(await page.locator("[role=tab][aria-selected=true]").innerText(), "Discover");
    const previewCalls = await calls("hubPreviewInstall");
    assert.equal(previewCalls.at(-1).request.workflowId, "alpha-flow");
    assert.equal(previewCalls.at(-1).request.version, "1.2.0");
    assert.equal((await calls("hubCatalog"))[0].request.force, false);
    const readme = await page.locator(".df-hub-readme").innerText();
    assert.match(readme, /<img src=x/);
    assert.equal(await page.locator(".df-hub-readme img, .df-hub-readme script").count(), 0);
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.equal(await page.locator(".df-hub-repo-link").getAttribute("href"), "https://github.com/kanghelyu/deepseek-flow-hub");
    await page.screenshot({ path: desktopScreenshotPath, fullPage: false });
  });

  await step("filters by search and category", async () => {
    await page.locator("#df-hub-search").fill("beta");
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-card").length === 1);
    assert.equal(await page.locator(".df-hub-card-name").innerText(), "Beta Release Builder");
    assert.match(await page.locator(".df-hub-count").innerText(), /^1 of 2 workflows$/);
    await page.locator("#df-hub-search").fill("no-such-workflow");
    await page.locator(".df-hub-list-empty").waitFor();
    assert.match(await page.locator(".df-hub-list-empty").innerText(), /No workflows match/);
    await page.locator("#df-hub-search").fill("");
    await page.locator("#df-hub-category").selectOption("engineering");
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-card").length === 1);
    assert.equal(await page.locator(".df-hub-card-name").innerText(), "Beta Release Builder");
    await page.locator("#df-hub-category").selectOption("all");
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-card").length === 2);
  });

  await step("fuzzy search tolerates typos and auto-selects relevance while typing", async () => {
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot");
    assert.deepEqual(await page.locator("#df-hub-sort option").allTextContents(), ["Hot", "Newest", "Relevance", "Name"]);
    assert.equal(await page.locator("label[for=df-hub-sort]").innerText(), "Sort");
    assert.equal(await page.locator("label[for=df-hub-sort]").isVisible(), true, "the sort label must be visible");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);

    // Typo in the name: "reserch" still finds the Research workflow.
    await page.locator("#df-hub-search").fill("reserch");
    await waitForOrder(["Alpha Research Loop"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance", "typing auto-selects relevance");
    assert.match(await page.locator(".df-hub-count").innerText(), /^1 of 2 workflows$/);

    // Transposed letters reach the "alpha-flow" id, and the same typo inside a
    // longer compound ("flwo" -> "workflow") also reaches Beta's description.
    await page.locator("#df-hub-search").fill("flwo");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance");

    // Abbreviation-style subsequence match.
    await page.locator("#df-hub-search").fill("rsrch");
    await waitForOrder(["Alpha Research Loop"]);

    // Every token must match: "release" rules out Alpha, "checklist" keeps Beta.
    await page.locator("#df-hub-search").fill("release checklist");
    await waitForOrder(["Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance");

    // Relevance ranks Beta first (strong release match) even though Alpha has
    // more downloads and would lead under Hot.
    await page.locator("#df-hub-search").fill("rele");
    await waitForOrder(["Beta Release Builder", "Alpha Research Loop"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance");

    // Clearing the query restores Hot and its downloads order.
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot", "clearing the query restores hot when not pinned");

    // No entry satisfies both tokens: empty state plus typo-tolerance hint.
    await page.locator("#df-hub-search").fill("alpha release");
    await page.locator(".df-hub-list-empty").waitFor();
    assert.equal(await page.locator(".df-hub-card").count(), 0);
    assert.match(await page.locator(".df-hub-list-empty").innerText(), /No workflows match these filters/);
    assert.match(await page.locator(".df-hub-fuzzy-hint").innerText(), /tolerates typos/);
    assert.match(await page.locator(".df-hub-count").innerText(), /^0 of 2 workflows$/);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance");
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot");
    assert.equal(await page.locator(".df-hub-fuzzy-hint").count(), 0, "the fuzzy hint only appears with an active query");
  });

  await step("sort control reorders results and a manual choice pins the sort", async () => {
    await page.locator("#df-hub-sort").selectOption("newest");
    await waitForOrder(["Beta Release Builder", "Alpha Research Loop"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "newest");

    // A pinned sort survives query edits; Newest keeps Beta (2026-12-21) first.
    await page.locator("#df-hub-search").fill("workflow");
    await waitForOrder(["Beta Release Builder", "Alpha Research Loop"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "newest", "a manual sort choice is pinned while typing");
    assert.match(await page.locator(".df-hub-count").innerText(), /^2 of 2 workflows$/);
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Beta Release Builder", "Alpha Research Loop"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "newest");

    await page.locator("#df-hub-sort").selectOption("name");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "name");

    // Relevance pinned with an empty query stays selected but falls back to Hot order.
    await page.locator("#df-hub-sort").selectOption("relevance");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance");
    await page.locator("#df-hub-search").fill("release");
    await waitForOrder(["Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance", "pinned relevance is kept while typing");
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "relevance", "pinned relevance stays selected on clear");

    // Picking Hot explicitly while a query is active keeps Hot order.
    await page.locator("#df-hub-sort").selectOption("hot");
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot");
    await page.locator("#df-hub-search").fill("rele");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot", "a manually pinned Hot stays Hot while typing");
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot");
  });

  await step("download counts show compact badges, exact tooltips and detail totals", async () => {
    assert.equal(await page.locator(".df-hub-downloads").count(), 2);
    const alphaBadge = alphaCard().locator(".df-hub-downloads");
    assert.equal(await alphaBadge.innerText(), "1.3k");
    assert.equal(await alphaBadge.getAttribute("title"), "1,280 downloads");
    assert.equal(await alphaBadge.getAttribute("aria-label"), "1,280 downloads");
    assert.equal(await alphaBadge.getAttribute("role"), "img");
    const betaBadge = betaCard().locator(".df-hub-downloads");
    assert.equal(await betaBadge.innerText(), "0", "a measured zero is shown");
    assert.equal(await betaBadge.getAttribute("title"), "0 downloads");
    assert.equal(await betaBadge.getAttribute("aria-label"), "0 downloads");

    assert.equal(await page.locator(".df-hub-detail-title").innerText(), "Alpha Research Loop");
    assert.equal(await page.locator(".df-hub-meta-downloads span").innerText(), "Downloads");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").innerText(), "1,280");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").getAttribute("title"), "1,280 downloads");
    assert.equal(await page.locator(".df-hub-metas > div").count(), 6);

    await betaCard().click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail-title")?.textContent === "Beta Release Builder");
    assert.equal(await page.locator(".df-hub-meta-downloads span").innerText(), "Downloads");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").innerText(), "0");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").getAttribute("title"), "0 downloads");

    await alphaCard().click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail-title")?.textContent === "Alpha Research Loop");
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Update to v1.2.0" && !document.querySelector(".df-hub-install")?.disabled);
  });

  await step("unmeasured and legacy hosts hide download UI without changing card layout", async () => {
    // stats present but Beta has no measurement: its null downloads hides the badge.
    await page.evaluate(() => { window.__state.downloads["beta-builder"] = null; });
    await refreshCatalog();
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await page.locator(".df-hub-downloads").count(), 1);
    assert.equal(await alphaCard().locator(".df-hub-downloads").innerText(), "1.3k");
    assert.equal(await betaCard().locator(".df-hub-downloads").count(), 0, "null downloads render no badge");
    assert.equal(await betaCard().locator(".df-hub-card-meta > span").count(), 3, "unmeasured cards keep the original meta row");
    assert.doesNotMatch(await betaCard().locator(".df-hub-card-meta").innerText(), /downloads?/i);
    await betaCard().click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail-title")?.textContent === "Beta Release Builder");
    assert.equal(await page.locator(".df-hub-meta-downloads").count(), 0, "null downloads add no detail metric");
    assert.equal(await page.locator(".df-hub-metas > div").count(), 5);
    await alphaCard().click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail-title")?.textContent === "Alpha Research Loop");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").innerText(), "1,280");

    // Restore Beta's measured zero.
    await page.evaluate(() => { window.__state.downloads["beta-builder"] = 0; });
    await refreshCatalog();
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-downloads").length === 2);
    assert.equal(await betaCard().locator(".df-hub-downloads").innerText(), "0");

    // An old Host returns no downloads field and no stats at all.
    await page.evaluate(() => { window.__state.legacyHost = true; });
    await refreshCatalog();
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-downloads").length === 0);
    assert.equal(await page.locator(".df-hub-card").count(), 2);
    // With no measurements Hot falls back to latest publish time, so Beta leads.
    await waitForOrder(["Beta Release Builder", "Alpha Research Loop"]);
    assert.equal(await page.locator(".df-hub-downloads").count(), 0);
    assert.equal(await page.locator(".df-hub-meta-downloads").count(), 0);
    assert.equal(await alphaCard().locator(".df-hub-card-meta > span").count(), 3);
    assert.equal(await betaCard().locator(".df-hub-card-meta > span").count(), 3);
    const legacyCatalog = (await calls("hubCatalog")).at(-1);
    assert.equal(legacyCatalog.endpoint, "hubCatalog");
    assert.equal(await page.locator(".df-hub-detail-title").innerText(), "Alpha Research Loop");
    assert.equal(await page.locator(".df-hub-metas > div").count(), 5);

    // Normal measured stats return: badges, detail counts and Hot order come back.
    await page.evaluate(() => { window.__state.legacyHost = false; });
    await refreshCatalog();
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-downloads").length === 2);
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    assert.equal(await alphaCard().locator(".df-hub-downloads").innerText(), "1.3k");
    assert.equal(await betaCard().locator(".df-hub-downloads").innerText(), "0");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").innerText(), "1,280");
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Update to v1.2.0" && !document.querySelector(".df-hub-install")?.disabled);
  });

  await step("version switching shows the correct label and warnings", async () => {
    await page.locator("#df-hub-version").selectOption("1.0.0");
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Reinstall this version" && !document.querySelector(".df-hub-install")?.disabled);
    assert.equal((await calls("hubPreviewInstall")).at(-1).request.version, "1.0.0");
    assert.match(await page.locator(".df-hub-warnings").innerText(), /Fixture preview warning/);
    await page.locator("#df-hub-version").selectOption("1.2.0");
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Update to v1.2.0" && !document.querySelector(".df-hub-install")?.disabled);
    assert.equal(await page.locator(".df-hub-warnings").count(), 0);
  });

  await step("explicit overwrite confirmation updates the installed copy", async () => {
    await page.locator(".df-hub-install").click();
    await page.locator("#df-hub-confirm-title").waitFor();
    assert.match(await page.locator(".df-hub-confirm-body").innerText(), /currently installed at v1\.0\.0/);
    await page.locator(".df-hub-confirm .is-primary").click();
    await page.locator(".df-hub-banner.is-ok").waitFor();
    assert.match(await page.locator(".df-hub-banner.is-ok").innerText(), /is installed in this Session/);
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Reinstall this version" && !document.querySelector(".df-hub-install")?.disabled);
    const installCalls = await calls("hubInstall");
    assert.equal(installCalls.length, 1);
    assert.equal(installCalls[0].request.overwrite, true);
    assert.equal(installCalls[0].request.expectedRevision, 3);
    assert.equal(installCalls[0].request.overwriteToken, "fixture-docs:alpha-flow:3:1.0.0:false");
    const installed = await state("installed");
    assert.equal(installed.find((item) => item.workflowId === "alpha-flow").version, "1.2.0");
    assert.equal(installed.find((item) => item.workflowId === "alpha-flow").revision, 4);
    assert.ok((await state("installedEvents")).includes("ui:hub--alpha-flow"));
  });

  await step("dirty current flow blocks install without sending a request", async () => {
    const before = (await calls("hubInstall")).length;
    await page.evaluate(() => { window.__state.blockInstall = true; });
    await page.locator(".df-hub-install").click();
    await page.locator(".df-hub-confirm .is-primary").click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail .df-hub-banner.is-error")?.textContent.includes("Save or discard your changes"));
    assert.equal((await calls("hubInstall")).length, before);
    await page.evaluate(() => { window.__state.blockInstall = false; });
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Reinstall this version" && !document.querySelector(".df-hub-install")?.disabled);
  });

  await step("preview failure can be retried and a fresh install needs no overwrite", async () => {
    await page.evaluate(() => { window.__state.failPreview = true; });
    await page.locator(".df-hub-card", { hasText: "Beta Release Builder" }).click();
    await page.locator(".df-hub-detail .df-hub-banner.is-error").waitFor();
    assert.match(await page.locator(".df-hub-detail .df-hub-banner.is-error").innerText(), /Could not verify this package/);
    await page.evaluate(() => { window.__state.failPreview = false; });
    await page.locator(".df-hub-detail .df-hub-banner.is-error button").click();
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Install in this Session" && !document.querySelector(".df-hub-install")?.disabled);
    await page.locator(".df-hub-install").click();
    assert.equal(await page.locator("#df-hub-confirm-title").count(), 0);
    await page.locator(".df-hub-banner.is-ok").waitFor();
    await page.waitForFunction(() => document.querySelector(".df-hub-install")?.textContent === "Reinstall this version" && !document.querySelector(".df-hub-install")?.disabled);
    const installCalls = await calls("hubInstall");
    assert.equal(installCalls.at(-1).request.workflowId, "beta-builder");
    assert.equal(installCalls.at(-1).request.overwrite, false);
    assert.equal((await state("installed")).find((item) => item.workflowId === "beta-builder").version, "2.0.0");
  });

  await step("publish is opt-in and requires the explicit unchecked-by-default consent", async () => {
    await page.locator("#df-hub-tab-publish").click();
    await page.locator("#df-hub-upload-readme").waitFor();
    assert.match(await page.locator(".df-hub-upload-intro").innerText(), /Upload is off by default/);
    assert.equal(await page.locator("#df-hub-upload-id").inputValue(), "my-local-flow");
    assert.equal(await page.locator("#df-hub-upload-name").inputValue(), "My Local Flow");
    assert.equal(await page.locator("#df-hub-upload-desc").inputValue(), "A local workflow ready for explicit review.");
    assert.equal(await page.locator("#df-hub-upload-license").inputValue(), "MITNC-1.0");
    assert.deepEqual(
      await page.locator("#df-hub-upload-license option").allTextContents(),
      ["MITNC-1.0", "MIT", "Apache-2.0", "CC-BY-4.0"],
    );
    assert.equal(await page.locator("#df-hub-upload-consent").isChecked(), false);
    assert.equal(await page.locator(".df-hub-form button[type=submit]").isDisabled(), true);
    assert.equal((await calls("hubUpload")).length, 0);
    assert.match(await page.locator(".df-hub-prep-summary").innerText(), /3 nodes · 2 edges · 2 step documents/);
    await page.locator("#df-hub-upload-tags").fill(" Research, evidence , research ");
    await page.locator("#df-hub-upload-readme").fill("A detailed public README that explains inputs, outputs and requirements.");
    await page.locator("#df-hub-upload-consent").check();
    assert.equal(await page.locator(".df-hub-form button[type=submit]").isDisabled(), false);
    const preparationsBeforeLanguageSwitch = (await calls("hubPrepareUpload")).length;
    await page.evaluate(() => { window.__setLanguage("zh"); });
    await page.waitForFunction(() => document.querySelector("#df-hub-title")?.textContent === "公开工作流市场");
    assert.equal(await page.locator(".df-hub-kicker").innerText(), "DEEPSEEK FLOW · 社区");
    assert.equal(await page.locator("#df-hub-upload-id").inputValue(), "my-local-flow");
    assert.equal(await page.locator("#df-hub-upload-name").inputValue(), "My Local Flow");
    assert.equal(await page.locator("#df-hub-upload-desc").inputValue(), "A local workflow ready for explicit review.");
    assert.equal(await page.locator("#df-hub-upload-tags").inputValue(), " Research, evidence , research ");
    assert.equal(await page.locator("#df-hub-upload-readme").inputValue(), "A detailed public README that explains inputs, outputs and requirements.");
    assert.equal(await page.locator("#df-hub-upload-consent").isChecked(), true);
    assert.equal((await calls("hubPrepareUpload")).length, preparationsBeforeLanguageSwitch, "language switch must not rebuild the upload draft");
    await page.evaluate(() => { window.__setLanguage("en"); });
    await page.waitForFunction(() => document.querySelector("#df-hub-title")?.textContent === "Public Workflow Hub");
    assert.equal(await page.locator("#df-hub-upload-id").inputValue(), "my-local-flow");
    assert.equal(await page.locator("#df-hub-upload-tags").inputValue(), " Research, evidence , research ");
    assert.equal(await page.locator("#df-hub-upload-consent").isChecked(), true);
  });

  await step("upload error is recoverable and in-flight upload cannot be dismissed", async () => {
    await page.evaluate(() => { window.__state.failUpload = true; });
    await page.locator(".df-hub-form button[type=submit]").click();
    await page.locator(".df-hub-form .df-hub-banner.is-error").waitFor();
    const authErrorText = await page.locator(".df-hub-form .df-hub-banner.is-error").innerText();
    assert.match(authErrorText, /GitHub authentication is required/);
    assert.doesNotMatch(authErrorText, /No files were sent/);
    assert.equal(await page.locator(".df-hub-upload-success").count(), 0);
    const forcesBeforeStaleUpload = (await state("catalogForces")).length;
    await page.evaluate(() => { window.__state.failUploadCode = "HUB_INDEX_CHANGED"; });
    await page.locator(".df-hub-form button[type=submit]").click();
    await page.waitForFunction(() => document.querySelector(".df-hub-form .df-hub-banner.is-error")?.textContent.includes("public catalog changed while you were working"));
    assert.equal((await state("catalogForces")).length, forcesBeforeStaleUpload + 1, "an index conflict must refresh the catalog");
    assert.equal(await page.locator("#df-hub-upload-readme").inputValue(), "A detailed public README that explains inputs, outputs and requirements.");
    assert.equal(await page.locator("#df-hub-upload-consent").isChecked(), true);
    await page.evaluate(() => { window.__state.failUploadCode = null; });
    await page.evaluate(() => { window.__state.failUpload = false; window.__state.unrecordedUpload = true; window.__state.uploadDelay = 650; });
    await page.locator(".df-hub-form button[type=submit]").click();
    await page.waitForFunction(() => document.querySelector("[data-df-action=view-studio]")?.disabled === true);
    assert.match(await page.locator("[data-df-action=view-studio]").getAttribute("title"), /Finish the current upload or installation/);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
    assert.equal(await page.locator("#df-hub-title").count(), 1);
    assert.equal(await page.locator(".df-hub-view").isVisible(), true);
    await page.locator(".df-hub-success-title, .df-hub-success h3").waitFor({ timeout: 5000 });
    assert.match(await page.locator(".df-hub-success h3").innerText(), /Pull request opened for review/);
    const uploadCalls = await calls("hubUpload");
    assert.equal(uploadCalls.at(-1).request.consent, true);
    assert.equal(uploadCalls.at(-1).request.flowId, "flow-1");
    assert.equal(uploadCalls.at(-1).request.metadata.workflowId, "my-local-flow");
    assert.equal(uploadCalls.at(-1).request.metadata.license, "MITNC-1.0");
    assert.deepEqual(uploadCalls.at(-1).request.metadata.tags, ["research", "evidence"]);
    assert.match(uploadCalls.at(-1).request.metadata.readme, /detailed public README/);
    assert.equal((await state("submissions"))[0].status, "pending");
    assert.equal(await page.locator(".df-hub-success a").getAttribute("href"), "https://github.com/kanghelyu/deepseek-flow-hub/pull/42");
    assert.match(await page.locator(".df-hub-success .df-hub-banner.is-warn").innerText(), /could not be saved locally/);
  });

  await step("submission statuses load, recover from errors and merged entries refresh the catalog", async () => {
    await page.getByRole("button", { name: "View submission status" }).click();
    await page.locator("#df-hub-pane-submissions").waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-sub-card").length === 2);
    assert.match(await page.locator(".df-hub-sub-card").first().innerText(), /In review/);
    assert.match(await page.locator(".df-hub-sub-card").last().innerText(), /Merged/);
    await page.evaluate(() => { window.__state.failSubmissions = true; });
    await page.getByRole("button", { name: "Refresh statuses" }).click();
    await page.waitForFunction(() => document.querySelector("#df-hub-pane-submissions .df-hub-banner.is-warn")?.textContent.includes("Some statuses could not be refreshed"));
    await page.evaluate(() => { window.__state.failSubmissions = false; });
    await page.locator("#df-hub-pane-submissions .df-hub-banner.is-warn button").click();
    await page.waitForFunction(() => !document.querySelector("#df-hub-pane-submissions .df-hub-banner.is-warn"));
    const forcesBefore = (await state("catalogForces")).length;
    await page.getByRole("button", { name: "Refresh catalog" }).click();
    await page.locator("#df-hub-pane-browse").waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".df-hub-card").length === 2);
    assert.equal((await state("catalogForces")).length, forcesBefore + 1);
  });

  await step("language can switch to Chinese without remounting", async () => {
    await page.evaluate(() => { window.__setLanguage("zh"); });
    await page.waitForFunction(() => document.querySelector("#df-hub-title")?.textContent === "公开工作流市场");
    assert.equal(await page.locator("#df-hub-tab-publish").innerText(), "发布");
    assert.equal(await page.locator("#df-hub-tab-submissions").innerText(), "我的提交");
    assert.equal(await page.locator("label[for=df-hub-sort]").innerText(), "排序");
    assert.equal(await page.locator("#df-hub-sort").inputValue(), "hot");
    assert.deepEqual(await page.locator("#df-hub-sort option").allTextContents(), ["热门", "最新发布", "相关度", "名称"]);
    const zhAlphaBadge = alphaCard().locator(".df-hub-downloads");
    assert.equal(await zhAlphaBadge.innerText(), "1.3k");
    assert.equal(await zhAlphaBadge.getAttribute("title"), "1,280 次下载");
    assert.equal(await zhAlphaBadge.getAttribute("aria-label"), "1,280 次下载");
    const zhBetaBadge = betaCard().locator(".df-hub-downloads");
    assert.equal(await zhBetaBadge.innerText(), "0");
    assert.equal(await zhBetaBadge.getAttribute("title"), "0 次下载");
    // Earlier flows may leave another card selected; pick Alpha so the localized detail is checked.
    await alphaCard().click();
    await page.waitForFunction(() => document.querySelector(".df-hub-detail-title")?.textContent === "Alpha Research Loop");
    assert.equal(await page.locator(".df-hub-meta-downloads span").innerText(), "下载");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").innerText(), "1,280");
    assert.equal(await page.locator(".df-hub-meta-downloads strong").getAttribute("title"), "1,280 次下载");
    // The empty state and the typo-tolerance hint are localized; clearing restores the list.
    await page.locator("#df-hub-search").fill("alpha release");
    await page.locator(".df-hub-list-empty").waitFor();
    assert.match(await page.locator(".df-hub-list-empty").innerText(), /没有符合筛选条件的工作流/);
    assert.match(await page.locator(".df-hub-fuzzy-hint").innerText(), /拼写容错/);
    await page.locator("#df-hub-search").fill("");
    await waitForOrder(["Alpha Research Loop", "Beta Release Builder"]);
    await page.evaluate(() => { window.__setLanguage("en"); });
    await page.waitForFunction(() => document.querySelector("#df-hub-title")?.textContent === "Public Workflow Hub");
  });

  await step("switching to Studio preserves the Hub draft and never opens a separate UI", async () => {
    await page.locator("#df-hub-tab-submissions").click();
    await page.locator("#df-hub-pane-submissions").waitFor();
    const previewsBefore = (await calls("hubPreviewInstall")).length;
    await page.locator("[data-df-action=view-studio]").click();
    await page.locator("#studio-canvas").waitFor({ state: "visible" });
    assert.equal(await page.locator(".df-studio.is-hub").count(), 0);
    assert.equal(await page.locator(".df-hub-view").isVisible(), false);
    assert.equal(await page.locator(".df-toolbar__brand").innerText(), "Fixture Studio");
    assert.equal(await page.locator("[data-df-action=view-studio]").getAttribute("aria-pressed"), "true");
    await page.screenshot({ path: studioScreenshotPath, fullPage: false });
    await page.locator("[data-df-action=view-hub]").click();
    await page.locator(".df-hub-view").waitFor({ state: "visible" });
    assert.equal(await page.locator("#df-hub-pane-submissions").isVisible(), true, "the active submissions tab must survive a view switch");
    assert.equal(await page.locator(".df-hub-sub-card").count(), 2);
    assert.equal((await calls("hubPreviewInstall")).length, previewsBefore, "returning to the Hub must not remount and refetch");
  });

  await step("initial catalog error and retry work after a fresh Hub mount", async () => {
    await page.evaluate(() => { window.__state.failCatalog = true; window.__unmountHub(); });
    await page.waitForFunction(() => !document.querySelector(".df-hub-view"));
    await page.locator("[data-df-action=view-hub]").click();
    await page.locator(".df-hub-state-error").waitFor();
    assert.match(await page.locator(".df-hub-state-error").innerText(), /Could not load the public catalog/);
    await page.evaluate(() => { window.__state.failCatalog = false; });
    await page.locator(".df-hub-state-error button").click();
    await page.locator(".df-hub-detail-title").waitFor();
    await page.waitForFunction(() => document.querySelector(".df-hub-install") && !document.querySelector(".df-hub-install")?.disabled);
    assert.equal(await page.locator(".df-hub-detail-title").innerText(), "Alpha Research Loop");
  });

  await step("mobile layout has no horizontal overflow and screenshots are captured", async () => {
    await page.setViewportSize({ width: 700, height: 820 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => {
      const dialog = document.querySelector(".df-hub-view");
      const body = document.querySelector(".df-hub-body");
      const toolbar = document.querySelector(".df-toolbar");
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        dialog: dialog.scrollWidth - dialog.clientWidth,
        body: body.scrollWidth - body.clientWidth,
        toolbar: toolbar.scrollWidth - toolbar.clientWidth
      };
    });
    assert.ok(overflow.page <= 1, `page overflow ${overflow.page}`);
    assert.ok(overflow.dialog <= 1, `dialog overflow ${overflow.dialog}`);
    assert.ok(overflow.body <= 1, `body overflow ${overflow.body}`);
    assert.ok(overflow.toolbar <= 1, `toolbar overflow ${overflow.toolbar}`);
    const columns = await page.locator(".df-hub-browse").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.equal(columns, 1);
    await page.screenshot({ path: screenshotPath, fullPage: false });
  });

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join("; ")}`);
  console.log(JSON.stringify({ ok: true, steps: passed, screenshot: screenshotPath, desktopScreenshot: desktopScreenshotPath, studioScreenshot: studioScreenshotPath }));
} finally {
  await browser.close();
}
