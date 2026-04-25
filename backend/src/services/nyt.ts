// NYT Article Search API fetches relevant news articles

const BASE = "https://api.nytimes.com/svc/search/v2/articlesearch.json";

export interface NYTArticle {
  title: string;
  url: string;
  date: string;
  abstract: string;
  section: string;
}

export interface NYTResult {
  articles: NYTArticle[];
  recentSummary: string;
}

// Typed subset of the NYT Article Search response
interface NYTResponse {
  response?: {
    docs?: {
      headline?: { main?: string };
      web_url?: string;
      pub_date?: string;
      abstract?: string;
      section_name?: string;
    }[];
  };
}

// Search NYT archive for articles about a place skips if no API key
export async function fetchNYTNews(placeName: string): Promise<NYTResult> {
  const apiKey = process.env.NYT_API_KEY;
  if (!apiKey) {
    console.warn("[nyt] No API key set - skipping");
    return { articles: [], recentSummary: "" };
  }

  try {
    const params = new URLSearchParams({
      q: placeName,
      sort: "relevance",
      "api-key": apiKey,
    });

    const res = await fetch(`${BASE}?${params}`, {
      headers: { "User-Agent": "GeoLearn/1.0" },
    });

    if (!res.ok) {
      console.warn("[nyt] HTTP error:", res.status);
      return { articles: [], recentSummary: "" };
    }

    const data = (await res.json()) as NYTResponse;
    const docs = data?.response?.docs ?? [];

    // Take up to 5 articles
    const articles: NYTArticle[] = docs.slice(0, 5).map((d) => ({
      title: d.headline?.main ?? "",
      url: d.web_url ?? "",
      date: d.pub_date?.split("T")[0] ?? "",
      abstract: d.abstract ?? "",
      section: d.section_name ?? "",
    }));

    // Combine abstracts into a readable summary
    const recentSummary = articles
      .filter((a) => a.abstract)
      .slice(0, 3)
      .map((a) => a.abstract)
      .join(" ");

    return { articles, recentSummary };
  } catch (err) {
    console.error("[nyt] Request failed:", err);
    return { articles: [], recentSummary: "" };
  }
}
