// Shared types for backend and extension (extension has its own copy for Chrome messaging)

// Nominatim geocoding result - location and place type
export interface NormalizedLocation {
  name: string;
  country: string;
  lat: number | null;
  lng: number | null;
  type: "city" | "country" | "region" | "landmark" | "unknown";
  raw: string;
}

// Main response from /api/places - has everything needed for the info panel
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

// News article from Guardian or NYT
export interface NewsArticle {
  title: string;
  url: string;
  date: string;
  snippet: string;
  section: string;
}

// Wikidata facts - founding date, area, elevation, etc.
export interface WikidataFacts {
  foundingDate: string | null;
  area: string | null;
  elevation: string | null;
  demonym: string | null;
  officialWebsite: string | null;
  wikidataId: string | null;
}

// Status of each data source in the pipeline
export interface DataSourceStatus {
  nominatim: "ok" | "failed";
  wikipedia: "ok" | "failed";
  guardian: "ok" | "failed";
  nyt: "ok" | "failed";
  wikidata: "ok" | "failed" | "skipped";
}

// Source link shown in the info panel
export interface Source {
  title: string;
  url: string;
  type: "wikipedia" | "other";
}

// Chat message
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

// Reading level for text complexity
export type ReadingLevel = "foundation" | "core" | "advanced";
