// Guardian API - fetches recent news articles for a place

const BASE = "https://content.guardianapis.com/search";

export interface GuardianArticle {
  title: string;
  url: string;
  date: string;
  section: string;
  snippet: string;
}

export interface GuardianResult {
  articles: GuardianArticle[];
  recentSummary: string;
}

// Typed subset of the Guardian API response
interface GuardianResponse {
  response?: {
    results?: {
      webTitle: string;
      webUrl: string;
      webPublicationDate: string;
      sectionName: string;
      fields?: { trailText?: string };
    }[];
  };
}

// Strip HTML tags from text (Guardian's trailText is HTML-formatted)
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}

// Search Guardian for articles about a place - gracefully skips if no API key
export async function fetchGuardianNews(placeName: string): Promise<GuardianResult> {
  const apiKey = process.env.GUARDIAN_API_KEY;
  if (!apiKey) {
    console.warn("[guardian] No API key set - skipping");
    return { articles: [], recentSummary: "" };
  }

  try {
    const params = new URLSearchParams({
      q: placeName,
      "show-fields": "trailText",
      "order-by": "relevance",
      "page-size": "5",
      "api-key": apiKey,
    });

    const res = await fetch(`${BASE}?${params}`, {
      headers: { "User-Agent": "GeoLearn/1.0" },
    });

    if (!res.ok) {
      console.warn("[guardian] HTTP error:", res.status);
      return { articles: [], recentSummary: "" };
    }

    const data = (await res.json()) as GuardianResponse;
    const results = data?.response?.results ?? [];

    const articles: GuardianArticle[] = results.map((r) => ({
      title: r.webTitle,
      url: r.webUrl,
      date: r.webPublicationDate?.split("T")[0] ?? "",
      section: r.sectionName,
      snippet: stripHtml(r.fields?.trailText ?? ""),
    }));

    // Combine the first few snippets into a readable summary
    const recentSummary = articles
      .filter((a) => a.snippet)
      .slice(0, 3)
      .map((a) => a.snippet)
      .join(" ");

    return { articles, recentSummary };
  } catch (err) {
    console.error("[guardian] Request failed:", err);
    return { articles: [], recentSummary: "" };
  }
}
