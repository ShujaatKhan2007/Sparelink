import type { Express, Request, Response } from 'express';
import { cloudServerConfigured, getFactoryEmail } from './cloud.ts';

// Email alerts through Brevo's REST API (free plan: 300 emails/day, no card needed).
// https://developers.brevo.com/reference/sendtransacemail
//
// Required env vars: BREVO_API_KEY, MAIL_FROM (a sender address verified in Brevo).
// Optional: MAIL_FROM_NAME (default "SpareLink AI"), APP_URL (link shown in the emails).

export const mailConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);

const EVENTS = ['new_request', 'offer_received', 'deal_confirmed', 'handed_over', 'verification', 'approval_needed', 'test'] as const;
type MailEvent = (typeof EVENTS)[number];

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '');

interface Mail {
  subject: string;
  heading: string;
  lines: string[];
  cta: string;
  urgent?: boolean;
}

// Messages are built here, on the server, from a few short fields. The endpoint cannot be used
// to send arbitrary text, and no phone numbers or contact details are ever included.
function buildMail(event: MailEvent, d: Record<string, string>): Mail | null {
  const part = d.part || 'a spare part';
  const model = d.model ? ` (${d.model})` : '';
  switch (event) {
    case 'new_request': {
      const stopped = d.urgency === 'line_stopped';
      const today = d.urgency === 'today';
      return {
        subject: `${stopped ? 'LINE STOPPED: ' : today ? 'URGENT: ' : ''}A factory needs ${part}`,
        heading: stopped ? 'A production line is stopped and needs your part' : 'New spare-part request near you',
        lines: [
          `A business in ${d.area || 'your industrial area'} needs ${part}${model}${d.dims ? `, ${d.dims}` : ''}.`,
          stopped
            ? 'Their line is stopped right now, so a quick reply restarts production sooner.'
            : today
              ? 'They need it today.'
              : 'If you have it in stock, you can offer it.',
          'Their identity stays private until a deal is confirmed.',
        ],
        cta: 'Open Incoming Broadcasts to respond',
        urgent: stopped,
      };
    }
    case 'offer_received':
      return {
        subject: `Offer received for ${part}`,
        heading: 'A supplier has your part',
        lines: [
          `${d.supplier || 'A nearby business'} has offered${d.model ? ` ${d.model}` : ' a matching part'} for your request for ${part}.`,
          'Compare it with AI, then confirm the deal to get your gate-pass QR code.',
        ],
        cta: 'Review the offer',
      };
    case 'deal_confirmed':
      return {
        subject: `Deal confirmed: ${part}`,
        heading: 'Deal confirmed. Prepare the part for pickup',
        lines: [
          `${d.buyer || 'The buyer'} confirmed the deal for ${part}${model}.`,
          d.pickup ? `Collector: ${d.pickup}${d.vehicle ? ` (vehicle ${d.vehicle})` : ''}.` : 'The collector will show a QR code.',
          'Scan their QR code in SpareLink before handing the part over.',
        ],
        cta: 'Open Scan & verify',
      };
    case 'handed_over':
      return {
        subject: `Part handed over: ${part}`,
        heading: 'Your part has been released',
        lines: [`${d.supplier || 'The supplier'} verified your QR code and released ${part}${model}.`, 'Please rate the supplier so others can trust the network.'],
        cta: 'Rate the supplier',
      };
    case 'verification': {
      const ok = d.decision === 'approved';
      return {
        subject: ok ? 'Your business is verified on SpareLink AI' : 'Your SpareLink AI document needs attention',
        heading: ok ? 'You are verified' : 'Your document was not approved',
        lines: ok
          ? ['The SpareLink authority approved your document. You can now send and answer requests.']
          : ['The SpareLink authority could not approve your document.', d.note ? `Reason: ${d.note}` : '', 'You can upload a corrected document and submit it again.'].filter(Boolean),
        cta: ok ? 'Open SpareLink AI' : 'Resubmit your document',
      };
    }
    case 'approval_needed':
      return {
        subject: `Approval needed: ${part}`,
        heading: 'A purchase is waiting for your approval',
        lines: [
          `${d.supplier || 'A supplier'} has ${part}${model}${d.price ? ` for ${d.price}` : ''}, which is above your emergency limit.`,
          d.urgency === 'line_stopped' ? 'The production line is stopped, so a quick decision saves money every hour.' : '',
          'Open Approvals to pay in full now, pay an advance, or pay at the end.',
        ].filter(Boolean),
        cta: 'Open Approvals',
        urgent: d.urgency === 'line_stopped',
      };
    case 'test':
      return {
        subject: 'SpareLink AI test email',
        heading: 'Email alerts are working',
        lines: ['This is a test message from SpareLink AI. You will receive an email like this when a request, offer or handover needs your attention.'],
        cta: 'Open SpareLink AI',
      };
    default:
      return null;
  }
}

function render(mail: Mail, appUrl: string) {
  const color = mail.urgent ? '#dc2626' : '#0891b2';
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<tr><td style="background:#0b1220;color:#fff;padding:16px 22px;font-size:16px;font-weight:bold">SpareLink <span style="color:#38bdf8">AI</span></td></tr>
<tr><td style="padding:22px">
<h1 style="margin:0 0 12px;font-size:19px;color:${color}">${esc(mail.heading)}</h1>
${mail.lines.map((l) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.55;color:#0f172a">${esc(l)}</p>`).join('')}
<p style="margin:18px 0 6px"><a href="${esc(appUrl)}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 18px;border-radius:8px">${esc(mail.cta)}</a></p>
</td></tr>
<tr><td style="padding:14px 22px;background:#f8fafc;font-size:11px;color:#64748b">You receive this because your business is registered on SpareLink AI. This is a prototype; no contact details are shared between businesses.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${mail.heading}\n\n${mail.lines.join('\n')}\n\n${mail.cta}: ${appUrl}\n`;
  return { html, text };
}

// Best-effort abuse limits (per server instance): 20 sends / 10 min per IP, 250 / day overall.
const ipHits = new Map<string, number[]>();
let dayKey = '';
let dayCount = 0;

function allowed(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 20) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayKey) {
    dayKey = today;
    dayCount = 0;
  }
  if (dayCount >= 250) return false;
  hits.push(now);
  ipHits.set(ip, hits);
  dayCount += 1;
  return true;
}

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

export function registerMailRoutes(app: Express): void {
  app.post('/api/notify/email', async (req: Request, res: Response) => {
    if (!mailConfigured()) {
      res.status(503).json({ error: 'Email alerts are not configured. Set BREVO_API_KEY and MAIL_FROM.' });
      return;
    }
    const event = clip(req.body?.event, 24) as MailEvent;
    let to = clip(req.body?.to, 120).toLowerCase();
    const toFactoryId = clip(req.body?.toFactoryId, 80);
    // With the shared database, recipients are looked up here by business id, so the browser never
    // needs (or can choose) another business's address. A typed address is only used for the test email.
    if (cloudServerConfigured() && event !== 'test') {
      to = toFactoryId ? ((await getFactoryEmail(toFactoryId)) || '') : '';
      if (!to) {
        res.json({ ok: true, skipped: true }); // that business has no email on file
        return;
      }
    }
    if (!EVENTS.includes(event) || !EMAIL_RE.test(to)) {
      res.status(400).json({ error: 'A valid event and recipient email are required.' });
      return;
    }
    if (!allowed(req.ip || 'unknown')) {
      res.status(429).json({ error: 'Too many email alerts right now. Please try again later.' });
      return;
    }
    const raw = (req.body?.data && typeof req.body.data === 'object' ? req.body.data : {}) as Record<string, unknown>;
    const d: Record<string, string> = {};
    for (const k of ['part', 'model', 'dims', 'area', 'urgency', 'supplier', 'buyer', 'pickup', 'vehicle', 'decision', 'note', 'price']) {
      d[k] = clip(raw[k], k === 'note' ? 300 : 90);
    }
    const mail = buildMail(event, d);
    if (!mail) {
      res.status(400).json({ error: 'Unknown event.' });
      return;
    }
    const appUrl = process.env.APP_URL || (req.headers.origin as string) || `${req.protocol}://${req.get('host')}`;
    const { html, text } = render(mail, appUrl);

    try {
      const r = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY as string, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: process.env.MAIL_FROM_NAME || 'SpareLink AI', email: process.env.MAIL_FROM },
          to: [{ email: to }],
          subject: mail.subject,
          htmlContent: html,
          textContent: text,
        }),
      });
      if (!r.ok) {
        const detail = ((await r.json().catch(() => ({}))) as { message?: string }).message || '';
        console.error('Brevo send failed', r.status, detail);
        const msg =
          r.status === 401
            ? 'The email API key was rejected. Check BREVO_API_KEY.'
            : /sender/i.test(detail)
              ? 'The sender address is not verified in Brevo. Check MAIL_FROM.'
              : 'The email service could not send this message.';
        res.status(502).json({ error: msg });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Brevo request error', err);
      res.status(502).json({ error: 'Could not reach the email service.' });
    }
  });
}
