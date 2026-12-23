// Download statistics for the DeepSeek Flow Hub.
//
// The Hub publishes `stats.json` with its Pages site
// (https://kanghelyu.org/deepseek-flow-hub/stats.json) as a build artifact; it
// is never committed to the protected `main` branch. Every workflow version has
// a matching asset in the Hub's GitHub release; GitHub exposes the cumulative
// `download_count` of each asset, and the scheduled Pages workflow folds those
// counters into `stats.json`. The plugin merges the counters into catalog
// entries (as `downloads`) and fetches bundles from the release asset URL when
// one is configured, so installs and previews are counted.

import { HUB_REPOSITORY, isValidHubId, isValidSemver } from "./hub-protocol.js";

export const HUB_STATS_SCHEMA = 1;
export const HUB_STATS_MAX_BYTES = 512 * 1024;
export const HUB_RELEASE_TAG = "catalog-bundles";
export const HUB_RELEASE_DOWNLOAD_BASE = `https://github.com/${HUB_REPOSITORY}/releases/download/${HUB_RELEASE_TAG}/`;

const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function isCount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/** Name of the release asset that stores one workflow bundle. */
export function releaseAssetName(id, version) {
  if (!isValidHubId(id) || !isValidSemver(version)) return null;
  return `${id}_${version}.json`;
}

/** Download URL of a release asset, or null when the base or inputs are unusable. */
export function releaseAssetUrl(id, version, downloadBase = HUB_RELEASE_DOWNLOAD_BASE) {
  const name = releaseAssetName(id, version);
  if (!name || typeof downloadBase !== "string" || downloadBase.trim() === "") return null;
  try {
    return new URL(name, downloadBase.endsWith("/") ? downloadBase : `${downloadBase}/`).href;
  } catch {
    return null;
  }
}

/**
 * Validate and normalize a parsed `stats.json`.
 *
 * Returns `{ schema, generatedAt, workflows: { [id]: { downloads, versions } } }`
 * or null when the document is unusable. Unknown fields are ignored, malformed
 * entries are dropped, and ids/versions must satisfy the Hub naming rules.
 */
export function normalizeHubStats(raw) {
  if (!isRecord(raw) || raw.schema !== HUB_STATS_SCHEMA || !isRecord(raw.workflows)) return null;
  const workflows = {};
  for (const [id, entry] of Object.entries(raw.workflows)) {
    if (!isValidHubId(id) || !isRecord(entry)) continue;
    let downloads = entry.downloads;
    let versions = {};
    if (isRecord(entry.versions)) {
      for (const [version, count] of Object.entries(entry.versions)) {
        if (isValidSemver(version) && isCount(count)) versions[version] = Math.floor(count);
      }
    }
    if (isCount(downloads)) downloads = Math.floor(downloads);
    else {
      // A stats document without a top-level sum still carries per-version counts.
      const counts = Object.values(versions);
      if (counts.length === 0) continue;
      downloads = counts.reduce((sum, count) => sum + count, 0);
    }
    workflows[id] = { downloads, versions };
  }
  let generatedAt = null;
  if (typeof raw.generatedAt === "string") {
    const parsed = Date.parse(raw.generatedAt);
    if (Number.isFinite(parsed)) generatedAt = new Date(parsed).toISOString();
  }
  return { schema: HUB_STATS_SCHEMA, generatedAt, workflows };
}

/**
 * Return a copy of a catalog index whose entries carry `downloads`.
 *
 * Entries without a measured count get `downloads: null` (unknown, not zero).
 * The input index is never mutated.
 */
export function mergeCatalogDownloads(index, stats) {
  const counts = isRecord(stats) && isRecord(stats.workflows) ? stats.workflows : {};
  const workflows = (Array.isArray(index?.workflows) ? index.workflows : []).map((entry) => {
    const measured = isRecord(counts) && own(counts, entry.id) ? counts[entry.id] : null;
    const downloads = isRecord(measured) && isCount(measured.downloads) ? Math.floor(measured.downloads) : null;
    return { ...entry, downloads };
  });
  return { ...index, workflows };
}
