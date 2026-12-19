# SpareLink AI

Industrial spare-part identification, comparison and factory recovery platform.
React + Vite frontend, Express backend (Gemini calling agent).

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `GEMINI_API_KEY` | yes | Server-side only |
| `VITE_GOOGLE_MAPS_API_KEY` | for the map | Build-time; redeploy after changing |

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
- Env vars: `GEMINI_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `NODE_ENV=production`
- Leave Root Directory blank

## Deploy on Vercel

Import the repo. `vercel.json` handles everything (static frontend from `dist/`, API as a serverless function in `api/index.ts`). Add `GEMINI_API_KEY` and `VITE_GOOGLE_MAPS_API_KEY` under Project Settings → Environment Variables.

## Other hosts (Railway, Fly.io, Docker)

`npm ci && npm run build`, then `npm start`. The server listens on `$PORT`.
