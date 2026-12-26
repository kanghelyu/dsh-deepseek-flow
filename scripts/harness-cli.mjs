import { dirname, join } from "node:path";

// Resolve the CLI used by the opt-in harness E2E without touching the
// environment or filesystem, so the selection rules can be unit-tested.
export function resolveHarnessLaunch({ desktop, cliNode, cliEntry, cli }) {
  const hasNode = Boolean(cliNode);
  const hasEntry = Boolean(cliEntry);
  if (hasNode !== hasEntry) {
    throw new Error("DSH_CLI_NODE and DSH_CLI_ENTRY must be provided together");
  }
  if (hasNode) {
    return { command: cliNode, args: [cliEntry], electronRunAsNode: false };
  }
  if (desktop) {
    return {
      command: desktop,
      args: ["--expose-internals", join(dirname(desktop), "resources", "app.asar", "dsh",
        "node_modules", "@deepseek-ai", "dsh-desktop-host", "lib", "cli.js")],
      electronRunAsNode: true
    };
  }
  return { command: cli ?? "dsh", args: [], electronRunAsNode: false };
}
