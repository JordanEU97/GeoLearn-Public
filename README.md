# GeoLearn

A Chrome extension that turns Google Maps into a learning tool. Click on any place and a sidebar opens with Wikipedia info, geographic context, recent news articles, and a chat feature for follow-up questions.

Built as an Honours dissertation project (2025/26) by Jordan Moore.

---

## Project Structure

```
geolearn/
├── extension/              # Chrome extension (Manifest V3, TypeScript, React, Vite)
│   ├── src/
│   │   ├── background/     # Service worker - message routing, side panel control
│   │   ├── content/        # Content script - detects places on Google Maps
│   │   ├── popup/          # Small popup fallback (React)
│   │   ├── sidebar/        # Main sidebar UI (React) - InfoPanel, ChatPanel, styles
│   │   └── types/          # Shared TypeScript interfaces
│   ├── manifest.json
│   ├── popup.html
│   ├── sidebar.html
│   ├── vite.config.ts
│   └── package.json
│
└── backend/                # Node.js + Express API server
    ├── src/
    │   ├── index.ts              # Express entry point with rate limiting
    │   ├── routes/
    │   │   ├── places.ts         # GET /api/places - main data endpoint
    │   │   └── chat.ts           # POST /api/chat - conversational Q&A
    │   ├── services/
    │   │   ├── aggregator.ts     # Data pipeline + in-memory LRU cache
    │   │   ├── nominatim.ts      # OpenStreetMap geocoding
    │   │   ├── wikipedia.ts      # Wikipedia REST + MediaWiki APIs
    │   │   ├── guardian.ts       # The Guardian news search
    │   │   └── nyt.ts            # New York Times article search
    │   ├── __tests__/
    │   │   ├── aggregator.test.ts
    │   │   ├── chat-fallback.test.ts
    │   │   └── wikipedia.test.ts
    │   └── types/
    ├── vitest.config.ts
    └── package.json
```

---

## Prerequisites

- Node.js 18+
- npm 9+
- A Chromium-based browser (Chrome, Edge, Brave)

---

## Setup

### 1. Start the Backend

```bash
cd backend
npm install
cp .env.example .env    # then fill in your API keys
npm run dev
```

You should see:
```
GeoLearn backend running on http://localhost:3001
Health check: http://localhost:3001/health
```

To verify: open http://localhost:3001/api/places?place=Cairo in a browser.

### 2. Build the Extension

```bash
cd extension
npm install
npm run build
```

This produces a `dist/` folder. For live rebuilds during development:
```bash
npm run dev
```

### 3. Icons

The extension needs icon files at `extension/icons/` (icon16.png, icon48.png, icon128.png). Drop in any PNGs at those sizes.
### 4. Load into Chrome

1. Go to `chrome://extensions`
2. Turn on Developer mode (top right)
3. Click Load unpacked
4. Select the `extension/dist/` folder
5. GeoLearn appears in the toolbar

### 5. Use It

1. Open Google Maps
2. Click on any city, landmark, or region
3. Click the GeoLearn button in the bottom-right of the page (or click the toolbar icon)
4. The sidebar opens with facts, history, news, and a chat panel

---

## Running Tests

```bash
cd backend
npm test
```

Tests cover the aggregator helper functions (sentence splitting, reading level adaptation, news summary merging), the rule-based chat fallback (keyword matching for different question types), and the Wikipedia history extraction regex patterns.

---

## API Endpoints

### GET /api/places

Fetches aggregated data for a place from all six sources.

| Parameter | Type   | Required | Description                       |
|-----------|--------|----------|-----------------------------------|
| `place`   | string | Yes      | Place name (e.g. `Cairo`)         |
| `level`   | string | No       | `foundation`, `core`, `advanced`  |
| `lat`     | float  | No       | Latitude (helps geocoding)        |
| `lng`     | float  | No       | Longitude                         |

Example: `GET /api/places?place=Tokyo&level=university`

### POST /api/chat

Ask a follow-up question about a place. The backend looks up the place data from its own cache (or re-fetches if needed) to build grounded context for the response.

```json
{
  "place": "Tokyo",
  "messages": [
    { "role": "user", "content": "Why is Tokyo historically important?", "timestamp": 1234567890 }
  ],
  "level": "general"
}
```

Response: `{ "answer": "..." }`

If no OpenAI key is set, falls back to keyword-based responses using the data already fetched.

---

## Data Sources

| Source | What it provides | Key needed? |
|--------|-----------------|-------------|
| Nominatim / OpenStreetMap | Geocoding (name to lat/lng/country) | No |
| Wikipedia REST API | Overview text, history, major events | No |
| Wikidata | Founding date, area, elevation, demonym, official website | No |
| The Guardian | Recent news articles and summaries | Yes (free tier) |
| New York Times | Article search and abstracts | Yes (free tier) |

## Adding the OpenAI Chat Feature

The chat tab works without OpenAI (using rule-based keyword matching), but adding a key gives much better conversational responses:

1. Get a key from https://platform.openai.com
2. Add it to `backend/.env`: `OPENAI_API_KEY=sk-...`
3. Restart the backend

The AI is grounded - it only uses the context we fetched from the six data sources above, not its own training data. This is intentional so it cites real sources instead of making things up.

---

## Known Limitations

- Google Maps changes its DOM structure without warning, so the content script's selectors can break. URL parsing is the primary detection method for this reason, with DOM scraping as a fallback.
- Wikipedia coverage varies a lot. Some smaller towns have minimal or no English articles.
- The sentence splitting regex (`/(?<=[.!?])\s+/`) misfires on abbreviations like "Dr." or "U.S."
- Rate limiting is per-IP using express-rate-limit (60 req/min). Fine for single-user use but would need something like Redis for a multi-user deployment.
