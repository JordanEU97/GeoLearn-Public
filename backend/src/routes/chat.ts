// POST /api/chat - either calls OpenAI or uses keyword fallback
// depending on whether an API key is set

import { Router, Request, Response } from "express";
import type { ChatMessage, PlaceInfo, ReadingLevel } from "../types/index.js";
import { aggregatePlaceInfo, getCachedPlaceInfo } from "../services/aggregator.js";

export const chatRouter = Router();

/** Shape of the JSON body we expect from the frontend */
interface ChatBody {
  place: string;
  messages: ChatMessage[];
  level: ReadingLevel;
}

chatRouter.post("/", async (req: Request, res: Response) => {
  const { place, messages, level } = req.body as ChatBody;

  // Quick validation - need a place name and at least one message
  if (!place || !messages?.length) {
    res.status(400).json({ error: "Missing place or messages" });
    return;
  }

  // Find the most recent thing the user actually said
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUserMessage) {
    res.status(400).json({ error: "No user message found" });
    return;
  }

  try {
    // Always use server-side context from cache/re-fetch, never trust client data
    const safeLevel = (["foundation", "core", "advanced"].includes(level) ? level : "core") as ReadingLevel;
    let context = getCachedPlaceInfo(place, safeLevel);
    if (!context) {
      context = await aggregatePlaceInfo(place, safeLevel);
    }

    const apiKey = process.env.OPENAI_API_KEY;

    if (apiKey) {
      // Use OpenAI when key is available - this gives much better answers
      const answer = await callOpenAI(apiKey, place, context, messages, safeLevel);
      res.json({ answer });
    } else {
      // No API key - use keyword matching to give a basic response
      const answer = groundedFallback(lastUserMessage.content, context, safeLevel);
      res.json({ answer });
    }
  } catch (err) {
    console.error("[/api/chat] error:", err);
    res.status(500).json({ error: "Chat failed" });
  }
});

// Keyword fallback when no API key - matches common question types
// against the data we already have
export function groundedFallback(question: string, ctx: PlaceInfo, level: ReadingLevel): string {
  const q = question.toLowerCase();

  // News-related questions - check Guardian and NYT data
  if (/news|recent|current|today|latest|guardian|nyt|times/i.test(q)) {
    if (ctx.news_summary) return ctx.news_summary;
    const articles = [...(ctx.guardian_articles ?? []), ...(ctx.nyt_articles ?? [])];
    if (articles.length) {
      return articles
        .slice(0, 2)
        .map((a) => `${a.title} (${a.date}): ${a.snippet || a.section}`)
        .join("\n\n");
    }
    return `No recent news articles were found for ${ctx.place}.`;
  }

  // History questions - use Wikipedia history extract
  if (/histor|ancient|past|founded|centur/i.test(q)) {
    return ctx.recent_history || `I don't have detailed historical information about ${ctx.place} right now.`;
  }

  // Major event questions
  if (/event|disaster|war|revolution|crisis/i.test(q)) {
    return ctx.major_event ?? `No notable major events were found for ${ctx.place}.`;
  }

  // Location/coordinates questions
  if (/locat|where|coord|lat|lng|map/i.test(q)) {
    if (ctx.lat != null && ctx.lng != null) {
      return `${ctx.place} is located at latitude ${ctx.lat.toFixed(4)}, longitude ${ctx.lng.toFixed(4)}, in ${ctx.country || "an unknown country"}.`;
    }
    return `${ctx.place} is in ${ctx.country || "an unknown country"}, but exact coordinates are not available.`;
  }

  // Default - just show the overview, trimmed for foundation level
  const levelText =
    level === "foundation"
      ? ctx.modern_info.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")
      : ctx.modern_info;

  return levelText || `I have limited information about ${ctx.place} right now.`;
}

// Sends conversation + fetched context to gpt-4o-mini so responses
// stay grounded in real data instead of hallucinating
async function callOpenAI(
  apiKey: string,
  place: string,
  context: PlaceInfo,
  messages: ChatMessage[],
  level: ReadingLevel
): Promise<string> {
  // Adjust tone and complexity based on the reading level selector
  const levelInstructions: Record<ReadingLevel, string> = {
    foundation: "Use simple, clear language. Keep sentences short and avoid technical jargon.",
    core: "Use clear, accessible language suitable for a general adult audience.",
    advanced: "Use detailed, academic language. Include relevant data, nuance, and technical terminology where appropriate.",
  };

  // Build context strings from each data source so the AI can reference them
  const guardianCtx = context.guardian_articles?.length
    ? context.guardian_articles
        .slice(0, 3)
        .map((a) => `- [${a.date}] ${a.title}: ${a.snippet}`)
        .join("\n")
    : "No Guardian articles available.";

  const nytCtx = context.nyt_articles?.length
    ? context.nyt_articles
        .slice(0, 3)
        .map((a) => `- [${a.date}] ${a.title}: ${a.snippet}`)
        .join("\n")
    : "No NYT articles available.";

  const sourceList = context.sources.map((s) => `${s.title}: ${s.url}`).join("\n");

  // System prompt: prefer the fetched context, but allow general reasoning
  // so the AI can answer inferential questions (e.g. "who borders this country?")
  // rather than refusing whenever the exact fact isn't in the text.
  const systemPrompt = `You are GeoLearn, an educational geography assistant.
Your primary source of information is the context provided below for ${place}.
Prefer to answer from that context and cite it when you do (e.g. "According to Wikipedia..." or "The Guardian reports...").
For questions that require reasoning or general geographic knowledge not covered by the context, you may draw on your own knowledge - but make clear when you are doing so (e.g. "Based on general geography...").
Do not invent specific statistics or claim they come from the provided sources when they do not.
${levelInstructions[level]}

--- CONTEXT FOR: ${place} (${context.country}) ---
Coordinates: ${context.lat ?? "unknown"}, ${context.lng ?? "unknown"}

WIKIPEDIA OVERVIEW:
${context.modern_info || "Not available."}

HISTORICAL CONTEXT (Wikipedia):
${context.recent_history || "Not available."}

RECENT NEWS SUMMARY (Guardian + NYT):
${context.news_summary || "Not available."}

MAJOR EVENT:
${context.major_event || "None identified."}

THE GUARDIAN - RECENT ARTICLES:
${guardianCtx}

NEW YORK TIMES - RECENT ARTICLES:
${nytCtx}

SOURCES (cite these when relevant):
${sourceList}`;

  // Build the request body for the OpenAI Responses API
  const body = {
    model: "gpt-4o-mini",
    input: [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
  };

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI error ${res.status}: ${err}`);
  }

  // The Responses API nests the text inside output[0].content[0].text
  const data = (await res.json()) as {
    output?: { content?: { text?: string }[] }[];
  };

  return (
    data?.output?.[0]?.content?.[0]?.text ??
    "I could not generate a response. Please try again."
  );
}
