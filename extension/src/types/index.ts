// Shared types for the extension (backend has its own copy in backend/src/types/)

/** Result from Nominatim geocoding */
export interface NormalizedLocation {
  name: string;
  country: string;
  lat: number | null;
  lng: number | null;
  type: "city" | "country" | "region" | "landmark" | "unknown";
  raw: string;
}

/** The main data object we get back from the backend /api/places endpoint */
export interface PlaceInfo {
  place: string;
  country: string;
  lat: number | null;
  lng: number | null;
  modern_info: string;
  recent_history: string;
  news_summary: string;
  major_event: string | null;
  guardian_articles: NewsArticle[];
  nyt_articles: NewsArticle[];
  sources: Source[];
  wikidata_facts: WikidataFacts | null;
  data_sources: DataSourceStatus;
}

/** A single news article (Guardian or NYT) */
export interface NewsArticle {
  title: string;
  url: string;
  date: string;
  snippet: string;
  section: string;
}

/** Structured facts from Wikidata (founding date, area, elevation, etc.) */
export interface WikidataFacts {
  foundingDate: string | null;
  area: string | null;
  elevation: string | null;
  demonym: string | null;
  officialWebsite: string | null;
  wikidataId: string | null;
}

/** Tracks which data sources succeeded, failed, or were skipped */
export interface DataSourceStatus {
  nominatim: "ok" | "failed";
  wikipedia: "ok" | "failed";
  guardian: "ok" | "failed";
  nyt: "ok" | "failed";
  wikidata: "ok" | "failed" | "skipped";
}

/** A source link for the info panel */
export interface Source {
  title: string;
  url: string;
  type: "wikipedia" | "other";
}

/** A single chat message in the conversation */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

/**
 * Messages sent between the content script, background worker, and sidebar.
 * Chrome extensions use message passing instead of direct function calls
 * because each part runs in a different context (page vs service worker vs panel).
 */
export interface ExtensionMessage {
  type:
    | "LOCATION_DETECTED"
    | "GET_PLACE_INFO"
    | "PLACE_INFO_RESULT"
    | "ERROR"
    | "OPEN_SIDEBAR";
  payload?: unknown;
}

/** Payload attached to LOCATION_DETECTED messages from the content script */
export interface LocationDetectedPayload {
  placeName: string;
  lat?: number;
  lng?: number;
}

/** Controls text complexity in the info panel and AI responses */
export type ReadingLevel = "foundation" | "core" | "advanced";
