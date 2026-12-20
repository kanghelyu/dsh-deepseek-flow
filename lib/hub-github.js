// Resolve GitHub credentials for an explicit publish action. Tokens are held
// in memory for the duration of the request only and are never sent back to
// Studio, written into workflow files, or included in diagnostics.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const runGh = promisify(execFile);

export async function resolveGitHubToken(env = process.env, execute = runGh) {
  for (const key of ["DEEPSEEK_FLOW_GITHUB_TOKEN", "GH_TOKEN", "GITHUB_TOKEN"]) {
    const value = env[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  try {
    const { stdout } = await execute("gh", ["auth", "token"], {
      timeout: 10000,
      windowsHide: true,
      maxBuffer: 16 * 1024,
      env
    });
    const token = String(stdout ?? "").trim();
    return token || null;
  } catch {
    return null;
  }
}

export const hubGithubInternals = { runGh };
