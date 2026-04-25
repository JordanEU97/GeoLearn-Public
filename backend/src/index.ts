// Express server setup - mounts /api/places and /api/chat routes,
// plus rate limiting and a health endpoint

import "dotenv/config";
import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { placesRouter } from "./routes/places.js";
import { chatRouter } from "./routes/chat.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

// CORS is set to allow any origin during development - in production
// this should be locked down to the extension's origin only
app.use(cors({ origin: "*" }));
app.use(express.json());

// Rate limiting - prevents someone from burning through our Guardian/NYT/OpenAI
// API quotas by spamming requests. 60 requests per minute per IP should be plenty
// for normal use (each place lookup is one request, chat messages are another).
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again in a minute" },
});
app.use("/api", limiter);

app.use("/api/places", placesRouter);
app.use("/api/chat", chatRouter);

// Quick sanity check endpoint to verify the server is alive
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`GeoLearn backend running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
