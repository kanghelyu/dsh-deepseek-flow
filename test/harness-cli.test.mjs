import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { resolveHarnessLaunch } from "../scripts/harness-cli.mjs";

test("harness launch prefers an explicit Node/entry pair over a desktop fallback", () => {
  const desktop = join("apps", "DeepSeek Harness.exe");
  assert.deepEqual(resolveHarnessLaunch({
    desktop, cliNode: "node.exe", cliEntry: "dsh-entry.js", cli: "other-dsh"
  }), { command: "node.exe", args: ["dsh-entry.js"], electronRunAsNode: false });
});

test("harness launch scopes Electron node mode to the desktop fallback", () => {
  const desktop = join("apps", "DeepSeek Harness.exe");
  const expected = join(dirname(desktop), "resources", "app.asar", "dsh", "node_modules",
    "@deepseek-ai", "dsh-desktop-host", "lib", "cli.js");
  assert.deepEqual(resolveHarnessLaunch({ desktop: desktop }), {
    command: desktop, args: ["--expose-internals", expected], electronRunAsNode: true
  });
  assert.deepEqual(resolveHarnessLaunch({ desktop, cli: "other-dsh" }), {
    command: desktop, args: ["--expose-internals", expected], electronRunAsNode: true
  });
  assert.deepEqual(resolveHarnessLaunch({ cli: "other-dsh" }), {
    command: "other-dsh", args: [], electronRunAsNode: false
  });
  assert.deepEqual(resolveHarnessLaunch({}), {
    command: "dsh", args: [], electronRunAsNode: false
  });
});

test("harness launch rejects half an explicit CLI pair", () => {
  const message = "DSH_CLI_NODE and DSH_CLI_ENTRY must be provided together";
  assert.throws(() => resolveHarnessLaunch({ cliNode: "node.exe" }), { message });
  assert.throws(() => resolveHarnessLaunch({ cliEntry: "dsh-entry.js" }), { message });
});

test("harness E2E validates a partial explicit CLI before creating its scratch directory", () => {
  const repo = dirname(dirname(fileURLToPath(import.meta.url)));
  const scratch = join(repo, ".test-tmp");
  const harnessEntries = () => (existsSync(scratch) ? readdirSync(scratch).filter((name) => name.startsWith("harness-")).sort() : []);
  const before = harnessEntries();
  const env = { ...process.env, DSH_CLI_NODE: process.execPath };
  delete env.DSH_CLI_ENTRY;
  delete env.DSH_DESKTOP;
  delete env.DSH_CLI;
  const run = spawnSync(process.execPath, [join(repo, "scripts", "harness-e2e.mjs")], {
    cwd: repo, env, encoding: "utf8", timeout: 15000, windowsHide: true
  });
  assert.equal(run.error, undefined);
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /DSH_CLI_NODE and DSH_CLI_ENTRY must be provided together/);
  const after = harnessEntries();
  assert.deepEqual(after, before);
});
