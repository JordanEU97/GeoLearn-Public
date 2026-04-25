// GET /api/places - fetches aggregated location data from all sources
// e.g. /api/places?place=Cairo&level=advanced&lat=30.04&lng=31.23

import { Router, Request, Response } from "express";
import { aggregatePlaceInfo } from "../services/aggregator.js";
import type { ReadingLevel } from "../types/index.js";

export const placesRouter = Router();

const VALID_LEVELS = new Set<ReadingLevel>(["foundation", "core", "advanced"]);

placesRouter.get("/", async (req: Request, res: Response) => {
  const place = (req.query.place as string | undefined)?.trim();
  if (!place) {
    res.status(400).json({ error: "Missing required query param: place" });
    return;
  }

  // Default to "core" if the reading level isn't recognised
  const rawLevel = req.query.level as string | undefined;
  const level: ReadingLevel = VALID_LEVELS.has(rawLevel as ReadingLevel)
    ? (rawLevel as ReadingLevel)
    : "core";

  // lat/lng are optional - they improve geocoding accuracy when provided
  const lat = req.query.lat ? parseFloat(req.query.lat as string) : undefined;
  const lng = req.query.lng ? parseFloat(req.query.lng as string) : undefined;

  // Validate coordinate ranges if provided (lat: -90 to 90, lng: -180 to 180)
  if (lat !== undefined && (isNaN(lat) || lat < -90 || lat > 90)) {
    res.status(400).json({ error: "Invalid latitude value" });
    return;
  }
  if (lng !== undefined && (isNaN(lng) || lng < -180 || lng > 180)) {
    res.status(400).json({ error: "Invalid longitude value" });
    return;
  }

  try {
    const data = await aggregatePlaceInfo(place, level, lat, lng);
    res.json(data);
  } catch (err) {
    console.error("[places] Failed to aggregate data for:", place, err);
    res.status(500).json({ error: "Internal server error" });
  }
});
