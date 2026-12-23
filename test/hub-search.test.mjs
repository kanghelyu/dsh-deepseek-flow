import test from "node:test";
import assert from "node:assert/strict";
import {
  HUB_SORT_OPTIONS,
  entryDownloadCount,
  entryLatestPublishedAt,
  formatHubDownloads,
  formatHubDownloadsExact,
  hasHubQuery,
  hubSearchScore,
  mergeHubDownloads,
  normalizeHubSearchText,
  rankHubWorkflows,
  suggestedHubSort,
  tokenizeHubQuery,
} from "../src/client/hub-search.js";

function entry(overrides = {}) {
  return {
    id: "sample-flow",
    name: "Sample Flow",
    description: "Does sample things.",
    category: "general",
    tags: [],
    language: "en",
    authors: [{ name: "Tester", github: "tester" }],
    versions: [{ version: "1.0.0", publishedAt: "2026-01-01T00:00:00Z" }],
    ...overrides,
  };
}

test("normalizeHubSearchText folds case, accents, punctuation and keeps CJK", () => {
  assert.equal(normalizeHubSearchText("  Deep-Research!!  "), "deep research");
  assert.equal(normalizeHubSearchText("Café RÉSUMÉ"), "cafe resume");
  assert.equal(normalizeHubSearchText("研究 报告"), "研究 报告");
  assert.equal(normalizeHubSearchText(null), "");
  assert.equal(normalizeHubSearchText(undefined), "");
});

test("tokenizeHubQuery dedupes tokens and preserves order", () => {
  assert.deepEqual(tokenizeHubQuery("Release  release BUILDER"), ["release", "builder"]);
  assert.deepEqual(tokenizeHubQuery("   "), []);
  assert.deepEqual(tokenizeHubQuery("a-b a"), ["a", "b"]);
});

test("HUB_SORT_OPTIONS lists the four supported sort modes", () => {
  assert.deepEqual([...HUB_SORT_OPTIONS], ["hot", "newest", "relevance", "name"]);
  assert.equal(Object.isFrozen(HUB_SORT_OPTIONS), true);
});

test("entryLatestPublishedAt uses the newest version timestamp", () => {
  const value = entry({
    publishedAt: "2025-01-01T00:00:00Z",
    versions: [
      { version: "1.0.0", publishedAt: "2025-02-01T00:00:00Z" },
      { version: "1.2.0", publishedAt: "2026-06-01T00:00:00Z" },
      { version: "1.1.0", publishedAt: "not a date" },
    ],
  });
  assert.equal(entryLatestPublishedAt(value), Date.parse("2026-06-01T00:00:00Z"));
  assert.equal(entryLatestPublishedAt(entry({ versions: [] })), 0);
  assert.equal(entryLatestPublishedAt(entry({ versions: [], publishedAt: "2025-03-01T00:00:00Z" })), Date.parse("2025-03-01T00:00:00Z"));
  assert.equal(entryLatestPublishedAt({}), 0);
  assert.equal(entryLatestPublishedAt(null), 0);
});

test("entryDownloadCount accepts measured counts and rejects missing data", () => {
  assert.equal(entryDownloadCount({ downloads: 0 }), 0);
  assert.equal(entryDownloadCount({ downloads: 42.9 }), 42);
  assert.equal(entryDownloadCount({ downloads: "17" }), 17);
  assert.equal(entryDownloadCount({ downloads: null }), null);
  assert.equal(entryDownloadCount({ downloads: -1 }), null);
  assert.equal(entryDownloadCount({ downloads: "nope" }), null);
  assert.equal(entryDownloadCount({}), null);
  assert.equal(entryDownloadCount(null), null);
});

test("mergeHubDownloads attaches stats without mutating entries", () => {
  const catalog = [entry({ id: "alpha" }), entry({ id: "beta", downloads: 99 }), entry({ id: "gamma" })];
  const merged = mergeHubDownloads(catalog, {
    workflows: { alpha: { downloads: 1200, versions: { "1.0.0": 1200 } }, beta: 5, unknown: { downloads: 8 } },
  });
  assert.deepEqual(
    merged.map((item) => [item.id, item.downloads]),
    [
      ["alpha", 1200],
      ["beta", 5],
      ["gamma", null],
    ],
  );
  assert.equal(catalog[0].downloads, undefined, "input entries stay untouched");
  assert.equal(catalog[1].downloads, 99);
  assert.equal(mergeHubDownloads(catalog, null)[1].downloads, 99);
  assert.equal(mergeHubDownloads(null, { workflows: {} }).length, 0);
});

test("formatHubDownloads renders compact counts and hides unknown values", () => {
  assert.equal(formatHubDownloads(null), "");
  assert.equal(formatHubDownloads(undefined), "");
  assert.equal(formatHubDownloads(-3), "");
  assert.equal(formatHubDownloads(0), "0");
  assert.equal(formatHubDownloads(7), "7");
  assert.equal(formatHubDownloads(999), "999");
  assert.equal(formatHubDownloads(1000), "1k");
  assert.equal(formatHubDownloads(1234), "1.2k");
  assert.equal(formatHubDownloads(12345), "12.3k");
  assert.equal(formatHubDownloads(123456), "123.5k");
  assert.equal(formatHubDownloads(999999), "1M");
  assert.equal(formatHubDownloads(1234567), "1.2M");
  assert.equal(formatHubDownloadsExact(1234567), "1,234,567");
  assert.equal(formatHubDownloadsExact(null), "");
});

test("search finds prefix, substring and hyphen-insensitive matches", () => {
  const research = entry({ id: "deep-research", name: "Deep Research", tags: ["research", "citations"] });
  assert.ok(hubSearchScore(research, "resea") > 0, "prefix");
  assert.ok(hubSearchScore(research, "search") > 0, "substring");
  assert.ok(hubSearchScore(research, "deepresearch") > 0, "compound without hyphen");
  assert.ok(hubSearchScore(research, "deep-research") > 0, "hyphenated query");
  assert.equal(hubSearchScore(research, "zzz"), 0);
  assert.equal(hubSearchScore(research, ""), 0);
});

test("search tolerates typos and transpositions", () => {
  const flow = entry({ id: "flow-builder", name: "Flow Builder", description: "Build flows." });
  const research = entry({ id: "research", name: "Research", description: "Deep research." });
  assert.ok(hubSearchScore(flow, "flwo") > 0, "adjacent transposition");
  assert.ok(hubSearchScore(flow, "buidler") > 0, "one typo in a 7-letter word");
  assert.ok(hubSearchScore(research, "reserch") > 0, "missing letter");
  assert.ok(hubSearchScore(research, "researching") === 0, "long unrelated tokens do not silently match");
  assert.equal(hubSearchScore(entry({ id: "plain", name: "Plain", tags: [], description: "Tiny thing." }), "flwo"), 0);
});

test("typo matching reaches words embedded in compounds and real catalog authors", () => {
  const compound = entry({
    id: "research-loop",
    name: "Research Loop",
    description: "A workflow for careful, evidence-driven work.",
    authors: undefined,
    author: { github: "kanghelyu", name: "Kang He" },
  });
  assert.ok(hubSearchScore(compound, "flwo") > 0, "transposed token matches 'flow' inside 'workflow'");
  assert.ok(hubSearchScore(compound, "workflw") > 0, "missing letter inside 'workflow'");
  assert.ok(hubSearchScore(compound, "kanghelyu") > 0, "single catalog `author.github` is searchable");
  assert.ok(hubSearchScore(compound, "kang") > 0, "single catalog `author.name` is searchable");
  assert.equal(hubSearchScore(entry({ id: "plain", name: "Plain", tags: [], description: "Tiny thing." }), "flwo"), 0, "no accidental embedded match");
});

test("language is searchable by its English or Chinese label", () => {
  const zh = entry({ id: "zh-digest", name: "Weekly Digest", description: "自动生成周报。", language: "zh", authors: [] });
  const en = entry({ id: "en-digest", name: "Weekly Digest", description: "Auto digest.", language: "en", authors: [] });
  assert.ok(hubSearchScore(zh, "中文") > 0);
  assert.ok(hubSearchScore(zh, "chinese") > 0);
  assert.ok(hubSearchScore(en, "english") > 0);
  assert.equal(hubSearchScore(zh, "english"), 0);
});

test("short tokens only match word starts", () => {
  const maintainer = entry({
    id: "maintainer-tools",
    name: "Maintainer Toolkit",
    description: "Email digests for maintainers.",
    tags: ["maintenance"],
  });
  const ai = entry({ id: "ai-writer", name: "AI Writer", description: "Draft posts." });
  assert.ok(hubSearchScore(ai, "AI") > 0);
  assert.equal(hubSearchScore(maintainer, "ai"), 0, "'ai' must not match inside maintainer/email");
  assert.ok(hubSearchScore(maintainer, "ma") > 0, "prefix of a word");
});

test("subsequence matching handles abbreviated long tokens", () => {
  const research = entry({ id: "deep-research", name: "Deep Research", description: "Briefs." });
  assert.ok(hubSearchScore(research, "rsrch") > 0);
  assert.equal(hubSearchScore(entry({ id: "x", name: "Xylophone", description: "x" }), "rsrch"), 0);
});

test("multi-token queries require every token and reward phrases", () => {
  const exact = entry({ id: "release-builder", name: "Release Builder", description: "Package and publish." });
  const scattered = entry({
    id: "release-notes",
    name: "Release Notes",
    description: "A concise builder for porting notes across teams.",
  });
  const other = entry({ id: "builder", name: "Builder", description: "Builds things." });
  assert.ok(hubSearchScore(exact, "release builder") > hubSearchScore(scattered, "release builder"));
  assert.ok(hubSearchScore(scattered, "release builder") > 0, "tokens may come from different fields");
  assert.equal(hubSearchScore(other, "release builder"), 0);
  assert.equal(hubSearchScore(exact, "release builder zzz"), 0);
});

test("name matches outrank tag matches which outrank description-only matches", () => {
  const byName = entry({ id: "n", name: "Research Digest", description: "Summaries." });
  const byTag = entry({ id: "t", name: "Digest", tags: ["research"], description: "Summaries." });
  const byDescription = entry({ id: "d", name: "Digest", description: "Summaries of research." });
  const scores = [hubSearchScore(byName, "research"), hubSearchScore(byTag, "research"), hubSearchScore(byDescription, "research")];
  assert.ok(scores[0] > scores[1], `name ${scores[0]} should beat tag ${scores[1]}`);
  assert.ok(scores[1] > scores[2], `tag ${scores[1]} should beat description ${scores[2]}`);
});

test("search handles CJK descriptions and unicode author names", () => {
  const zh = entry({ id: "zh-flow", name: "Weekly Digest", description: "自动整理研究进展并生成周报。", authors: [{ name: "张伟", github: "zhangwei" }] });
  assert.ok(hubSearchScore(zh, "研究") > 0);
  assert.ok(hubSearchScore(zh, "周报") > 0);
  assert.ok(hubSearchScore(zh, "张伟") > 0);
  assert.equal(hubSearchScore(zh, "财务"), 0);
});

test("rankHubWorkflows sorts by hot: measured downloads, then recency, then name", () => {
  const catalog = [
    entry({ id: "unmeasured", name: "Unmeasured", downloads: null }),
    entry({ id: "zero", name: "Zero", downloads: 0 }),
    entry({ id: "old-popular", name: "Old Popular", downloads: 50, versions: [{ version: "1.0.0", publishedAt: "2025-01-01T00:00:00Z" }] }),
    entry({ id: "new-popular", name: "New Popular", downloads: 50, versions: [{ version: "1.0.0", publishedAt: "2026-05-01T00:00:00Z" }] }),
    entry({ id: "top", name: "Top", downloads: 500, versions: [{ version: "1.0.0", publishedAt: "2024-01-01T00:00:00Z" }] }),
    entry({ id: "tie-b", name: "Beta", downloads: 10, versions: [{ version: "1.0.0", publishedAt: "2026-02-01T00:00:00Z" }] }),
    entry({ id: "tie-a", name: "Alpha", downloads: 10, versions: [{ version: "1.0.0", publishedAt: "2026-02-01T00:00:00Z" }] }),
  ];
  const ids = rankHubWorkflows(catalog, { sort: "hot" }).map((item) => item.id);
  assert.deepEqual(ids, ["top", "new-popular", "old-popular", "tie-a", "tie-b", "zero", "unmeasured"]);
});

test("rankHubWorkflows newest uses the latest version publish time", () => {
  const catalog = [
    entry({ id: "older", name: "Older", versions: [{ version: "1.0.0", publishedAt: "2026-01-01T00:00:00Z" }] }),
    entry({ id: "recent-patch", name: "Recent Patch", versions: [{ version: "1.0.0", publishedAt: "2025-06-01T00:00:00Z" }, { version: "1.0.1", publishedAt: "2026-03-01T00:00:00Z" }] }),
    entry({ id: "undated", name: "Undated", versions: [] }),
  ];
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "newest" }).map((item) => item.id), ["recent-patch", "older", "undated"]);
});

test("rankHubWorkflows name sorts case-insensitively", () => {
  const catalog = [entry({ id: "b", name: "beta" }), entry({ id: "a", name: "Alpha" }), entry({ id: "c", name: "Gamma" })];
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "name" }).map((item) => item.id), ["a", "b", "c"]);
});

test("rankHubWorkflows relevance ranks score first and uses hot tie-breakers", () => {
  const catalog = [
    entry({ id: "desc", name: "Digest", description: "Summaries of research.", downloads: 99 }),
    entry({ id: "tag", name: "Digest", tags: ["research"], downloads: 5 }),
    entry({ id: "name-low", name: "Research Basic", downloads: 1 }),
    entry({ id: "name-high", name: "Research Pro", downloads: 10 }),
    entry({ id: "other", name: "Invoice", description: "Billing." }),
  ];
  const ids = rankHubWorkflows(catalog, { sort: "relevance", query: "research" }).map((item) => item.id);
  assert.deepEqual(ids, ["name-high", "name-low", "tag", "desc"]);
  assert.equal(ids.includes("other"), false);
});

test("empty query shows all entries and relevance falls back to hot", () => {
  const catalog = [entry({ id: "a", name: "A", downloads: 1 }), entry({ id: "b", name: "B", downloads: 9 }), entry({ id: "c", name: "C", downloads: null })];
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "relevance", query: "   " }).map((item) => item.id), ["b", "a", "c"]);
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "hot", query: "" }).map((item) => item.id), ["b", "a", "c"]);
});

test("rankHubWorkflows preserves input order ties and does not mutate the input", () => {
  const catalog = [entry({ id: "b", name: "Same" }), entry({ id: "a", name: "Same" })];
  const snapshot = catalog.map((item) => item.id);
  const ranked = rankHubWorkflows(catalog, { sort: "hot" });
  assert.deepEqual(ranked.map((item) => item.id), ["a", "b"]);
  assert.deepEqual(catalog.map((item) => item.id), snapshot);
  assert.notEqual(ranked, catalog);
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "bogus" }).map((item) => item.id), ["a", "b"]);
  assert.deepEqual(rankHubWorkflows([null, undefined, entry({ id: "ok", name: "Okay" })], { sort: "hot" }).map((item) => item.id), ["ok"]);
});

test("rankHubWorkflows combines fuzzy query with every sort mode", () => {
  const catalog = [
    entry({ id: "a", name: "Release Builder", downloads: 5, versions: [{ version: "1.0.0", publishedAt: "2025-01-01T00:00:00Z" }] }),
    entry({ id: "b", name: "Builder Release", downloads: 50, versions: [{ version: "1.0.0", publishedAt: "2026-01-01T00:00:00Z" }] }),
    entry({ id: "c", name: "Unrelated", downloads: 500 }),
  ];
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "hot", query: "relese" }).map((item) => item.id), ["b", "a"]);
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "newest", query: "relese" }).map((item) => item.id), ["b", "a"]);
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "name", query: "relese" }).map((item) => item.id), ["b", "a"]);
  assert.deepEqual(rankHubWorkflows(catalog, { sort: "relevance", query: "relese" }).map((item) => item.id), ["b", "a"]);
});

test("suggestedHubSort auto-selects relevance until the user pins a sort", () => {
  assert.equal(suggestedHubSort("research", "hot"), "relevance");
  assert.equal(suggestedHubSort("research", "relevance"), "relevance");
  assert.equal(suggestedHubSort("research", "newest"), "newest");
  assert.equal(suggestedHubSort("research", "hot", true), "hot");
  assert.equal(suggestedHubSort("", "relevance"), "hot");
  assert.equal(suggestedHubSort("", "hot"), "hot");
  assert.equal(hasHubQuery("  "), false);
  assert.equal(hasHubQuery("a"), true);
});
