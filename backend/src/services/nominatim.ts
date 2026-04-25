// Nominatim geocoding - converts place names to coordinates and location types

import type { NormalizedLocation } from "../types/index.js";

const BASE = "https://nominatim.openstreetmap.org/search";

// Nominatim requires a descriptive User-Agent (their usage policy)
const HEADERS = {
  "User-Agent": "GeoLearn/1.0 (honours-project; contact@example.com)",
  "Accept-Language": "en",
};

// Matches the shape of Nominatim's JSON response
interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    country?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
  };
  type?: string;
  class?: string;
  importance?: number;
}

// Geocode a place name to structured location data - falls back gracefully if it fails
export async function geocodePlace(placeName: string): Promise<NormalizedLocation> {
  const url = `${BASE}?q=${encodeURIComponent(placeName)}&format=json&addressdetails=1&limit=1`;

  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`Nominatim returned HTTP ${res.status}`);

    const results: NominatimResult[] = await res.json() as NominatimResult[];
    if (!results.length) {
      return fallback(placeName);
    }

    const r = results[0];
    const addr = r.address ?? {};

    // Pick the most specific name available from the address breakdown
    const localName = addr.city ?? addr.town ?? addr.village ?? addr.state ?? placeName;

    return {
      name: localName,
      country: addr.country ?? "",
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      type: inferType(r),
      raw: placeName,
    };
  } catch (err) {
    console.error("[nominatim] Geocoding failed for:", placeName, err);
    return fallback(placeName);
  }
}

// Guess if it's a city, country, region, or landmark based on Nominatim's type field
function inferType(r: NominatimResult): NormalizedLocation["type"] {
  const cls = r.class ?? "";
  const type = r.type ?? "";

  if (cls === "boundary" || type === "administrative") return "region";
  if (cls === "place") {
    if (type === "city" || type === "town" || type === "village") return "city";
    if (type === "country") return "country";
  }
  if (cls === "tourism" || cls === "historic") return "landmark";
  return "unknown";
}

// Returns a safe default when geocoding fails entirely
function fallback(name: string): NormalizedLocation {
  return { name, country: "", lat: null, lng: null, type: "unknown", raw: name };
}
