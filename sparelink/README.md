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

## Factory verification by the authority

Factories can no longer approve themselves. Every factory uploads **one legal document** (GST certificate, Udyam registration, MIDC allotment letter or factory licence; PDF, JPG or PNG, up to 1.5 MB) when it registers.

1. The factory's status becomes **Under Authority Review**. It cannot send or answer requests yet.
2. The authority opens **Authority login** (landing page footer, or the Factory Login page), signs in, opens the submission, checks the document by hand and ticks three checks (genuine, ID matches, name and area match).
3. **Approve** makes the factory verified. **Reject** needs a written reason; the factory sees it and can resubmit.

The authority login is set in the **server** environment: `AUTHORITY_USERNAME` and `AUTHORITY_PASSWORD` (default in `.env`: `authority` / `SpareLink@Auth2026`). They are never sent to the browser. Change them before going live (on Vercel or Render, set them in the dashboard). Failed logins are limited to 5 per 10 minutes per IP, and only a logged-in authority can obtain the server-signed decision reference.

If the login says the server cannot see the variables: restart the server (local) or redeploy (Vercel/Render) after changing them, spell the names exactly, and open `/api/health` to confirm it shows `"authorityConfigured": true`.

Prototype note: documents are kept in the browser that registered, so the authority sees registrations made in the same browser. A production version would store them on the server.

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

## Ratings, deleting history and unregistering

- **Ratings tab** (sidebar): your reliability score, ratings you received, ratings you gave, and the network leaderboard. It is separate from the Verification tab.
- **Delete a transaction** (bin icon on any transaction card): the buyer deletes it for everyone (its gate pass is removed and the supplier is told if a deal was active). A supplier only hides it from their own view, and cannot while a deal is in progress. **Clear completed** removes all finished transactions at once.
- **Unregister** (Verification tab, bottom): permanently removes the factory and its requests, offers, passes, calls, ratings and notifications. You must type the factory name to confirm. Counterparts of active deals are notified.

## Email alerts and WhatsApp sharing

- **Email alerts** (Brevo, free plan: 300 emails/day): businesses get an email when a request needs their part, an offer arrives, a deal is confirmed, a part is handed over, or the authority decides on their document. Each business gives an email at registration and can change it, or send a test email, under **Verification > Email alerts**.
  Setup: create a free Brevo account, verify one sender address, create an API key, then set `BREVO_API_KEY` and `MAIL_FROM` (and optionally `APP_URL`) in your hosting settings and redeploy. `/api/health` shows `"emailConfigured": true` when both are set. Without them the app works as before and sends no email.
  Emails are built on the server from fixed templates and never include phone numbers or contact details.
- **WhatsApp**: each request you posted has a **Share on WhatsApp** link. It opens WhatsApp with the request written out so you can send it to a dealer or repair shop you know. No API key needed.
