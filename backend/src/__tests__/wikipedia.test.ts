// Tests for Wikipedia keyword extraction - history and event pattern matching

import { describe, it, expect } from "vitest";

// These are the same regex patterns used in wikipedia.ts fetchHistorySnippet.
// Duplicated here for testing since the function itself is private and async.
const HISTORY_REGEX =
  /histor|founded|establish|centur|ancient|war|empire|kingdom|dynasty|ruled|colonial|independence|emerged|originated/i;

const EVENT_REGEX =
  /earthquake|flood|disaster|revolution|crisis|attack|pandemic|conflict|uprising|siege|famine/i;

// Helper that mimics the sentence-splitting logic from wikipedia.ts
function extractSentences(text: string, regex: RegExp): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.filter((s) => regex.test(s));
}

describe("history keyword matching", () => {
  it("catches sentences about founding", () => {
    const text = "Cairo was founded in 969 AD. The city is very large.";
    const matches = extractSentences(text, HISTORY_REGEX);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toContain("founded");
  });

  it("catches sentences about empires and dynasties", () => {
    const text = "The Ottoman Empire ruled the region for centuries. Today it is a republic.";
    const matches = extractSentences(text, HISTORY_REGEX);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toContain("Empire");
  });

  it("catches colonial and independence references", () => {
    const text = "The country gained independence in 1960. It now has a modern economy. The colonial period lasted 80 years.";
    const matches = extractSentences(text, HISTORY_REGEX);
    expect(matches).toHaveLength(2);
  });

  it("does not match unrelated sentences", () => {
    const text = "The weather is nice. The food is excellent. Many tourists visit.";
    const matches = extractSentences(text, HISTORY_REGEX);
    expect(matches).toHaveLength(0);
  });
});

describe("event keyword matching", () => {
  it("catches earthquake references", () => {
    const text = "A major earthquake struck in 2010. Many buildings collapsed.";
    const matches = extractSentences(text, EVENT_REGEX);
    expect(matches).toHaveLength(1);
  });

  it("catches revolution and crisis references", () => {
    const text = "The revolution began in February. An economic crisis followed. Life returned to normal.";
    const matches = extractSentences(text, EVENT_REGEX);
    expect(matches).toHaveLength(2);
  });

  it("catches famine and siege references", () => {
    const text = "A great famine devastated the region. The siege lasted three years.";
    const matches = extractSentences(text, EVENT_REGEX);
    expect(matches).toHaveLength(2);
  });

  it("does not match peaceful sentences", () => {
    const text = "The city is known for its art. Tourism drives the economy.";
    const matches = extractSentences(text, EVENT_REGEX);
    expect(matches).toHaveLength(0);
  });
});

describe("sentence splitting edge cases", () => {
  it("handles text with no sentence-ending punctuation", () => {
    const text = "Just one long phrase without a period";
    const sentences = text.split(/(?<=[.!?])\s+/);
    // Should return the whole thing as one "sentence"
    expect(sentences).toHaveLength(1);
  });

  it("handles abbreviations imperfectly (known limitation)", () => {
    // This test documents the known abbreviation issue mentioned in the code
    const text = "Dr. Smith founded the university. It grew quickly.";
    const sentences = text.split(/(?<=[.!?])\s+/);
    // The regex splits on "Dr." which is wrong, but this is a known limitation
    // we accept for the scope of this project
    expect(sentences.length).toBeGreaterThanOrEqual(2);
  });
});
