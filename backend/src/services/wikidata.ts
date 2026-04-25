// Wikidata service - fetches structured facts (founding date, area, elevation, demonym, website) via entity lookup

const BASE = "https://www.wikidata.org/w/api.php";
const HEADERS = { "User-Agent": "GeoLearn/1.0 (honours-project)" };

export interface WikidataFacts {
  foundingDate: string | null;
  area: string | null;
  elevation: string | null;
  demonym: string | null;
  officialWebsite: string | null;
  wikidataId: string | null;
}

// The shape of a single property claim in the Wikidata API response.
// Only typed to the depth we actually need - the full structure is much larger.
interface WikidataClaim {
  mainsnak?: {
    datavalue?: {
      type: string;
      value:
        | string
        | { text?: string; language?: string }
        | { time?: string; precision?: number }
        | { amount?: string; unit?: string };
    };
  };
}

type WikidataClaims = Record<string, WikidataClaim[]>;

// Fetches structured facts for a place - returns null if not found or request fails
export async function fetchWikidataFacts(placeName: string): Promise<WikidataFacts | null> {
  try {
    const entityId = await searchEntityId(placeName);
    if (!entityId) return null;

    const claims = await fetchClaims(entityId);
    if (!claims) return null;

    // Extract each property we care about using the type-specific helpers
    const foundingYear = extractTimeClaim(claims, "P571");
    const areaRaw = extractQuantityClaim(claims, "P2046");
    const elevationRaw = extractQuantityClaim(claims, "P2044");
    const demonym = extractMonolingualText(claims, "P1549");
    const officialWebsite = extractStringClaim(claims, "P856");

    return {
      foundingDate: foundingYear ? `${foundingYear}` : null,
      area: areaRaw != null ? `${areaRaw.toLocaleString()} km²` : null,
      elevation: elevationRaw != null ? `${Math.round(elevationRaw)} m` : null,
      demonym,
      officialWebsite,
      wikidataId: entityId,
    };
  } catch (err) {
    console.error("[wikidata] Failed for:", placeName, err);
    return null;
  }
}

// Searches for entity ID matching the place name
async function searchEntityId(placeName: string): Promise<string | null> {
  const params = new URLSearchParams({
    action: "wbsearchentities",
    search: placeName,
    language: "en",
    format: "json",
    limit: "1",
    type: "item",
    origin: "*",
  });

  const res = await fetch(`${BASE}?${params}`, { headers: HEADERS });
  if (!res.ok) return null;

  const data = (await res.json()) as { search?: { id: string }[] };
  return data.search?.[0]?.id ?? null;
}

// Fetches the property claims we care about for an entity
async function fetchClaims(entityId: string): Promise<WikidataClaims | null> {
  const properties = ["P571", "P2046", "P2044", "P1549", "P856"].join("|");
  const params = new URLSearchParams({
    action: "wbgetentities",
    ids: entityId,
    props: "claims",
    format: "json",
    origin: "*",
  });

  const res = await fetch(`${BASE}?${params}`, { headers: HEADERS });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    entities?: Record<string, { claims?: WikidataClaims }>;
  };

  return data.entities?.[entityId]?.claims ?? null;
}

// Helper functions to extract different data types from nested Wikidata structures

// Extracts string or URL value
function extractStringClaim(claims: WikidataClaims, property: string): string | null {
  const claim = claims[property]?.[0];
  const dv = claim?.mainsnak?.datavalue;
  if (!dv || dv.type !== "string") return null;
  return typeof dv.value === "string" ? dv.value : null;
}

// Extracts monolingual text (tries English first, falls back to other languages)
function extractMonolingualText(claims: WikidataClaims, property: string): string | null {
  // Wikidata stores demonyms for multiple languages - try English first
  const propertyClaims = claims[property] ?? [];

  for (const claim of propertyClaims) {
    const dv = claim?.mainsnak?.datavalue;
    if (!dv || dv.type !== "monolingualtext") continue;
    const val = dv.value as { text?: string; language?: string };
    if (val.language === "en" && val.text) return val.text;
  }

  // Fall back to the first available language if English wasn't found
  const firstClaim = propertyClaims[0];
  const dv = firstClaim?.mainsnak?.datavalue;
  if (dv?.type === "monolingualtext") {
    const val = dv.value as { text?: string };
    return val.text ?? null;
  }

  return null;
}

// Extracts time value and returns just the year
function extractTimeClaim(claims: WikidataClaims, property: string): number | null {
  const claim = claims[property]?.[0];
  const dv = claim?.mainsnak?.datavalue;
  if (!dv || dv.type !== "time") return null;

  const val = dv.value as { time?: string };
  // Match the year - time strings look like "+0969-00-00T00:00:00Z"
  const match = val.time?.match(/[+-](\d{4})/);
  if (!match) return null;

  const year = parseInt(match[1]);
  return isNaN(year) ? null : year;
}

// Extracts numeric quantity value
function extractQuantityClaim(claims: WikidataClaims, property: string): number | null {
  const claim = claims[property]?.[0];
  const dv = claim?.mainsnak?.datavalue;
  if (!dv || dv.type !== "quantity") return null;

  const val = dv.value as { amount?: string };
  const amount = parseFloat(val.amount ?? "");
  return isNaN(amount) ? null : amount;
}
