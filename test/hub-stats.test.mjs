import assert from "node:assert/strict";
import test from "node:test";
import {
  HUB_RELEASE_DOWNLOAD_BASE,
  HUB_STATS_SCHEMA,
  mergeCatalogDownloads,
  normalizeHubStats,
  releaseAssetName,
  releaseAssetUrl
} from "../lib/hub-stats.js";

const index = {
  schema: 1,
  workflows: [
    { id: "research-brief", name: "Research Brief", versions: [{ version: "1.0.0" }] },
    { id: "data-cleanup", name: "Data Cleanup", versions: [{ version: "1.0.0" }] }
  ]
};

test("stats documents are validated and normalized", () => {
  const stats = normalizeHubStats({
    schema: 1,
    generatedAt: "2026-12-22T06:00:00.000Z",
    extra: "ignored",
    workflows: {
      "research-brief": {
        downloads: 1250,
        versions: { "1.0.0": 1000, "1.1.0": 250, "not-a-version": 99 }
      },
      "data-cleanup": { versions: { "1.0.0": 7.9 } },
      "Bad ID": { downloads: 5 },
      "no-counts": { versions: {} },
      "negative": { downloads: -1 },
      "constructor": { downloads: 3 }
    }
  });
  assert.equal(stats.schema, HUB_STATS_SCHEMA);
  assert.equal(stats.generatedAt, "2026-12-22T06:00:00.000Z");
  assert.deepEqual(stats.workflows["research-brief"], { downloads: 1250, versions: { "1.0.0": 1000, "1.1.0": 250 } });
  assert.deepEqual(stats.workflows["data-cleanup"], { downloads: 7, versions: { "1.0.0": 7 } }, "missing sum is derived from versions");
  assert.equal(stats.workflows["Bad ID"], undefined);
  assert.equal(stats.workflows["no-counts"], undefined);
  assert.equal(stats.workflows["negative"], undefined);
  assert.equal(stats.workflows["constructor"].downloads, 3);
  assert.equal(Object.getPrototypeOf(stats.workflows), Object.prototype);
  assert.equal(normalizeHubStats({ schema: 1, workflows: [] }), null);
  assert.equal(normalizeHubStats({ schema: 2, workflows: {} }), null);
  assert.equal(normalizeHubStats("nope"), null);
  assert.equal(normalizeHubStats({ schema: 1, workflows: {}, generatedAt: "not a date" }).generatedAt, null);
});

test("catalog entries receive downloads without mutating the index", () => {
  const snapshot = structuredClone(index);
  const merged = mergeCatalogDownloads(index, {
    schema: 1,
    workflows: { "research-brief": { downloads: 1250, versions: {} } }
  });
  assert.equal(merged.workflows[0].downloads, 1250);
  assert.equal(merged.workflows[1].downloads, null);
  assert.equal(merged.schema, index.schema);
  assert.deepEqual(index, snapshot, "source index is untouched");
  assert.equal("downloads" in index.workflows[0], false);
  const withoutStats = mergeCatalogDownloads(index, null);
  assert.deepEqual(withoutStats.workflows.map((entry) => entry.downloads), [null, null]);
});

test("release asset names and URLs are derived safely", () => {
  assert.equal(releaseAssetName("research-brief", "1.2.3"), "research-brief_1.2.3.json");
  assert.equal(releaseAssetName("research-brief", "1.2"), null);
  assert.equal(releaseAssetName("Bad ID", "1.2.3"), null);
  assert.equal(releaseAssetUrl("research-brief", "1.2.3"), `${HUB_RELEASE_DOWNLOAD_BASE}research-brief_1.2.3.json`);
  assert.equal(
    releaseAssetUrl("research-brief", "1.2.3", "https://example.test/downloads/catalog-bundles"),
    "https://example.test/downloads/catalog-bundles/research-brief_1.2.3.json"
  );
  assert.equal(releaseAssetUrl("research-brief", "1.2.3", ""), null);
  assert.equal(releaseAssetUrl("research-brief", "1.2.3", "not a url"), null);
  assert.ok(HUB_RELEASE_DOWNLOAD_BASE.endsWith("/releases/download/catalog-bundles/"));
});
