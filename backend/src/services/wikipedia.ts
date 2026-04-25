// Wikipedia service - fetches summary text, history snippets, and major events via REST and MediaWiki APIs

const SUMMARY_API = "https://en.wikipedia.org/api/rest_v1/page/summary";
const MEDIAWIKI_API = "https://en.wikipedia.org/w/api.php";

interface WikiSummary {
  title: string;
  extract: string;
  content_urls?: { desktop?: { page?: string } };
}

export interface WikiResult {
  title: string;
  summary: string;
  url: string;
  historySummary: string;
  majorEvent: string | null;
}

// Main entry - tries direct lookup, then falls back to search if needed
export async function fetchWikiInfo(placeName: string): Promise<WikiResult> {
  // Try direct lookup (works when place name matches a Wikipedia article title)
  const direct = await fetchSummary(placeName);
  if (direct) {
    const history = await fetchHistorySnippet(placeName);
    return {
      title: direct.title,
      summary: direct.extract,
      url: direct.content_urls?.desktop?.page
        ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(placeName)}`,
      historySummary: history.summary,
      majorEvent: history.event,
    };
  }

  // Fallback: use the search API to find the closest matching article
  const searched = await searchWiki(placeName);
  if (searched) {
    const history = await fetchHistorySnippet(searched.title);
    return {
      title: searched.title,
      summary: searched.extract,
      url: searched.content_urls?.desktop?.page ?? "",
      historySummary: history.summary,
      majorEvent: history.event,
    };
  }

  // Nothing found at all
  return {
    title: placeName,
    summary: "No Wikipedia article found for this location.",
    url: "",
    historySummary: "",
    majorEvent: null,
  };
}

// Fetches summary from REST API for a specific article
async function fetchSummary(title: string): Promise<WikiSummary | null> {
  try {
    const url = `${SUMMARY_API}/${encodeURIComponent(title)}`;
    const res = await fetch(url, { headers: { "User-Agent": "GeoLearn/1.0" } });
    if (!res.ok) return null;
    return (await res.json()) as WikiSummary;
  } catch {
    return null;
  }
}

// Uses MediaWiki search API to find the closest matching article
async function searchWiki(query: string): Promise<WikiSummary | null> {
  try {
    const params = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: query,
      format: "json",
      srlimit: "1",
      origin: "*",
    });
    const res = await fetch(`${MEDIAWIKI_API}?${params}`);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      query?: { search?: { title: string }[] };
    };
    const hit = data?.query?.search?.[0];
    if (!hit) return null;

    // Got a search hit - now fetch its actual summary
    return fetchSummary(hit.title);
  } catch {
    return null;
  }
}

// Fetches full extract and uses keyword matching to find history and major event sentences
async function fetchHistorySnippet(title: string): Promise<{ summary: string; event: string | null }> {
  try {
    const params = new URLSearchParams({
      action: "query",
      prop: "extracts",
      exintro: "false",
      explaintext: "true",
      exsectionformat: "plain",
      titles: title,
      format: "json",
      origin: "*",
      exsentences: "8",
    });
    const res = await fetch(`${MEDIAWIKI_API}?${params}`);
    if (!res.ok) return { summary: "", event: null };

    const data = (await res.json()) as {
      query?: { pages?: Record<string, { extract?: string }> };
    };
    const pages = data?.query?.pages ?? {};
    const page = Object.values(pages)[0];
    const text = page?.extract ?? "";

    // Split the extract into individual sentences
    // Note: this regex can struggle with abbreviations like "Dr." or "U.S." -
    // it's a known limitation but handles most cases fine
    const sentences = text.split(/(?<=[.!?])\s+/);

    // Filter for sentences containing history-related keywords
    const historySentences = sentences.filter((s) =>
      /histor|founded|establish|centur|ancient|war|empire|kingdom|dynasty|ruled|colonial|independence|emerged|originated/i.test(s)
    );

    // Filter for sentences about major events or crises
    const eventSentences = sentences.filter((s) =>
      /earthquake|flood|disaster|revolution|crisis|attack|pandemic|conflict|uprising|siege|famine/i.test(s)
    );

    return {
      summary: historySentences.slice(0, 4).join(" "),
      event: eventSentences[0] ?? null,
    };
  } catch {
    return { summary: "", event: null };
  }
}
