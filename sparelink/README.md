# SpareLink AI

Industrial spare-part identification, comparison and factory recovery platform.
React + Vite frontend, Express backend (Gemini calling agent).

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | yes | Server-side only |
| `GATEPASS_SECRET` | recommended | 16+ random characters; signs gate-pass QR codes. Render generates it for you |
| `GEMINI_MODEL` / `GEMINI_TTS_MODEL` | no | Override the default Gemini models |

## Demo walkthrough: one transaction, start to finish

Use the factory switcher at the top to play each side on one screen.

1. **Request sent.** Vidarbha Precision Gears (buyer) opens *Find Spare Part* and confirms the request. Every other verified factory gets a notification, and the buyer's card shows who was told.
2. **Offer received.** Switch to Orange City Bearings (supplier). The bell and a "Your next step" banner show the new request. They upload a part photo and send an offer. The buyer is notified.
3. **Deal confirmed.** Switch back to the buyer. *Review offer*, then **Confirm deal**. An animated tick plays, then the borrower's signed **QR** appears.
4. **Part handed over.** Switch to the supplier. **Scan & verify** (live camera, or *Demo scan* on a single screen). The app checks the signature, expiry, that the pass is for this factory and that it was not used before. The supplier checks the collector's name and vehicle, then confirms handover with a second animated tick.
5. The buyer is notified and can rate the supplier.

A four-step tracker (Request sent, Offer received, Deal confirmed, Part handed over) is shown on every transaction card.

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
