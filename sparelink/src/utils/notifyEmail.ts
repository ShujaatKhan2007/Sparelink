export type EmailEvent = 'new_request' | 'offer_received' | 'deal_confirmed' | 'handed_over' | 'verification' | 'test';

/**
 * Asks the server to email an alert. Fire-and-forget: it never blocks or breaks the app flow,
 * and does nothing for businesses that have no email on file.
 */
export async function sendEmailAlert(
  event: EmailEvent,
  to: string | undefined,
  data: Record<string, string | undefined> = {},
): Promise<{ ok: boolean; error?: string }> {
  if (!to) return { ok: false, error: 'No email address' };
  try {
    const res = await fetch('/api/notify/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, to, data }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: body.error || 'Email could not be sent' };
  } catch {
    return { ok: false, error: 'Could not reach the server' };
  }
}

export const isEmail = (v: string) => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v.trim());
