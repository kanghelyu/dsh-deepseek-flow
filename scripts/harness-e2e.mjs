// Opt-in integration test. No account, external model or existing DSH profile needed.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const scratch = resolve(root, ".test-tmp");
await mkdir(scratch, { recursive: true });
const home = await mkdtemp(join(scratch, "harness-"));
const profile = join(home, "profiles", "web");
const desktop = process.env.DSH_DESKTOP;
const env = { ...process.env, DSH_HOME: home };
const cliNode = process.env.DSH_CLI_NODE;
const cliEntry = process.env.DSH_CLI_ENTRY;
if (Boolean(cliNode) !== Boolean(cliEntry)) {
  throw new Error("DSH_CLI_NODE and DSH_CLI_ENTRY must be provided together");
}
const explicitCli = Boolean(cliNode && cliEntry);
const cli = desktop && !explicitCli ? ["--expose-internals", join(dirname(desktop), "resources", "app.asar", "dsh",
  "node_modules", "@deepseek-ai", "dsh-desktop-host", "lib", "cli.js")] : [];
if (desktop) env.ELECTRON_RUN_AS_NODE = "1";
function launch(...args) {
  const command = explicitCli ? cliNode : (desktop ?? process.env.DSH_CLI ?? "dsh");
  const argv = explicitCli ? [cliEntry, "web", ...args] : [...cli, "web", ...args];
  return spawn(command, argv, {
    cwd: home, windowsHide: true, env, stdio: ["ignore", "pipe", "pipe"]
  });
}

async function install() {
  const init = launch("--help");
  init.stdout.resume();
  init.stderr.resume();
  assert.equal((await once(init, "exit"))[0], 0, "Failed to initialize the temporary DSH profile");
  const pkg = JSON.parse(await readFile(join(profile, "package.json"), "utf8"));
  const plugin = join(profile, "node_modules", "deepseek-flow");
  const fixture = join(profile, "node_modules", "flow-fixture");
  await mkdir(plugin, { recursive: true });
  await mkdir(fixture, { recursive: true });
  for (const item of ["lib", "skills", "package.json", "cordis.patch.yml"]) {
    await cp(join(root, item), join(plugin, item), { recursive: true });
  }
  await symlink(join(root, "node_modules"), join(plugin, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  await writeFile(join(fixture, "package.json"), JSON.stringify({ name: "flow-fixture", type: "module", main: "index.js" }));
  await writeFile(join(fixture, "index.js"), `export * from ${JSON.stringify(new URL("./harness-fixture.mjs", import.meta.url).href)};`);
  pkg.dependencies["deepseek-flow"] = "file:node_modules/deepseek-flow";
  pkg.dsh.profile.bundles.push("deepseek-flow");
  await writeFile(join(profile, "package.json"), JSON.stringify(pkg));
  await writeFile(join(profile, "cordis.patch.yml"), `
- insert:
    - id: flow-fixture
      name: flow-fixture
- id: agent-default-model
  name: '@deepseek-ai/dsh-agent-default-model'
  config:
    provider: flow-test
    model: scripted
- id: agent-preset-registry
  name: '@deepseek-ai/dsh-agent-preset-registry'
  config:
    default: standard
    selectedDefault: standard
- id: ui-settings-general
  name: '@deepseek-ai/dsh-client-ui-settings-general'
  config:
    welcomeNoticeVersion: 2026-09-28.1
`);
}

function address(host) {
  return new Promise((accept, reject) => {
    let buffer = "";
    const timeout = setTimeout(() => reject(new Error("DSH did not start")), 30000);
    host.on("error", reject);
    host.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`DSH exited with code ${code}`));
    });
    host.stderr.on("data", (data) => console.error(String(data).replace(/https?:\/\/\S+/g, "[url]")));
    host.stdout.on("data", (data) => {
      buffer += data;
      const url = buffer.match(/http:\/\/127\.0\.0\.1:\d+\S*(?=\s)/)?.[0];
      if (url) {
        clearTimeout(timeout);
        accept(url);
      }
    });
  });
}

async function verify(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(15000);
  const clickTab = (name) => page.getByText(name, { exact: true }).first().click();
  const action = (name) => page.locator(`[data-df-action="${name}"]`);
  const input = page.locator("textarea,[contenteditable=true]").first();
  const send = async (text) => {
    await input.fill(text);
    await page.getByRole("button", { name: "Send message", exact: true }).first().click();
  };
  const signal = (name) => writeFile(join(home, name), "");
  const selected = async () => (await page.locator("[data-df-role=flow-switcher] option:checked").textContent()).trim();
  await send("Initialize test session");
  await page.getByText("Flow test", { exact: true }).last().waitFor();
  await clickTab("DeepSeek Flow");
  await action("resident-enable").click();
  await page.waitForSelector("[data-df-action=resident-toggle][aria-checked=true]");
  await clickTab("Chat");
  await send("Flow integration");
  await clickTab("DeepSeek Flow");
  const live = page.locator(".df-livebar");
  const assertAutoFocused = async (label) => {
    await page.waitForFunction((wanted) => {
      const box = document.querySelector(".df-canvas")?.getBoundingClientRect();
      const node = document.querySelector(".df-graph__node.is-run-running");
      if (!box || !node) return false;
      if (wanted && !(node.textContent || "").includes(wanted)) return false;
      const rect = node.getBoundingClientRect();
      return Math.abs(rect.left + rect.width / 2 - box.left - box.width / 2) <= 3
        && Math.abs(rect.top + rect.height / 2 - box.top - box.height / 2) <= 3;
    }, label);
  };
  const scoresButton = action("show-scores");
  const scoresDialog = page.locator(".df-scores");
  const closeScores = async () => {
    await page.keyboard.press("Escape");
    await scoresDialog.waitFor({ state: "hidden" });
  };
  await live.filter({ hasText: "Checking the brief" }).waitFor();
  assert.equal(await selected(), "DSF-Digest");
  assert.equal(await page.locator(".df-graph__node.is-run-running").count(), 1);
  await assertAutoFocused("Draft");
  assert.equal(await page.locator(".df-graph__edge.is-run-active").count(), 1);
  assert.equal(await live.locator("progress").getAttribute("value"), "1");
  await signal("draft-visible");
  await scoresButton.filter({ hasText: "Candidate r2" }).waitFor();
  await action("show-versions").filter({ hasText: "r2" }).waitFor();
  await scoresButton.click();
  let scores = await scoresDialog.innerText();
  assert.match(scores, /Accepted: r1 · Fail · loss 0\.6/);
  assert.match(scores, /Candidate: r2 · awaiting next run/);
  assert.match(scores, /Initial run/);
  await closeScores();
  await signal("candidate-saved-visible");
  await live.filter({ hasText: "Checking the candidate" }).waitFor();
  assert.equal(await selected(), "DSF-Digest");
  assert.equal(await page.locator(".df-graph__node.is-run-running").count(), 1);
  await assertAutoFocused("Draft");
  await scoresButton.filter({ hasText: "Candidate r2" }).waitFor();
  await signal("candidate-run-visible");
  await scoresButton.filter({ hasText: "Candidate r3" }).waitFor();
  await action("show-versions").filter({ hasText: "r3" }).waitFor();
  await scoresButton.click();
  scores = await scoresDialog.innerText();
  assert.match(scores, /Accepted: r2 · Pass · loss 0\.2/);
  assert.match(scores, /Candidate: r3 · awaiting next run/);
  assert.match(scores, /Checks passed/);
  await closeScores();
  await signal("promoted-visible");
  await live.filter({ hasText: "Checking the candidate again" }).waitFor();
  await signal("rollback-run-visible");
  await scoresButton.filter({ hasText: "Accepted r4" }).waitFor();
  await action("show-versions").filter({ hasText: "r4" }).waitFor();
  await page.locator(".df-status").filter({ hasText: /rolled back r4/i }).waitFor();
  await scoresButton.click();
  scores = await scoresDialog.innerText();
  assert.match(scores, /Accepted: r4 · Pass · loss 0\.2/);
  assert.doesNotMatch(scores, /Candidate:/);
  assert.match(scores, /r3 · Fail · loss 0\.5/);
  assert.match(scores, /Not better/);
  await closeScores();
  await signal("rollback-visible");
  await live.filter({ hasText: "Running · Verify" }).waitFor();
  assert.equal(await selected(), "DSF-Quality Check");
  await signal("verify-visible");
  await page.locator("[data-df-role=flow-switcher] option:checked").filter({ hasText: "DSF-Digest" })
    .waitFor({ state: "attached" });
  await action("show-versions").filter({ hasText: "r4" }).waitFor();
  const editor = page.locator(".df-inspector textarea").first();
  const revised = await editor.inputValue();
  assert.match(revised, /Require the exact deadline/);
  assert.equal(await action("save-flow").isDisabled(), true);
  assert.equal(await action("apply-topology").count(), 0);
  await action("show-versions").click();
  const preview = page.locator(".df-versions pre").first();
  const menu = page.locator(".df-versions select");
  await menu.waitFor();
  await preview.waitFor();
  assert.deepEqual(await menu.locator("option").evaluateAll((items) => items.map((item) => Number(item.value))), [3, 2, 1]);
  assert.match(await menu.locator("option:checked").innerText(), /Candidate/);
  assert.equal(await preview.textContent(), revised);
  await menu.selectOption("1");
  assert.match(await menu.locator("option:checked").innerText(), /Original/);
  await page.waitForFunction((changedFrom) => {
    const shown = document.querySelector(".df-versions pre");
    return shown && shown.textContent !== changedFrom;
  }, revised);
  const original = await preview.textContent();
  assert.doesNotMatch(original, /Require the exact deadline/);
  await page.locator('[data-df-action="restore-version"]:not([disabled])').waitFor();
  await action("restore-version").click();
  await action("show-versions").filter({ hasText: "r5" }).waitFor();
  assert.equal(await editor.inputValue(), original);
  await action("show-versions").click();
  await menu.waitFor();
  assert.deepEqual(await menu.locator("option").evaluateAll((items) => items.map((item) => Number(item.value))), [4, 3, 2, 1]);
  const labels = await menu.locator("option").allTextContents();
  assert.match(labels[0], /rolled back/);
  assert.match(labels[1], /Candidate/);
  assert.match(labels[2], /Candidate/);
  assert.match(labels[3], /Original/);
  await menu.selectOption("1");
  await page.waitForFunction((wanted) => document.querySelector(".df-versions pre")?.textContent === wanted, original);
  await page.keyboard.press("Escape");
  await page.locator(".df-versions").waitFor({ state: "hidden" });
  for (let revision = 6; revision <= 9; ++revision) {
    await editor.fill(`# Digest revision ${revision}`);
    await action("show-versions").filter({ hasText: `r${revision}` }).waitFor();
  }
  await action("show-versions").click();
  await menu.waitFor();
  assert.deepEqual(await menu.locator("option").evaluateAll((items) => items.map((item) => Number(item.value))), [8, 7, 6, 5, 4, 1]);
  await menu.selectOption("1");
  await page.waitForFunction((wanted) => document.querySelector(".df-versions pre")?.textContent === wanted, original);
  assert.equal(await preview.textContent(), original);
  await action("restore-version").click();
  await action("show-versions").filter({ hasText: "r10" }).waitFor();
  assert.equal(await editor.inputValue(), original);
  await clickTab("Chat");
  await page.getByText("Fixture complete", { exact: true }).waitFor();
  await input.click();
  await input.pressSequentially("/dsf", { delay: 60 });
  for (const name of ["dsf-digest", "dsf-quality-check", "deepseek-flow"]) {
    await page.getByText(name, { exact: true }).first().waitFor();
  }
  const choice = page.getByText("dsf-quality-check", { exact: true });
  assert.equal(await choice.count(), 1);
  await choice.click();
  await page.keyboard.type("Run the selected skill");
  await page.getByRole("button", { name: "Send message", exact: true }).first().click();
  await page.getByText(/Slash skill (loaded|missing)/).last().waitFor();
  assert.equal(await page.getByText(/Slash skill (loaded|missing)/).last().innerText(), "Slash skill loaded");
  await clickTab("DeepSeek Flow");
  await page.locator("[data-df-role=flow-switcher] option:checked").filter({ hasText: "DSF-Quality Check" }).waitFor({ state: "attached" });
  await clickTab("Chat");
  await send("Test the routing gate");
  await clickTab("DeepSeek Flow");
  await live.filter({ hasText: "Running · Fix" }).waitFor();
  assert.equal(await selected(), "DSF-Checks");
  await assertAutoFocused("Fix");
  assert.equal(await page.locator(".df-graph__edge.is-run-active").count(), 1);
  assert.equal(await page.locator(".df-graph__edge.is-feedback.is-run-active").count(), 0);
  const checkFit = async () => {
    await page.getByRole("button", { name: "Fit all", exact: true }).click();
    await page.waitForFunction(() => {
      const box = document.querySelector(".df-canvas").getBoundingClientRect();
      const nodes = [...document.querySelectorAll(".df-graph__node")];
      return nodes.length === 9 && nodes.every((node) => {
        const rect = node.getBoundingClientRect();
        return rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom;
      });
    });
  };
  await checkFit();
  await signal("fix-visible");
  await page.locator(".df-graph__edge.is-feedback.is-run-active").waitFor();
  await live.filter({ hasText: "Running · Draft" }).waitFor();
  await assertAutoFocused("Draft");
  await page.setViewportSize({ width: 820, height: 750 });
  await assertAutoFocused("Draft");
  await checkFit();
  await signal("retry-visible");
  await live.filter({ hasText: "Completed" }).waitFor();
  assert.equal(await page.locator(".df-graph__node.is-run-running").count(), 0);
  await page.setViewportSize({ width: 1536, height: 870 });
  await clickTab("Chat");
  await page.getByText("Gate routing passed", { exact: true }).waitFor();
  await clickTab("DeepSeek Flow");
  await action("resident-toggle").click();
  await page.waitForSelector("[data-df-action=resident-toggle][aria-checked=false]");
  await action("file-menu").click();
  const download = page.waitForEvent("download");
  await action("export-json").click();
  const exported = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.equal(exported.docRoot, undefined);
  assert.equal(exported.sessionId, undefined);
  assert.equal(exported.nodes.length, 9);
  assert.equal(exported.edges.find((edge) => edge.target === "fix").sourceHandle, "false");
  assert.match(exported.workflowContent, /Bounded feedback loops/);
  await action("file-menu").click();
  const fileChooser = page.waitForEvent("filechooser");
  await action("import-json").click();
  const copy = { ...exported, id: "imported", name: "Imported draft" };
  await (await fileChooser).setFiles({
    name: "flow.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(copy))
  });
  await page.locator("[data-df-role=flow-switcher] option:checked").filter({ hasText: "Imported draft" }).waitFor({ state: "attached" });
  await page.getByRole("button", { name: /Apply changes/ }).first().waitFor();
  await checkFit();
  await action("apply-topology").click();
  await action("confirm-apply-topology").click();
  await page.locator(".df-status").filter({ hasText: /Checks topology reviewed|not written|was applied|failed/i })
    .waitFor().catch(async () => assert.fail(`Review status: ${await page.locator(".df-status").innerText()}`));
  assert.match(await page.locator(".df-status").innerText(), /Checks topology reviewed/);
  await action("show-versions").filter({ hasText: "r1" }).waitFor();
  const positions = await page.locator(".df-graph__node").evaluateAll((nodes) =>
    nodes.map((node) => [node.style.left, node.style.top].join(",")));
  assert.equal(new Set(positions).size, 9, "reviewed nodes must retain the draft layout");
  await action("logic-validation").click();
  const status = page.locator(".df-status");
  await status.filter({ hasText: /Agent logic validation completed|failed/i }).waitFor();
  assert.match(await status.innerText(), /validation completed/);
  await page.getByText("Check evidence for dates", { exact: true }).click();
  await page.locator(".df-inspector h3").filter({ hasText: "Facts" }).waitFor();
  const step = page.locator(".df-inspector .df-markdown-editor");
  const source = await step.inputValue();
  await action("optimize-document").click();
  await action("accept-optimization").waitFor()
    .catch(async () => assert.fail(`Document review status: ${await status.innerText()}`));
  assert.equal(await step.inputValue(), source, "preview must leave Markdown untouched");
  const switcher = page.locator("[data-df-role=flow-switcher]");
  const chooseFacts = async (id) => {
    await switcher.selectOption(id);
    await page.locator(".df-inspector h3").filter({ hasText: "WORKFLOW.md" }).waitFor();
    await page.locator(".df-docitem__label").filter({ hasText: "Facts" }).click();
    await page.locator(".df-inspector h3").filter({ hasText: "Facts" }).waitFor();
  };
  await chooseFacts("checks");
  assert.equal(await action("accept-optimization").count(), 0, "same step id in a different workflow");
  await chooseFacts("imported");
  await action("accept-optimization").click();
  await action("show-versions").filter({ hasText: "r2" }).waitFor();
  assert.match(await step.inputValue(), /require dated sources/);
  await clickTab("Chat");
  await clickTab("DeepSeek Flow");
  await page.locator(".df-docitem__label").filter({ hasText: "Facts" }).click();
  await page.locator(".df-inspector h3").filter({ hasText: "Facts" }).waitFor();
  assert.match(await step.inputValue(), /require dated sources/);
  assert.equal(await action("accept-optimization").count(), 0, "a decided proposal should stay closed");
  assert.deepEqual(errors, []);
  console.log("Harness E2E passed: resident prompt, real tools, single-run RSI candidate/promotion/rollback, pinned history, slash invocation, Boolean gates, retry, live auto-focus, fit, portable JSON, topology review and document assistant");
}

let host, browser;
try {
  await install();
  host = launch("--no-open", "--host", "127.0.0.1", "--port", "0");
  const url = await address(host);
  browser = await chromium.launch({ channel: process.env.DSH_BROWSER || undefined });
  const page = await browser.newPage({ viewport: { width: 1536, height: 870 }, locale: "en-US" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await verify(page);
} finally {
  await browser?.close();
  if (host?.pid && host.exitCode === null && host.signalCode === null) {
    const closed = once(host, "exit");
    host.kill();
    await closed;
  }
  if (dirname(home) === scratch) await rm(home, { recursive: true, force: true, maxRetries: 3 });
}
