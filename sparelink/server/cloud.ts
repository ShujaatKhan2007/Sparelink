import type { Express, Request, Response } from 'express';
import { authorityFromRequest } from './features.ts';

// Supabase (Postgres) is the shared database. Three environment variables, all server side:
//   SUPABASE_URL                e.g. https://abcd1234.supabase.co
//   SUPABASE_ANON_KEY           public "anon" key. The browser uses it for the shared tables (it is designed for that).
//   SUPABASE_SERVICE_ROLE_KEY   SECRET. Only this server uses it, for private data (emails and legal documents).
// Without them the app runs in local mode (data stays in each browser), exactly as before.

const url = () => (process.env.SUPABASE_URL || '').replace(/\/+$/, '');

export const cloudClientConfigured = () => Boolean(url() && process.env.SUPABASE_ANON_KEY);
export const cloudServerConfigured = () => Boolean(url() && process.env.SUPABASE_SERVICE_ROLE_KEY);

async function rest(path: string, init: RequestInit = {}): Promise<globalThis.Response> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  return fetch(`${url()}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

const enc = encodeURIComponent;
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Private lookup used when sending alerts: a business's email never reaches other browsers. */
export async function getFactoryEmail(factoryId: string): Promise<string | null> {
  if (!cloudServerConfigured() || !factoryId) return null;
  const r = await rest(`factory_private?factory_id=eq.${enc(factoryId)}&select=email`);
  if (!r.ok) return null;
  const rows = (await r.json()) as Array<{ email?: string }>;
  return rows[0]?.email || null;
}

export function registerCloudRoutes(app: Express): void {
  // The browser asks which database to use. The anon key is public by design.
  app.get('/api/cloud/config', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    if (!cloudClientConfigured()) {
      res.json({ enabled: false });
      return;
    }
    res.json({ enabled: true, url: url(), anonKey: process.env.SUPABASE_ANON_KEY });
  });

  // A business saves (or clears) its alert email. Stored privately, never in the shared tables.
  app.post('/api/factory/email', async (req: Request, res: Response) => {
    if (!cloudServerConfigured()) {
      res.status(503).json({ error: 'Cloud storage is not configured.' });
      return;
    }
    const factoryId = clip(req.body?.factoryId, 80);
    const email = clip(req.body?.email, 120).toLowerCase();
    if (!factoryId || (email && !EMAIL_RE.test(email))) {
      res.status(400).json({ error: 'A factory and a valid email are required.' });
      return;
    }
    try {
      const r = email
        ? await rest('factory_private?on_conflict=factory_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify([{ factory_id: factoryId, email }]),
          })
        : await rest(`factory_private?factory_id=eq.${enc(factoryId)}`, { method: 'DELETE' });
      if (!r.ok) throw new Error(`status ${r.status}`);
      res.json({ ok: true });
    } catch (err) {
      console.error('factory email save failed', err);
      res.status(502).json({ error: 'Could not save the email right now.' });
    }
  });

  // The authority reads a legal document. Documents are never readable with the public anon key.
  app.post('/api/authority/document', async (req: Request, res: Response) => {
    if (!authorityFromRequest(req).ok) {
      res.status(401).json({ error: 'Authority session expired. Please log in again.' });
      return;
    }
    if (!cloudServerConfigured()) {
      res.status(503).json({ error: 'Cloud storage is not configured.' });
      return;
    }
    const factoryId = clip(req.body?.factoryId, 80);
    try {
      const r = await rest(`factory_documents?factory_id=eq.${enc(factoryId)}&select=data`);
      if (!r.ok) throw new Error(`status ${r.status}`);
      const rows = (await r.json()) as Array<{ data?: { docDataUrl?: string } }>;
      const docDataUrl = rows[0]?.data?.docDataUrl;
      if (!docDataUrl) {
        res.status(404).json({ error: 'No document found for this factory.' });
        return;
      }
      res.json({ docDataUrl });
    } catch (err) {
      console.error('document read failed', err);
      res.status(502).json({ error: 'Could not load the document right now.' });
    }
  });
}
