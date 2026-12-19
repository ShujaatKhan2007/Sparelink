# SpareLink AI

Industrial spare-part identification, comparison and factory recovery platform.
React + Vite frontend, Express backend (Gemini calling agent).

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | yes | Server-side only |
| `GATEPASS_SECRET` | recommended | 16+ random characters; signs gate-pass QR codes. Render generates it for you |
| `GEMINI_MODEL` / `GEMINI_TTS_MODEL` | no | Override the default Gemini models |

## Features

- **Factory map**: Leaflet + OpenStreetMap tiles, no API key. Known MIDC areas use built-in coordinates; new areas are geocoded with OSM Nominatim and cached in the browser.
- **AI identification**: Gemini vision reads 1 to 3 photos and returns part, brand, model, dimensions, a confidence score, the markings it read, and what to double-check.
- **Nameplate OCR**: scan the text on any photo and tap a detected part number to use it as the model code.
- **AI comparison**: Compatibility score and verdict for requested vs offered parts, with a difference table and pre-fitting checks.
- **Gate passes**: signed QR passes (`/api/gatepass/*`). Scanning one opens `/?gp=TOKEN`, a public page that confirms the pass is genuine and not expired.
- **Ratings and reliability**: after a pickup is marked collected, the buyer rates the supplier. Scores use smoothed star, stock-accuracy and on-time averages.
- **Calling agent in Hindi and Marathi**: switch language during a call; text, voice and microphone recognition follow.

Note: app data (requests, passes, ratings) is stored in the browser's localStorage. A gate pass's signature and expiry are verified server-side, but "collected" status is only known on the device that issued the pass. Add a database to make it shared.

## Run locally

```
npm install
cp .env.example .env   # fill in keys
npm run dev
```

## Deploy on Render

Push to GitHub, then **New → Blueprint** (uses `render.yaml`), or create a Web Service manually:

- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Env vars: `GEMINI_API_KEY`, `NODE_ENV=production`
- Leave Root Directory blank

## Deploy on Vercel

Import the repo. `vercel.json` handles everything (static frontend from `dist/`, API as a serverless function in `api/index.ts`). Add `GEMINI_API_KEY` under Project Settings → Environment Variables.

## Other hosts (Railway, Fly.io, Docker)

`npm ci && npm run build`, then `npm start`. The server listens on `$PORT`.
