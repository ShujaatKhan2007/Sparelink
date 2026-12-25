import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import type { GoogleGenAI } from '@google/genai';

interface FeatureDeps {
  getAi: () => GoogleGenAI;
  model: string;
  mapGeminiError: (err: unknown) => { status: number; message: string };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_CHARS = 2_500_000; // ~1.8 MB of binary per image after base64

interface InlineImage {
  mimeType: string;
  data: string;
  label: string;
}

function str(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function strList(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => str(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function parseImages(raw: unknown, maxCount: number): InlineImage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: InlineImage[] = [];
  for (const item of raw.slice(0, maxCount)) {
    if (!item || typeof item !== 'object') return null;
    const r = item as Record<string, unknown>;
    const mimeType = str(r.mimeType, 40);
    let data = typeof r.data === 'string' ? r.data : '';
    const comma = data.indexOf('base64,');
    if (comma >= 0) data = data.slice(comma + 7);
    if (!ALLOWED_MIME.has(mimeType) || !data || data.length > MAX_IMAGE_CHARS) return null;
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(data)) return null;
    out.push({ mimeType, data, label: str(r.label, 80) || `photo-${out.length + 1}` });
  }
  return out;
}

function imageBlocks(images: InlineImage[]) {
  return images.flatMap((img, i) => [
    { type: 'text' as const, text: `Photo ${i + 1} (${img.label}):` },
    { type: 'image' as const, data: img.data, mime_type: img.mimeType },
  ]);
}

const strProp = (description: string) => ({ type: 'string', description });
const strArray = (description: string) => ({ type: 'array', items: { type: 'string' }, description });

/* ------------------------------------------------------------------ */
/* Gate-pass signing (stateless HMAC so it works on serverless too)    */
/* ------------------------------------------------------------------ */

function gatePassSecret(): string | null {
  const explicit = process.env.GATEPASS_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  // Fallback: derive a stable secret from the Gemini key so passes still work
  // if GATEPASS_SECRET was forgotten. Set GATEPASS_SECRET explicitly in production.
  const gemini = process.env.GEMINI_API_KEY;
  if (gemini) return crypto.createHash('sha256').update(`sparelink-gatepass:${gemini}`).digest('hex');
  return null;
}

/** JSON with sorted keys, so the signature does not depend on key order. */
function canonicalJson(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.keys(val as object).sort().reduce<Record<string, unknown>>((a, k) => ((a[k] = (val as Record<string, unknown>)[k]), a), {})
      : val,
  );
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');

function signToken(payload: object, secret: string): string {
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string, secret: string): { ok: boolean; payload?: Record<string, unknown> } {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false };
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false };
  try {
    return { ok: true, payload: JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) };
  } catch {
    return { ok: false };
  }
}


/* ------------------------------------------------------------------ */
/* Authority (verifies factory legal documents)                        */
/* ------------------------------------------------------------------ */
// Credentials live ONLY in server environment variables (AUTHORITY_USERNAME,
// AUTHORITY_PASSWORD). They are never prefixed VITE_, so they are never bundled
// into the browser code.

const AUTHORITY_SESSION_MS = 8 * 3_600_000;

function authorityConfigured(): boolean {
  return Boolean(process.env.AUTHORITY_USERNAME && process.env.AUTHORITY_PASSWORD);
}

function authoritySecret(): string {
  const base = gatePassSecret() || `${process.env.AUTHORITY_USERNAME}:${process.env.AUTHORITY_PASSWORD}`;
  // domain-separated so a gate-pass token can never be used as an authority session
  return crypto.createHash('sha256').update(`sparelink-authority:${base}`).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Best-effort brute-force guard: 5 failed logins per 10 minutes per IP.
const loginFailures = new Map<string, { count: number; first: number }>();
const FAIL_WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 5;

function tooManyAttempts(ip: string): boolean {
  const rec = loginFailures.get(ip);
  if (!rec) return false;
  if (Date.now() - rec.first > FAIL_WINDOW_MS) {
    loginFailures.delete(ip);
    return false;
  }
  return rec.count >= MAX_FAILS;
}

function recordFailure(ip: string): void {
  const rec = loginFailures.get(ip);
  if (!rec || Date.now() - rec.first > FAIL_WINDOW_MS) loginFailures.set(ip, { count: 1, first: Date.now() });
  else rec.count += 1;
}

export function authorityFromRequest(req: Request): { ok: boolean; user?: string } {
  if (!authorityConfigured()) return { ok: false };
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return { ok: false };
  const check = verifyToken(token, authoritySecret());
  if (!check.ok || !check.payload || check.payload.typ !== 'authority') return { ok: false };
  const exp = Number(check.payload.exp);
  if (!Number.isFinite(exp) || Date.now() > exp) return { ok: false };
  return { ok: true, user: String(check.payload.u || '') };
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export function registerFeatureRoutes(app: Express, deps: FeatureDeps): void {
  const { getAi, model, mapGeminiError } = deps;

  async function askJson(opts: {
    system: string;
    prompt: string;
    images?: InlineImage[];
    schema: Record<string, unknown>;
  }): Promise<Record<string, unknown>> {
    const input = opts.images?.length
      ? [{ type: 'text' as const, text: opts.prompt }, ...imageBlocks(opts.images)]
      : opts.prompt;
    const interaction = await getAi().interactions.create({
      model,
      input,
      system_instruction: opts.system,
      store: false,
      response_format: { type: 'text', mime_type: 'application/json', schema: opts.schema },
    });
    const raw = (interaction.output_text || '').trim().replace(/^```json|```$/g, '').trim();
    return JSON.parse(raw || '{}') as Record<string, unknown>;
  }

  function requireKey(res: Response): boolean {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured in your hosting environment variables.' });
      return false;
    }
    return true;
  }

  function fail(res: Response, label: string, err: unknown) {
    console.error(`${label} error:`, err);
    if (err instanceof SyntaxError) {
      res.status(502).json({ error: 'The AI returned an unreadable answer. Please try again.' });
      return;
    }
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }

  /* ---------- 1. AI part identification (vision) ---------- */
  app.post('/api/identify', async (req: Request, res: Response) => {
    try {
      if (!requireKey(res)) return;
      const images = parseImages(req.body?.images, 3);
      if (!images) {
        res.status(400).json({ error: 'Attach 1 to 3 valid JPEG, PNG or WebP photos.' });
        return;
      }
      const hint = str(req.body?.hint, 300);

      const data = await askJson({
        images,
        system: [
          'You are a senior industrial maintenance engineer who identifies mechanical and electrical spare parts from photographs (bearings, seals, belts, gears, couplings, motors, pumps, valves, sensors).',
          'Rules:',
          '- Only report a model/part code that is actually visible as a stamped, engraved or printed marking, or that you can derive with certainty from visible markings. NEVER invent or guess a model code. If you cannot read one, return an empty model and a LOW confidence.',
          '- Read every marking you can see and list it in markingsRead exactly as written.',
          '- dimensions: give standard catalogue dimensions only when the designation fully determines them (for bearings use "bore x outer diameter x width mm"). Set dimensionsBasis to "catalog" when taken from the standard designation, "measured_estimate" if estimated from the photo, or "not_found" with empty dimensions.',
          '- confidence is an integer 0-100 reflecting how sure you are about brand AND model. Blurry, dark or partial markings must lower it.',
          '- Put anything the user must double-check before ordering in warnings (e.g. seal type, clearance class, shaft size, thread, voltage).',
          '- alternatives: up to 2 other plausible identifications, only if genuinely uncertain.',
          '- Be concise and factual. Plain text only, no markdown.',
        ].join('\n'),
        prompt: `Identify the spare part shown in the attached photo(s).${hint ? ` Operator note: ${hint}` : ''}`,
        schema: {
          type: 'object',
          properties: {
            partName: strProp('Generic part name, e.g. "Deep Groove Ball Bearing"'),
            category: strProp('Short category such as Bearing, Seal, Belt, Motor, Gear, Valve, Sensor, Other'),
            brand: strProp('Manufacturer if visible or certain, else empty string'),
            model: strProp('Exact visible part/model code, else empty string'),
            dimensions: strProp('Dimensions string or empty'),
            dimensionsBasis: strProp('One of: catalog, measured_estimate, not_found'),
            confidence: { type: 'integer', description: '0-100 confidence in brand and model' },
            markingsRead: strArray('Every marking read from the part, verbatim'),
            evidence: strArray('Up to 4 short reasons supporting the identification'),
            warnings: strArray('Up to 4 things to verify before ordering'),
            alternatives: {
              type: 'array',
              description: 'Other plausible identifications (max 2)',
              items: {
                type: 'object',
                properties: {
                  brand: strProp('Brand'),
                  model: strProp('Model code'),
                  reason: strProp('Why it is plausible'),
                },
                required: ['model', 'reason'],
              },
            },
          },
          required: ['partName', 'brand', 'model', 'dimensions', 'dimensionsBasis', 'confidence', 'markingsRead', 'evidence', 'warnings'],
        },
      });

      const basisRaw = str(data.dimensionsBasis, 30);
      const alternatives = Array.isArray(data.alternatives)
        ? (data.alternatives as Array<Record<string, unknown>>).slice(0, 2).map((a) => ({
            brand: str(a?.brand, 60),
            model: str(a?.model, 80),
            reason: str(a?.reason, 200),
          })).filter((a) => a.model)
        : [];

      const model_ = str(data.model, 80);
      let confidence = clampInt(data.confidence, 0, 100, 0);
      if (!model_) confidence = Math.min(confidence, 40);

      res.json({
        result: {
          partName: str(data.partName, 120) || 'Unidentified spare part',
          category: str(data.category, 40) || 'Other',
          brand: str(data.brand, 60),
          model: model_,
          dimensions: str(data.dimensions, 80),
          dimensionsBasis: ['catalog', 'measured_estimate', 'not_found'].includes(basisRaw) ? basisRaw : 'not_found',
          confidence,
          markingsRead: strList(data.markingsRead, 12, 80),
          evidence: strList(data.evidence, 4, 200),
          warnings: strList(data.warnings, 4, 200),
          alternatives,
          photoCount: images.length,
          analyzedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      fail(res, 'Identify', err);
    }
  });

  /* ---------- 3. Nameplate / label OCR ---------- */
  app.post('/api/ocr', async (req: Request, res: Response) => {
    try {
      if (!requireKey(res)) return;
      const images = parseImages(req.body?.images, 1);
      if (!images) {
        res.status(400).json({ error: 'Attach one valid JPEG, PNG or WebP photo.' });
        return;
      }

      const data = await askJson({
        images,
        system: [
          'You are an OCR engine for industrial nameplates, stamped bearing codes, motor plates, pump labels and packaging labels.',
          '- Transcribe text EXACTLY as printed, preserving letters, digits, hyphens, slashes and spacing. Never autocorrect, never guess a character; write "?" for a character you cannot read.',
          '- One entry per visual line, top to bottom. Do not add explanations to lines.',
          '- partNumbers: only tokens that look like part, model, catalogue or serial codes (mixed letters/digits such as "6205-2RS", "IE3-90L", "SN 44821"). Mark serial numbers with a "SN " prefix.',
          '- brandsDetected: manufacturer names or logos you can actually read.',
          '- legible is false if most of the text is unreadable (blur, glare, rust, darkness). Explain in notes.',
          '- If the photo contains no text at all, return empty lists and legible=false.',
        ].join('\n'),
        prompt: 'Read all text visible on this part, plate or label.',
        schema: {
          type: 'object',
          properties: {
            lines: strArray('Transcribed text lines'),
            partNumbers: strArray('Part / model / serial codes found'),
            brandsDetected: strArray('Manufacturer names or logos read'),
            legible: { type: 'boolean', description: 'Whether the text was mostly readable' },
            notes: strProp('One short sentence on image problems such as glare or blur, or empty'),
          },
          required: ['lines', 'partNumbers', 'brandsDetected', 'legible', 'notes'],
        },
      });

      res.json({
        result: {
          lines: strList(data.lines, 30, 120),
          partNumbers: strList(data.partNumbers, 10, 60),
          brandsDetected: strList(data.brandsDetected, 5, 40),
          legible: Boolean(data.legible),
          notes: str(data.notes, 200),
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      fail(res, 'OCR', err);
    }
  });

  /* ---------- 2. AI compatibility comparison ---------- */
  app.post('/api/compare', async (req: Request, res: Response) => {
    try {
      if (!requireKey(res)) return;

      const readPart = (raw: unknown) => {
        const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
          partName: str(o.partName, 120),
          brand: str(o.brand, 60),
          model: str(o.model, 80),
          dimensions: str(o.dimensions, 80),
          notes: str(o.notes, 300),
        };
      };
      const requested = readPart(req.body?.requested);
      const offered = readPart(req.body?.offered);
      if (!requested.model || !offered.model) {
        res.status(400).json({ error: 'Both parts need a model code to compare.' });
        return;
      }
      const images = parseImages(req.body?.images, 2) || undefined;

      const norm = (v: string) => v.replace(/\s+/g, '').toLowerCase();
      const facts = [
        `Brand strings identical: ${norm(requested.brand) === norm(offered.brand)}`,
        `Model strings identical: ${norm(requested.model) === norm(offered.model)}`,
        `Dimension strings identical: ${norm(requested.dimensions) === norm(offered.dimensions)}`,
      ].join('\n');

      const data = await askJson({
        images,
        system: [
          'You are a senior industrial maintenance engineer deciding whether a REPLACEMENT spare part can safely substitute for a REQUESTED part on a line-down repair.',
          'Be conservative: a wrong substitute can damage machinery. Matching outer dimensions alone does NOT prove fitment.',
          'Decode manufacturer suffixes and prefixes where relevant (for example bearings: 2RS/2RSH = rubber sealed both sides, ZZ/2Z = metal shields, C3 = looser internal clearance, N/NR = snap-ring groove, E = reinforced design; for belts: profile and length; for motors: frame, power, poles, voltage).',
          'Verdict values: "exact_match" (same brand/model/dimensions and nothing to worry about), "compatible_variant" (same dimensions, a variant such as seal type that is usually acceptable with checks), "risky" (could fit but a critical attribute is unknown or differs), "mismatch" (will not fit or not the same part type).',
          'compatibilityScore is an integer 0-100. exact_match is 90-100, compatible_variant 65-89, risky 30-64, mismatch 0-29.',
          'differences: one row per attribute that differs or is worth confirming (brand, model, dimensions, seal/shield type, clearance, material, application suitability). impact is "none", "minor" or "critical".',
          'If photos are attached, use them only to confirm visible facts (markings, seal type, condition, visible wear or damage). Mention if photos contradict the stated specs.',
          'preInstallChecks: 2 to 4 concrete checks a technician can do before collecting or fitting (measure bore with a caliper, check housing seal clearance, confirm operating speed or temperature).',
          'Plain text only, no markdown. Keep every sentence short and practical.',
        ].join('\n'),
        prompt: [
          'REQUESTED PART',
          JSON.stringify(requested),
          '',
          'OFFERED PART (from the supplying factory)',
          JSON.stringify(offered),
          '',
          'Deterministic string checks:',
          facts,
          images ? '\nPhoto 1 is the requested part, photo 2 is the offered part (when two are attached).' : '',
        ].join('\n'),
        schema: {
          type: 'object',
          properties: {
            verdict: strProp('One of: exact_match, compatible_variant, risky, mismatch'),
            compatibilityScore: { type: 'integer', description: '0-100 compatibility score' },
            summary: strProp('Two sentence plain-language verdict for a plant manager'),
            differences: {
              type: 'array',
              description: 'Attributes that differ or must be confirmed',
              items: {
                type: 'object',
                properties: {
                  attribute: strProp('Attribute name'),
                  requested: strProp('Requested value'),
                  offered: strProp('Offered value'),
                  impact: strProp('One of: none, minor, critical'),
                  note: strProp('Short explanation'),
                },
                required: ['attribute', 'requested', 'offered', 'impact', 'note'],
              },
            },
            recommendation: strProp('One clear recommended action'),
            preInstallChecks: strArray('2 to 4 practical checks before fitting'),
          },
          required: ['verdict', 'compatibilityScore', 'summary', 'differences', 'recommendation', 'preInstallChecks'],
        },
      });

      const verdictRaw = str(data.verdict, 30);
      const verdict = ['exact_match', 'compatible_variant', 'risky', 'mismatch'].includes(verdictRaw)
        ? verdictRaw
        : 'risky';
      const differences = Array.isArray(data.differences)
        ? (data.differences as Array<Record<string, unknown>>).slice(0, 8).map((d) => {
            const impact = str(d?.impact, 10);
            return {
              attribute: str(d?.attribute, 60),
              requested: str(d?.requested, 100),
              offered: str(d?.offered, 100),
              impact: ['none', 'minor', 'critical'].includes(impact) ? impact : 'minor',
              note: str(d?.note, 220),
            };
          }).filter((d) => d.attribute)
        : [];

      // Never let the score contradict the verdict band
      const bands: Record<string, [number, number]> = {
        exact_match: [90, 100],
        compatible_variant: [65, 89],
        risky: [30, 64],
        mismatch: [0, 29],
      };
      const [lo, hi] = bands[verdict];
      const score = clampInt(data.compatibilityScore, lo, hi, Math.round((lo + hi) / 2));

      res.json({
        result: {
          verdict,
          compatibilityScore: score,
          summary: str(data.summary, 400),
          differences,
          recommendation: str(data.recommendation, 300),
          preInstallChecks: strList(data.preInstallChecks, 4, 200),
          usedPhotos: Boolean(images),
          analyzedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      fail(res, 'Compare', err);
    }
  });

  /* ---------- 9. Signed gate passes ---------- */
  app.post('/api/gatepass/sign', (req: Request, res: Response) => {
    const secret = gatePassSecret();
    if (!secret) {
      res.status(503).json({ error: 'Set GATEPASS_SECRET (16+ characters) in your hosting environment variables.' });
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const partModel = str(b.partModel, 80);
    const supplierName = str(b.supplierName, 140);
    const buyerName = str(b.buyerName, 140);
    const pickupPerson = str(b.pickupPerson, 80);
    if (!partModel || !supplierName || !buyerName || !pickupPerson) {
      res.status(400).json({ error: 'Part, supplier, buyer and pickup person are required.' });
      return;
    }
    const now = Date.now();
    const validHours = clampInt(b.validHours, 1, 72, 24);
    const payload = {
      v: 1,
      id: `GP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      m: partModel,
      pn: str(b.partName, 120),
      q: clampInt(b.quantity, 1, 99, 1),
      sf: supplierName,
      sa: str(b.supplierArea, 100),
      bf: buyerName,
      pp: pickupPerson,
      vh: str(b.vehicle, 30).toUpperCase(),
      iat: now,
      exp: now + validHours * 3_600_000,
    };
    res.json({ token: signToken(payload, secret), payload });
  });

  /* ---------- 9b. Signed deal contract (price, payment, approval) ---------- */
  const contractSig = (payload: object, secret: string) =>
    crypto.createHmac('sha256', `contract:${secret}`).update(canonicalJson(payload)).digest('base64url');

  app.post('/api/contract/sign', (req: Request, res: Response) => {
    const secret = gatePassSecret();
    if (!secret) {
      res.status(503).json({ error: 'Set GATEPASS_SECRET (16+ characters) in your hosting environment variables.' });
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const terms = ['pay_now', 'advance', 'on_collection'].includes(String(b.terms)) ? String(b.terms) : 'on_collection';
    const mode = ['upi', 'bank', 'cash'].includes(String(b.mode)) ? String(b.mode) : 'cash';
    const basis = ['emergency_limit', 'manual', 'not_needed'].includes(String(b.basis)) ? String(b.basis) : 'manual';
    const money = (v: unknown) => Math.max(0, Math.min(100_000_000, Math.round(Number(v) || 0)));
    const payload = {
      no: `SL-C-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      passId: str(b.passId, 20),
      supplier: str(b.supplier, 140),
      buyer: str(b.buyer, 140),
      part: str(b.part, 80),
      qty: clampInt(b.qty, 1, 99, 1),
      price: money(b.price),
      terms,
      advancePct: clampInt(b.advancePct, 0, 100, 0),
      paid: money(b.paid),
      mode,
      ref: str(b.ref, 60),
      approvedBy: str(b.approvedBy, 80),
      basis,
      iat: Date.now(),
    };
    if (!payload.passId || !payload.supplier || !payload.buyer || !payload.part) {
      res.status(400).json({ error: 'Pass, supplier, buyer and part are required.' });
      return;
    }
    res.json({ payload, sig: contractSig(payload, secret) });
  });

  app.post('/api/contract/verify', (req: Request, res: Response) => {
    const secret = gatePassSecret();
    if (!secret) {
      res.status(503).json({ error: 'Contract signing is not configured on this server.' });
      return;
    }
    const payload = req.body?.payload;
    const sig = str(req.body?.sig, 200);
    if (!payload || typeof payload !== 'object' || !sig) {
      res.json({ valid: false });
      return;
    }
    const expected = Buffer.from(contractSig(payload, secret));
    const got = Buffer.from(sig);
    res.json({ valid: expected.length === got.length && crypto.timingSafeEqual(expected, got) });
  });

  app.post('/api/gatepass/verify', (req: Request, res: Response) => {
    const secret = gatePassSecret();
    if (!secret) {
      res.status(503).json({ error: 'Gate pass signing is not configured on this server.' });
      return;
    }
    let token = str(req.body?.token, 2000);
    // Accept a pasted full link as well as the bare token
    const m = token.match(/[?&#]gp=([A-Za-z0-9_\-.]+)/);
    if (m) token = m[1];
    const check = verifyToken(token, secret);
    if (!check.ok || !check.payload) {
      res.json({ valid: false, reason: 'invalid', message: 'Signature check failed. This pass is not genuine or was altered.' });
      return;
    }
    const exp = Number(check.payload.exp);
    if (Number.isFinite(exp) && Date.now() > exp) {
      res.json({ valid: false, reason: 'expired', message: 'This pass has expired.', payload: check.payload });
      return;
    }
    res.json({ valid: true, payload: check.payload });
  });

  /* ---------- 10. Authority: login, session, factory decisions ---------- */
  app.post('/api/authority/login', (req: Request, res: Response) => {
    if (!authorityConfigured()) {
      const missing = [!process.env.AUTHORITY_USERNAME && 'AUTHORITY_USERNAME', !process.env.AUTHORITY_PASSWORD && 'AUTHORITY_PASSWORD']
        .filter(Boolean)
        .join(' and ');
      res.status(503).json({
        error: `The server cannot see ${missing}. Add it to the server environment (.env file or your host's variables) and restart or redeploy.`,
      });
      return;
    }
    const ip = req.ip || 'unknown';
    if (tooManyAttempts(ip)) {
      res.status(429).json({ error: 'Too many failed attempts. Try again in 10 minutes.' });
      return;
    }
    const username = str(req.body?.username, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
    const okUser = safeEqual(username, process.env.AUTHORITY_USERNAME as string);
    const okPass = safeEqual(password, process.env.AUTHORITY_PASSWORD as string);
    if (!(okUser && okPass)) {
      recordFailure(ip);
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }
    loginFailures.delete(ip);
    const now = Date.now();
    const token = signToken(
      { typ: 'authority', u: process.env.AUTHORITY_USERNAME, iat: now, exp: now + AUTHORITY_SESSION_MS },
      authoritySecret(),
    );
    res.json({ token, expiresAt: now + AUTHORITY_SESSION_MS });
  });

  app.post('/api/authority/session', (req: Request, res: Response) => {
    res.json({ valid: authorityFromRequest(req).ok });
  });

  // Records a decision. Only a logged-in authority can obtain the signed reference
  // that the app stores on the factory.
  app.post('/api/authority/decision', (req: Request, res: Response) => {
    const who = authorityFromRequest(req);
    if (!who.ok) {
      res.status(401).json({ error: 'Authority session expired. Please log in again.' });
      return;
    }
    const factoryId = str(req.body?.factoryId, 80);
    const decision = str(req.body?.decision, 12);
    const note = str(req.body?.note, 500);
    if (!factoryId || (decision !== 'approved' && decision !== 'rejected')) {
      res.status(400).json({ error: 'A factory and a decision (approved or rejected) are required.' });
      return;
    }
    if (decision === 'rejected' && note.length < 5) {
      res.status(400).json({ error: 'Give the factory a reason for rejecting the document.' });
      return;
    }
    const at = Date.now();
    const ref = `VR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const sig = crypto
      .createHmac('sha256', authoritySecret())
      .update(`${ref}|${factoryId}|${decision}|${at}`)
      .digest('base64url')
      .slice(0, 22);
    res.json({ ref, at, sig, decision, by: 'SpareLink Authority' });
  });
}
