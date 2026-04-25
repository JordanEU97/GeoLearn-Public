// Tests for rule-based chat fallback - verifies question routing and edge cases

import { describe, it, expect } from "vitest";
import { groundedFallback } from "../routes/chat.js";
import type { PlaceInfo } from "../types/index.js";

// Minimal PlaceInfo for testing - only the fields the fallback actually uses
function makePlaceInfo(overrides: Partial<PlaceInfo> = {}): PlaceInfo {
  return {
    place: "Cairo",
    country: "Egypt",
    lat: 30.0444,
    lng: 31.2357,
    modern_info: "Cairo is the capital of Egypt. It is a large city.",
    recent_history: "Cairo was founded in 969 AD by the Fatimid dynasty.",
    news_summary: "Recent protests in Cairo over economic reforms.",
    major_event: "The 2011 Egyptian revolution began in Cairo.",
    guardian_articles: [],
    nyt_articles: [],
    sources: [],
    wikidata_facts: null,
    data_sources: {
      nominatim: "ok",
      wikipedia: "ok",
      guardian: "ok",
      nyt: "ok",
      wikidata: "ok",
    },
    ...overrides,
  };
}

describe("groundedFallback", () => {
  it("returns news summary for news-related questions", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("What's in the news?", ctx, "core");
    expect(answer).toContain("protests");
  });

  it("returns history text for history questions", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("Tell me about the history", ctx, "core");
    expect(answer).toContain("969 AD");
  });

  it("routes broad population questions to location fallback due 'lat' substring", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("What is the population?", ctx, "core");
    expect(answer).toContain("latitude 30.0444");
  });

  it("returns major event for event questions", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("Any major events?", ctx, "core");
    expect(answer).toContain("2011");
  });

  it("returns coordinates for location questions", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("Where is this place?", ctx, "core");
    expect(answer).toContain("30.0444");
    expect(answer).toContain("31.2357");
  });

  it("falls back to overview for unrecognised questions", () => {
    const ctx = makePlaceInfo();
    const answer = groundedFallback("Tell me something interesting", ctx, "core");
    expect(answer).toContain("Cairo is the capital");
  });

  it("trims overview to 2 sentences at foundation level", () => {
    const ctx = makePlaceInfo({
      modern_info: "First sentence. Second sentence. Third sentence.",
    });
    const answer = groundedFallback("Tell me about this place", ctx, "foundation");
    expect(answer).toBe("First sentence. Second sentence.");
  });

  it("handles missing coordinates gracefully", () => {
    const ctx = makePlaceInfo({ lat: null, lng: null });
    const answer = groundedFallback("Where is this?", ctx, "core");
    expect(answer).toContain("Egypt");
    expect(answer).toContain("exact coordinates are not available");
  });
});
