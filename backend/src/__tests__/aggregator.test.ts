// Tests for aggregator helper functions - adaptToLevel, firstSentences, buildNewsSummary

import { describe, it, expect } from "vitest";
import { adaptToLevel, firstSentences, buildNewsSummary } from "../services/aggregator.js";

describe("firstSentences", () => {
  it("returns the first n sentences from a block of text", () => {
    const text = "First sentence. Second sentence. Third sentence. Fourth sentence.";
    expect(firstSentences(text, 2)).toBe("First sentence. Second sentence.");
  });

  it("returns all sentences if n is larger than the total count", () => {
    const text = "Only one sentence.";
    expect(firstSentences(text, 5)).toBe("Only one sentence.");
  });

  it("handles empty strings without crashing", () => {
    expect(firstSentences("", 3)).toBe("");
  });

  it("handles text with exclamation marks and question marks", () => {
    const text = "What happened? It was huge! Then it ended.";
    expect(firstSentences(text, 2)).toBe("What happened? It was huge!");
  });
});

describe("adaptToLevel", () => {
  const overview = "Sentence one. Sentence two. Sentence three. Sentence four. Sentence five.";
  const history = "History one. History two. History three. History four. History five.";

  it("returns 2 sentences for foundation level", () => {
    const result = adaptToLevel(overview, history, "foundation");
    expect(result.modernInfo).toBe("Sentence one. Sentence two.");
    expect(result.historyText).toBe("History one. History two.");
  });

  it("returns 4 sentences for core level", () => {
    const result = adaptToLevel(overview, history, "core");
    expect(result.modernInfo).toBe("Sentence one. Sentence two. Sentence three. Sentence four.");
  });

  it("returns the full text for advanced level", () => {
    const result = adaptToLevel(overview, history, "advanced");
    expect(result.modernInfo).toBe(overview);
    expect(result.historyText).toBe(history);
  });
});

describe("buildNewsSummary", () => {
  it("combines Guardian and NYT text", () => {
    const result = buildNewsSummary("Guardian news here.", "NYT news here.", "advanced");
    expect(result).toBe("Guardian news here. NYT news here.");
  });

  it("trims to 2 sentences for foundation level", () => {
    const guardian = "First guardian. Second guardian.";
    const nyt = "First nyt. Second nyt.";
    const result = buildNewsSummary(guardian, nyt, "foundation");
    expect(result).toBe("First guardian. Second guardian.");
  });

  it("returns empty string when both sources are empty", () => {
    expect(buildNewsSummary("", "", "core")).toBe("");
  });

  it("handles one empty source gracefully", () => {
    const result = buildNewsSummary("Some news.", "", "advanced");
    expect(result).toBe("Some news.");
  });
});
