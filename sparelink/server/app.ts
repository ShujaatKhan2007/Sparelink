import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { registerFeatureRoutes } from './features.ts';
import { mailConfigured, registerMailRoutes } from './mail.ts';
import { cloudClientConfigured, cloudServerConfigured, registerCloudRoutes } from './cloud.ts';

const app = express();
// Behind Render/Vercel the real client IP is in X-Forwarded-For (used by the login rate limit)
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    emailConfigured: mailConfigured(),
    cloudConfigured: cloudClientConfigured() && cloudServerConfigured(),
    // true only when BOTH variables are set (values are never shown)
    authorityConfigured: Boolean(process.env.AUTHORITY_USERNAME && process.env.AUTHORITY_PASSWORD),
  });
});

// Gemini clients are created lazily so the server can boot (and /api/health
// can respond) even before GEMINI_API_KEY has been configured.
let _ai: GoogleGenAI | null = null;
let _audioAi: GoogleGenAI | null = null;

function getAi(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _ai;
}

function getAudioAi(): GoogleGenAI {
  if (!_audioAi) {
    _audioAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _audioAi;
}

const TEXT_MODEL = process.env.GEMINI_MODEL || 'gemini-helium';
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-lite-tts';

type CallLanguage = 'en' | 'hi' | 'mr';
const LANGUAGES: Record<CallLanguage, { label: string; script: string; ttsCode: string }> = {
  en: { label: 'English (Indian business English)', script: 'Latin', ttsCode: 'en-IN' },
  hi: { label: 'Hindi (हिन्दी)', script: 'Devanagari', ttsCode: 'hi-IN' },
  mr: { label: 'Marathi (मराठी)', script: 'Devanagari', ttsCode: 'mr-IN' },
};

function cleanLanguage(val: unknown): CallLanguage {
  return val === 'hi' || val === 'mr' ? val : 'en';
}

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

interface CallTurnPayload {
  role: 'caller' | 'agent';
  text: string;
}

interface CallContextPayload {
  callerFactoryName: string;
  callerArea: string;
  targetFactoryName: string;
  targetArea: string;
  targetCity: string;
  targetVerified: boolean;
  partName: string;
  requestedModel: string;
  requestedDims: string;
  offeredModel: string;
  offeredDims: string;
  notes?: string;
  language: CallLanguage;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateContext(raw: unknown): CallContextPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const targetFactoryName = cleanText(obj.targetFactoryName, 140);
  const callerFactoryName = cleanText(obj.callerFactoryName, 140);
  if (!targetFactoryName || !callerFactoryName) return null;

  return {
    callerFactoryName,
    callerArea: cleanText(obj.callerArea, 100) || 'Nagpur MIDC',
    targetFactoryName,
    targetArea: cleanText(obj.targetArea, 100) || 'Nagpur MIDC',
    targetCity: cleanText(obj.targetCity, 60) || 'Nagpur',
    targetVerified: Boolean(obj.targetVerified),
    partName: cleanText(obj.partName, 120) || 'Industrial Spare Part',
    requestedModel: cleanText(obj.requestedModel, 80) || 'SKF 6205',
    requestedDims: cleanText(obj.requestedDims, 80) || '25 x 52 x 15 mm',
    offeredModel: cleanText(obj.offeredModel, 80) || 'SKF 6205-2RS',
    offeredDims: cleanText(obj.offeredDims, 80) || '25 x 52 x 15 mm',
    notes: cleanText(obj.notes, 300),
    language: cleanLanguage(obj.language),
  };
}

function buildAgentInstruction(ctx: CallContextPayload): string {
  const variantNote =
    ctx.offeredModel.toLowerCase() !== ctx.requestedModel.toLowerCase()
      ? `Note: Your store currently has variant ${ctx.offeredModel} (${ctx.offeredDims}) in stock rather than the exact requested ${ctx.requestedModel}. Mention seal/fitment checks honestly if relevant.`
      : `Your store has the exact requested model ${ctx.offeredModel} (${ctx.offeredDims}) in stock.`;

  return [
    `You are the official AI Calling Representative speaking on a live phone call ON BEHALF of "${ctx.targetFactoryName}", located at ${ctx.targetArea}, ${ctx.targetCity}.`,
    `You are speaking with a caller from "${ctx.callerFactoryName}" (${ctx.callerArea}, ${ctx.targetCity}) who reached out via SpareLink AI regarding a spare-part inquiry.`,
    `Part inquired: ${ctx.partName}. Requested model: ${ctx.requestedModel} (${ctx.requestedDims}).`,
    variantNote,
    ctx.notes ? `Caller note: ${ctx.notes}` : '',
    `Rules:`,
    `- Speak naturally, concisely, and professionally like a helpful industrial plant store desk representative on a real phone call (2 to 3 short sentences max per reply).`,
    `- Keep direct personal phone numbers and private emails hidden; remind the caller if asked that SpareLink coordinates final gate-pass / pickup verification privately.`,
    `- Confirm practical details realistically: stock readiness (e.g., 2 to 4 sealed units on shelf in ${ctx.targetArea}), condition (unused OEM shelf stock), inspection readiness, and same-day dispatch/pickup window in Nagpur.`,
    `- Never break character, never use markdown formatting, asterisks, bullet lists, or stage directions—output plain spoken dialogue only.`,
    `- LANGUAGE: Always reply in ${LANGUAGES[ctx.language].label}${
      ctx.language === 'en' ? '' : ` written in ${LANGUAGES[ctx.language].script} script`
    }, even if earlier turns in the transcript were in another language. If the caller switches language, follow the language named here. Keep part numbers, brand names and units (for example SKF 6205-2RS, 25 x 52 x 15 mm) in Latin characters exactly as given, and use natural spoken ${ctx.language === 'en' ? 'English' : 'phrasing a Nagpur plant store desk would really use'}.`,
    `- If the caller asks something unrelated to the spare part or pickup coordination, politely steer the call back to the part inquiry.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in your hosting environment variables.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'AI quota limit reached. Please try again shortly or upgrade your key in your hosting environment variables.',
    };
  }
  return {
    status: 500,
    message: 'Unable to reach the AI calling service right now. Please try again.',
  };
}

app.post('/api/calling-agent/turn', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured in your hosting environment variables.' });
      return;
    }

    const ctx = validateContext(req.body?.context);
    if (!ctx) {
      res.status(400).json({ error: 'Invalid call context.' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-16) : [];
    const history: CallTurnPayload[] = rawHistory
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return null;
        const r = item as Record<string, unknown>;
        const role = r.role === 'agent' ? 'agent' : r.role === 'caller' ? 'caller' : null;
        const text = cleanText(r.text, 600);
        if (!role || !text) return null;
        return { role, text };
      })
      .filter((x: CallTurnPayload | null): x is CallTurnPayload => x !== null);

    const isGreeting = Boolean(req.body?.isGreeting) || history.length === 0;
    const latestMessage = cleanText(req.body?.message, 600);

    const transcriptText = history
      .map((m) => `${m.role === 'agent' ? `${ctx.targetFactoryName} Rep` : 'Caller'}: ${m.text}`)
      .join('\n');

    const promptInput = isGreeting
      ? `The phone call just connected. Give a warm, crisp opening greeting on behalf of ${ctx.targetFactoryName} (${ctx.targetArea}, ${ctx.targetCity}), acknowledging the SpareLink AI inquiry about ${ctx.requestedModel} and briefly stating what your store can confirm.`
      : `${transcriptText ? `Previous call transcript:\n${transcriptText}\n\n` : ''}Caller just said: "${latestMessage || 'Hello, can you confirm availability?'}"\n\nRespond naturally on behalf of ${ctx.targetFactoryName}.`;

    const interaction = await getAi().interactions.create({
      model: TEXT_MODEL,
      input: promptInput,
      system_instruction: buildAgentInstruction(ctx),
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const reply = (interaction.output_text || '').trim();
    if (!reply) {
      res.status(502).json({ error: 'The calling agent returned an empty response.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    console.error('Calling agent turn error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/calling-agent/tts', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured in your hosting environment variables.' });
      return;
    }

    const text = cleanText(req.body?.text, 700);
    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const language = cleanLanguage(req.body?.language);
    const requestedVoice = cleanText(req.body?.voice, 24);
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';

    const interaction = await getAudioAi().interactions.create({
      model: TTS_MODEL,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: `Warm, clear, calm industrial operations representative speaking ${LANGUAGES[language].label.split(' (')[0]} on a phone call`,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: LANGUAGES[language].ttsCode,
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'No audio returned by speech model.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    console.error('Calling agent TTS error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/calling-agent/summary', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured in your hosting environment variables.' });
      return;
    }

    const ctx = validateContext(req.body?.context);
    if (!ctx) {
      res.status(400).json({ error: 'Invalid call context.' });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-24) : [];
    const transcript = rawHistory
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return '';
        const r = item as Record<string, unknown>;
        const role = r.role === 'agent' ? `${ctx.targetFactoryName} Agent` : ctx.callerFactoryName;
        const text = cleanText(r.text, 600);
        return text ? `${role}: ${text}` : '';
      })
      .filter(Boolean)
      .join('\n');

    if (!transcript) {
      res.status(400).json({ error: 'Call transcript is empty.' });
      return;
    }

    const interaction = await getAi().interactions.create({
      model: TEXT_MODEL,
      input: `Summarize this SpareLink AI factory coordination call concisely based strictly on the transcript:\n\n${transcript}`,
      system_instruction:
        'Extract an accurate, factual call summary for the factory operations log. Do not invent facts not mentioned in the transcript. The transcript may be in English, Hindi or Marathi: always write the summary in English, keeping part numbers exactly as spoken.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            availabilityStatus: {
              type: 'string',
              description: 'Short status such as Confirmed In Stock, Variant Check Needed, or Follow-Up Required.',
            },
            confirmedModel: {
              type: 'string',
              description: 'Part model code discussed on the call.',
            },
            estimatedPickup: {
              type: 'string',
              description: 'Pickup/dispatch timing mentioned, or To be confirmed.',
            },
            keyPoints: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 3 concise factual bullet takeaways.',
            },
            recommendedAction: {
              type: 'string',
              description: 'Single clear next step for SpareLink operations.',
            },
          },
          required: [
            'availabilityStatus',
            'confirmedModel',
            'estimatedPickup',
            'keyPoints',
            'recommendedAction',
          ],
        },
      },
    });

    const rawJson = interaction.output_text?.trim() || '{}';
    const summary = JSON.parse(rawJson);
    res.json({ summary });
  } catch (err) {
    console.error('Calling agent summary error:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

registerFeatureRoutes(app, { getAi, model: TEXT_MODEL, mapGeminiError });
registerMailRoutes(app);
registerCloudRoutes(app);

// JSON error handler (oversized image uploads, malformed JSON, anything unexpected)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Images are too large. Try fewer or smaller photos.' });
    return;
  }
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed request body.' });
    return;
  }
  console.error('Unhandled server error:', err);
  res.status(e?.status || 500).json({ error: 'Unexpected server error.' });
});

export default app;
