// Search, ranking and download formatting for the public Workflow Hub.
//
// Pure and dependency-free: the plugin bundle imports this module directly and
// the hub site uses a byte-identical vendored copy
// (`dsh-deepseek-flow-hub/site/hub-search.js`, staged next to index.html by
// `scripts/build-site.mjs`). Keep both copies byte-identical; copy this file
// over `dsh-deepseek-flow-hub/site/hub-search.js` whenever it changes.

/** Sort modes exposed by both hub surfaces, in menu order. */
export const HUB_SORT_OPTIONS = Object.freeze(["hot", "newest", "relevance", "name"]);

// Field weights for relevance scoring. Name and identity matches dominate;
// descriptions keep long prose from outranking a real title match.
const FIELD_WEIGHTS = Object.freeze({
  name: 10,
  id: 7,
  tags: 6,
  category: 5,
  description: 2.5,
  author: 2,
  language: 1.5,
});

const EXACT_WORD_QUALITY = 1.05;
const PREFIX_QUALITY = 1;
const SUBSTRING_QUALITY = 0.85;
const TYPO_QUALITY_NEAR = 0.72;
const TYPO_QUALITY_FAR = 0.5;
const SUBSEQUENCE_QUALITY = 0.35;
const PHRASE_BONUS_NAME = 12;
const PHRASE_BONUS_TAGS = 8;
const PHRASE_BONUS_ID = 6;
const EXACT_NAME_BONUS = 20;

function normalizeCount(value) {
  let number = value;
  if (typeof number === "string" && /^\d+$/.test(number.trim())) number = Number(number.trim());
  if (typeof number !== "number" || !Number.isFinite(number) || number < 0) return null;
  return Math.floor(number);
}

/**
 * Normalize text for matching: Unicode-compatible case folding with accents
 * removed, punctuation and symbols collapsed to single spaces. CJK text is
 * preserved so Chinese queries match descriptions that contain them.
 */
export function normalizeHubSearchText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Split a query into unique normalized tokens, preserving query order. */
export function tokenizeHubQuery(query) {
  const normalized = normalizeHubSearchText(query);
  if (!normalized) return [];
  const seen = new Set();
  const tokens = [];
  for (const token of normalized.split(" ")) {
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}

/** Latest publish time (ms) of a catalog entry, from its versions. */
export function entryLatestPublishedAt(entry) {
  if (!entry || typeof entry !== "object") return 0;
  let latest = 0;
  const consider = (value) => {
    const time = typeof value === "number" ? value : Date.parse(value ?? "");
    if (Number.isFinite(time) && time > latest) latest = time;
  };
  consider(entry.publishedAt);
  if (Array.isArray(entry.versions)) {
    for (const version of entry.versions) consider(version?.publishedAt);
  }
  return latest;
}

/** Measured download count of an entry, or null when no measurement exists. */
export function entryDownloadCount(entry) {
  const value = entry && typeof entry === "object" ? entry.downloads : null;
  return normalizeCount(value);
}

/**
 * Attach download counts from a stats document (`{ workflows: { [id]: { downloads } } }`)
 * to catalog entries. Entries without a measurement keep `downloads: null`;
 * an existing numeric `downloads` field is retained when stats are absent.
 */
export function mergeHubDownloads(entries, stats) {
  const map = stats && typeof stats === "object" && stats.workflows && typeof stats.workflows === "object" ? stats.workflows : null;
  const list = Array.isArray(entries) ? entries : [];
  return list.map((entry) => {
    const raw = map && entry ? map[entry.id] : undefined;
    const value = raw && typeof raw === "object" ? raw.downloads : raw;
    return { ...entry, downloads: normalizeCount(value === undefined ? entry?.downloads : value) };
  });
}

/** Compact human-readable download count: 0, 42, 1.2k, 12.3k, 1.2M. */
export function formatHubDownloads(count) {
  const n = normalizeCount(count);
  if (n == null) return "";
  if (n < 1000) return String(n);
  const thousands = Math.round(n / 100) / 10;
  if (thousands < 1000) return `${thousands % 1 === 0 ? thousands : thousands.toFixed(1)}k`;
  const millions = Math.round(n / 1e5) / 10;
  if (millions < 1000) return `${millions % 1 === 0 ? millions : millions.toFixed(1)}M`;
  return `${Math.round(n / 1e9)}B`;
}

/** Full grouped count for tooltips: 0, 1,234, 1,234,567. */
export function formatHubDownloadsExact(count) {
  const n = normalizeCount(count);
  return n == null ? "" : n.toLocaleString("en-US");
}

function maxTypoDistance(length) {
  if (length <= 2) return 0;
  if (length <= 5) return 1;
  return 2;
}

// Optimal string alignment (restricted Damerau-Levenshtein): adjacent
// transpositions count as one edit, so "flwo" still reaches "flow" while
// "flwo" vs "flow" stays within the budget of short tokens.
function osaDistance(left, right) {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const matrix = Array.from({ length: rows }, () => new Uint16Array(cols));
  for (let i = 0; i < rows; i += 1) matrix[i][0] = i;
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      let best = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        best = Math.min(best, matrix[i - 2][j - 2] + 1);
      }
      matrix[i][j] = best;
    }
  }
  return matrix[rows - 1][cols - 1];
}

function isSubsequence(needle, haystack) {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j += 1) {
    if (haystack[j] === needle[i]) i += 1;
  }
  return i === needle.length;
}

function makeField(kind, value) {
  const text = normalizeHubSearchText(value);
  if (!text) return null;
  const words = text.split(" ");
  const compounds = [];
  for (let i = 0; i + 1 < words.length; i += 1) compounds.push(words[i] + words[i + 1]);
  return { kind, weight: FIELD_WEIGHTS[kind] ?? 1, text, words, compounds, wordSet: new Set(words), compoundSet: new Set(compounds) };
}

function entryFields(entry) {
  const fields = [];
  const add = (kind, value) => {
    const field = makeField(kind, value);
    if (field) fields.push(field);
  };
  add("name", entry.name);
  add("id", String(entry.id ?? "").replace(/[-_]+/g, " "));
  add("tags", Array.isArray(entry.tags) ? entry.tags.join(" ") : entry.tags);
  add("category", entry.category);
  add("description", entry.description);
  // The catalog index carries one `author` object while normalized/UI entries
  // use an `authors` array; accept either so author search works on both.
  const authors = Array.isArray(entry.authors) && entry.authors.length ? entry.authors : entry.author ? [entry.author] : [];
  add(
    "author",
    authors
      .map((author) => (typeof author === "string" ? author : [author?.name, author?.github].filter(Boolean).join(" ")))
      .filter(Boolean)
      .join(" "),
  );
  // Language codes are searchable by their human-readable label as well
  // ("english" for en, "中文"/"chinese" for zh), matching the language filter.
  const language = typeof entry.language === "string" ? entry.language.trim().toLowerCase() : "";
  add("language", language === "en" ? "en english" : language === "zh" ? "zh 中文 chinese" : entry.language);
  return fields;
}

// Quality (0 = no match) of one query token against one prepared field.
function tokenQuality(token, field) {
  if (field.wordSet.has(token) || field.compoundSet.has(token)) return EXACT_WORD_QUALITY;
  // One- and two-letter Latin tokens are too noisy as substrings; CJK tokens
  // carry meaning per glyph and are matched as substrings below.
  if (token.length <= 2 && /^[a-z0-9]+$/.test(token)) {
    return field.words.some((word) => word.startsWith(token)) ? PREFIX_QUALITY : 0;
  }
  if (field.words.some((word) => word.startsWith(token)) || field.compounds.some((word) => word.startsWith(token))) {
    return PREFIX_QUALITY;
  }
  if (field.text.includes(token)) return SUBSTRING_QUALITY;

  const maxDistance = maxTypoDistance(token.length);
  let best = 0;
  if (maxDistance > 0) {
    const words = field.words.concat(field.compounds);
    for (const word of words) {
      const candidates = new Set();
      if (Math.abs(word.length - token.length) <= maxDistance) candidates.add(word);
      // Compare against word stems so a typo in the stem still reaches
      // inflected forms such as "reserch" -> "researching".
      const low = Math.max(2, token.length - maxDistance);
      const high = Math.min(word.length, token.length + maxDistance);
      for (let len = low; len <= high; len += 1) {
        if (len === word.length) continue;
        candidates.add(word.slice(0, len));
      }
      for (const candidate of candidates) {
        const distance = osaDistance(token, candidate);
        if (distance > maxDistance) continue;
        let quality = distance === 1 ? TYPO_QUALITY_NEAR : TYPO_QUALITY_FAR;
        if (candidate.length < token.length) quality *= 0.9;
        if (quality > best) best = quality;
      }
    }
    // A misspelled word may also sit inside a longer compound word:
    // "flwo" reaches "flow" in "workflow". Only tried when no whole-word or
    // stem match was found, and only for tokens long enough to keep embedded
    // windows from producing noise (4+ characters).
    if (best === 0 && token.length >= 4) {
      // Short tokens allow only one edit even when their whole-word budget is
      // wider: two edits inside a 6-character window ("relese" vs "relate")
      // would make unrelated words match. Long tokens keep the full budget.
      const interiorMaxDistance = token.length >= 8 ? maxDistance : Math.min(maxDistance, 1);
      for (const word of words) {
        if (word.length <= token.length) continue;
        const low = Math.max(2, token.length - interiorMaxDistance);
        const high = Math.min(word.length, token.length + interiorMaxDistance);
        for (let len = low; len <= high; len += 1) {
          for (let start = 1; start + len <= word.length; start += 1) {
            const candidate = word.slice(start, start + len);
            const distance = osaDistance(token, candidate);
            if (distance > interiorMaxDistance) continue;
            let quality = (distance === 1 ? TYPO_QUALITY_NEAR : TYPO_QUALITY_FAR) * 0.9;
            if (candidate.length < token.length) quality *= 0.9;
            if (quality > best) best = quality;
          }
        }
      }
    }
  }
  if (best > 0) return best;

  // Abbreviation-style matching: every letter of a longer token appears in
  // order inside a catalog word ("rsrch" -> "research").
  if (token.length >= 4 && maxDistance > 0) {
    for (const word of field.words) {
      if (word.length > token.length && isSubsequence(token, word)) return SUBSEQUENCE_QUALITY;
    }
  }
  return 0;
}

function prepareEntry(entry) {
  const fields = entryFields(entry);
  const nameField = fields.find((field) => field.kind === "name") ?? null;
  return { entry, fields, nameField };
}

function scorePrepared(prepared, tokens, normalizedQuery) {
  let total = 0;
  for (const token of tokens) {
    let tokenBest = 0;
    for (const field of prepared.fields) {
      const quality = tokenQuality(token, field);
      if (quality <= 0) continue;
      const score = quality * field.weight;
      if (score > tokenBest) tokenBest = score;
    }
    if (tokenBest <= 0) return 0;
    total += tokenBest;
  }
  if (normalizedQuery) {
    if (prepared.nameField) {
      if (prepared.nameField.text === normalizedQuery) total += EXACT_NAME_BONUS;
      if (tokens.length > 1 && prepared.nameField.text.includes(normalizedQuery)) total += PHRASE_BONUS_NAME;
    }
    const tagText = prepared.fields.filter((field) => field.kind === "tags").map((field) => field.text).join(" ");
    if (tokens.length > 1 && tagText.includes(normalizedQuery)) total += PHRASE_BONUS_TAGS;
  }
  return total;
}

/**
 * Relevance score of one entry for a query (or pre-tokenized tokens).
 * Returns 0 when the entry does not match. All query tokens must match at
 * least one field; matching quality is weighted by field importance.
 */
export function hubSearchScore(entry, queryOrTokens) {
  if (!entry || typeof entry !== "object") return 0;
  const tokens = Array.isArray(queryOrTokens) ? queryOrTokens : tokenizeHubQuery(queryOrTokens);
  if (tokens.length === 0) return 0;
  const normalizedQuery = Array.isArray(queryOrTokens) ? tokens.join(" ") : normalizeHubSearchText(queryOrTokens);
  return scorePrepared(prepareEntry(entry), tokens, normalizedQuery);
}

function compareLatestDesc(left, right) {
  return entryLatestPublishedAt(right) - entryLatestPublishedAt(left);
}

function compareDownloadsDesc(left, right) {
  const a = entryDownloadCount(left);
  const b = entryDownloadCount(right);
  if (a === b) return 0;
  if (a == null) return 1; // unmeasured entries rank after measured ones
  if (b == null) return -1;
  return b - a;
}

function compareName(left, right) {
  const a = String(left?.name ?? left?.id ?? "");
  const b = String(right?.name ?? right?.id ?? "");
  const byName = a.localeCompare(b, "en", { sensitivity: "base" });
  if (byName !== 0) return byName;
  return String(left?.id ?? "").localeCompare(String(right?.id ?? ""));
}

function compareHot(left, right) {
  return compareDownloadsDesc(left, right) || compareLatestDesc(left, right) || compareName(left, right);
}

/**
 * Filter and sort catalog entries without mutating the input array.
 *
 * - `hot`: measured downloads descending (unmeasured last), then latest
 *   publish time descending, then name.
 * - `newest`: latest publish time descending, then name.
 * - `relevance`: fuzzy relevance score descending only while a query is
 *   present (an empty query falls back to `hot`), then downloads, recency,
 *   name.
 * - `name`: locale-aware name order.
 *
 * A non-empty query always filters: entries that do not match are removed.
 * Unknown sort values fall back to `hot`.
 */
export function rankHubWorkflows(entries, options = {}) {
  const list = Array.isArray(entries) ? entries.filter((entry) => entry && typeof entry === "object") : [];
  const query = typeof options.query === "string" ? options.query : "";
  const normalizedQuery = normalizeHubSearchText(query);
  const tokens = normalizedQuery ? tokenizeHubQuery(query) : [];
  const requested = HUB_SORT_OPTIONS.includes(options.sort) ? options.sort : "hot";
  const sort = requested === "relevance" && tokens.length === 0 ? "hot" : requested;

  const rows = [];
  for (const entry of list) {
    let score = 0;
    if (tokens.length > 0) {
      score = scorePrepared(prepareEntry(entry), tokens, normalizedQuery);
      if (score <= 0) continue;
    }
    rows.push({ entry, score });
  }

  rows.sort((left, right) => {
    if (sort === "relevance") {
      if (right.score !== left.score) return right.score - left.score;
      return compareHot(left.entry, right.entry);
    }
    if (sort === "newest") return compareLatestDesc(left.entry, right.entry) || compareName(left.entry, right.entry);
    if (sort === "name") return compareName(left.entry, right.entry);
    return compareHot(left.entry, right.entry);
  });
  return rows.map((row) => row.entry);
}

/** True when a query has at least one searchable token. */
export function hasHubQuery(query) {
  return tokenizeHubQuery(query).length > 0;
}

/**
 * Effective sort for a query/sort pair. Used by UIs that auto-select
 * relevance while typing: null means the caller should keep its own state.
 */
export function suggestedHubSort(query, sort, pinned = false) {
  if (pinned) return sort;
  if (hasHubQuery(query)) return sort === "hot" || sort === "relevance" ? "relevance" : sort;
  return sort === "relevance" ? "hot" : sort;
}
