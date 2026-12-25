import type { SupabaseStore } from './supabaseStore';

/**
 * Handle to the shared database for code outside React (documents, emails).
 * Everything here quietly does nothing in local mode.
 */
let store: SupabaseStore | null = null;

export const setCloudStore = (s: SupabaseStore | null) => {
  store = s;
};
export const isCloud = () => store !== null;

const EMAIL_KEY = (id: string) => `sparelink_email_${id}`;

/** The email a business typed in this browser (the shared tables never hold emails). */
export const getLocalEmail = (id: string): string | undefined => {
  try {
    return localStorage.getItem(EMAIL_KEY(id)) || undefined;
  } catch {
    return undefined;
  }
};

export async function saveFactoryEmail(factoryId: string, email: string): Promise<void> {
  try {
    if (email) localStorage.setItem(EMAIL_KEY(factoryId), email);
    else localStorage.removeItem(EMAIL_KEY(factoryId));
  } catch {
    /* ignore */
  }
  if (!store) return;
  try {
    await fetch('/api/factory/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ factoryId, email }),
    });
  } catch {
    /* alerts just will not reach this address until it is saved again */
  }
}

/** Returns false if the document could not be stored in the cloud. */
export async function saveDocumentToCloud(factoryId: string, docDataUrl: string): Promise<boolean> {
  if (!store) return true;
  try {
    await store.saveDocument(factoryId, docDataUrl);
    return true;
  } catch {
    return false;
  }
}

export async function removeFactoryFromCloud(factoryId: string): Promise<void> {
  try {
    localStorage.removeItem(EMAIL_KEY(factoryId));
  } catch {
    /* ignore */
  }
  if (!store) return;
  await store.deleteDocument(factoryId).catch(() => undefined);
  await fetch('/api/factory/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ factoryId, email: '' }),
  }).catch(() => undefined);
}
