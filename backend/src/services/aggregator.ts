// Core data pipeline - fetches all sources in parallel, merges into PlaceInfo.
// Two stages: (1) geocode + wiki + news, (2) wikidata (needs canonical name from stage 1)

import { geocodePlace } from "./nominatim.js";
import { fetchWikiInfo } from "./wikipedia.js";
import { fetchGuardianNews } from "./guardian.js";
import { fetchNYTNews } from "./nyt.js";
import { fetchWikidataFacts } from "./wikidata.js";
import type { DataSourceStatus, PlaceInfo, ReadingLevel, Source } from "../types/index.js";

// In-memory LRU cache - avoids re-fetching within the TTL window
const CACHE_TTL_MS = parseInt(process.env.CACHE_TTL ?? "3600") * 1000;
const MAX_CACHE_SIZE = 100;

interface CacheEntry {
  data: PlaceInfo;
  expiry: number;
}

const cache = new Map<string, CacheEntry>();

/** Build a cache key from place + level so different reading levels get separate entries */
function cacheKey(place: string, level: ReadingLevel): string {
  return `${place.toLowerCase()}::${level}`;
}

/** Looks up cached place data - used by chat route for server-side context */
export function getCachedPlaceInfo(place: string, level: ReadingLevel): PlaceInfo | null {
  return getCache(cacheKey(place, level));
}

/** Returns cached data if it exists and hasn't expired, otherwise null */
function getCache(key: string): PlaceInfo | null {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

/** Stores data in the cache, evicting the oldest entry if we're at capacity */
function setCache(key: string, data: PlaceInfo): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    // Map.keys() iterates in insertion order, so the first key is the oldest
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { data, expiry: Date.now() + CACHE_TTL_MS });
}

// Strip leftover HTML from Wikipedia text (the REST API sometimes includes markup)
function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

// Fetches from all sources and merges into one PlaceInfo object
export async function aggregatePlaceInfo(
  placeName: string,
  level: ReadingLevel = "core",
  providedLat?: number,
  providedLng?: number
): Promise<PlaceInfo> {
  // Check cache first to avoid redundant API calls
  const key = cacheKey(placeName, level);
  const cached = getCache(key);
  if (cached) return cached;

  // Track which data sources succeeded or failed so the frontend can show indicators
  const sourceStatus: DataSourceStatus = {
    nominatim: "ok",
    wikipedia: "ok",
    guardian: "ok",
    nyt: "ok",
    wikidata: "skipped",
  };

  // Stage 1: these only need the place name, so run them all at once.
  // Using allSettled so one failure doesn't kill the rest of the pipeline.
  const [geoResult, wikiResult, guardianResult, nytResult] = await Promise.allSettled([
    geocodePlace(placeName),
    fetchWikiInfo(placeName),
    fetchGuardianNews(placeName),
    fetchNYTNews(placeName),
  ]);

  // Unpack results, using sensible defaults when a source fails
  const geo = geoResult.status === "fulfilled"
    ? geoResult.value
    : { name: placeName, country: "", lat: null, lng: null, type: "unknown" as const, raw: "" };
  if (geoResult.status === "rejected") sourceStatus.nominatim = "failed";

  const wiki = wikiResult.status === "fulfilled"
    ? wikiResult.value
    : { summary: "", historySummary: "", majorEvent: null, url: "" };
  if (wikiResult.status === "rejected") sourceStatus.wikipedia = "failed";

  const guardian = guardianResult.status === "fulfilled"
    ? guardianResult.value
    : { articles: [], recentSummary: "" };
  if (guardianResult.status === "rejected") sourceStatus.guardian = "failed";

  const nyt = nytResult.status === "fulfilled"
    ? nytResult.value
    : { articles: [], recentSummary: "" };
  if (nytResult.status === "rejected") sourceStatus.nyt = "failed";

  // Use geocoded coordinates if available, fall back to whatever the frontend sent
  const lat = geo.lat ?? providedLat ?? null;
  const lng = geo.lng ?? providedLng ?? null;
  const country = geo.country || "";

  // Stage 2: Wikidata needs a canonical place name from stage 1.
  const canonicalName = geo.name || placeName;
  const [wikidataResult] = await Promise.allSettled([
    fetchWikidataFacts(canonicalName),
  ]);

  const wikidataFacts = wikidataResult.status === "fulfilled" ? wikidataResult.value : null;

  sourceStatus.wikidata = wikidataResult.status === "fulfilled" && wikidataFacts ? "ok" : "failed";

  // Trim Wikipedia text based on the reading level setting.
  // Strip HTML first as a safety net - the REST API occasionally includes markup.
  const { modernInfo, historyText } = adaptToLevel(
    stripHtml(wiki.summary),
    stripHtml(wiki.historySummary),
    level
  );

  // Merge news from both sources into a single summary paragraph
  const newsSummary = buildNewsSummary(
    guardian.recentSummary,
    nyt.recentSummary,
    level
  );

  // Map NYT articles into the shared NewsArticle format so types are consistent.
  // NYT uses "abstract" where Guardian uses "snippet", so we normalise here.
  const mappedNytArticles = nyt.articles.map((a) => ({
    title: a.title,
    url: a.url,
    date: a.date,
    snippet: a.abstract,
    section: a.section,
  }));

  // Pick the best major event - prefer news articles since they're more current.
  // stripHtml applied here as Guardian snippets may contain markup.
  const majorEvent =
    (guardian.articles[0]?.snippet ? stripHtml(guardian.articles[0].snippet) : null) ||
    (mappedNytArticles[0]?.snippet ? stripHtml(mappedNytArticles[0].snippet) : null) ||
    (wiki.majorEvent ? stripHtml(wiki.majorEvent) : null) ||
    null;

  // Collect all the source URLs so the frontend can link to them
  const sources: Source[] = [];
  if (wiki.url) {
    sources.push({ title: "Wikipedia", url: wiki.url, type: "wikipedia" });
  }
  guardian.articles.slice(0, 2).forEach((a) =>
    sources.push({ title: `Guardian: ${a.title}`, url: a.url, type: "other" })
  );
  nyt.articles.slice(0, 2).forEach((a) =>
    sources.push({ title: `NYT: ${a.title}`, url: a.url, type: "other" })
  );
  if (wikidataFacts?.wikidataId) {
    sources.push({
      title: `Wikidata - ${canonicalName}`,
      url: `https://www.wikidata.org/wiki/${wikidataFacts.wikidataId}`,
      type: "other",
    });
  }

  const result: PlaceInfo = {
    place: geo.name || placeName,
    country,
    lat,
    lng,
    modern_info: modernInfo,
    recent_history: historyText,
    news_summary: newsSummary,
    major_event: majorEvent,
    guardian_articles: guardian.articles,
    nyt_articles: mappedNytArticles,
    sources,
    wikidata_facts: wikidataFacts,
    data_sources: sourceStatus,
  };

  setCache(key, result);
  return result;
}

// Trims Wikipedia text based on reading level (foundation=2, core=4, advanced=all)
export function adaptToLevel(
  overview: string,
  history: string,
  level: ReadingLevel
): { modernInfo: string; historyText: string } {
  if (level === "foundation") {
    return {
      modernInfo: firstSentences(overview, 2),
      historyText: firstSentences(history, 2),
    };
  }
  if (level === "advanced") {
    return { modernInfo: overview, historyText: history };
  }
  // Core level - middle ground
  return {
    modernInfo: firstSentences(overview, 4),
    historyText: firstSentences(history, 4),
  };
}

// Split into sentences and return first n. Can misfire on abbreviations
// like "Dr." or "U.S." but works fine for typical Wikipedia text
export function firstSentences(text: string, n: number): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.slice(0, n).join(" ").trim();
}

// Merge Guardian + NYT summaries and trim to reading level
export function buildNewsSummary(
  guardianText: string,
  nytText: string,
  level: ReadingLevel
): string {
  const merged = `${guardianText} ${nytText}`.trim();
  return firstSentences(merged, level === "foundation" ? 2 : level === "advanced" ? 6 : 4);
}
