/** POST JSON and return the parsed body, throwing a readable Error on any failure. */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Network error. Check your connection and try again.');
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON answer, typically a platform error page (timeout, payload too large)
  }
  const obj = (data && typeof data === 'object' ? data : {}) as { error?: string };

  if (!res.ok) {
    if (obj.error) throw new Error(obj.error);
    if (res.status === 413) throw new Error('Images are too large. Try fewer or smaller photos.');
    if (res.status === 504) throw new Error('The AI took too long to respond. Please try again.');
    throw new Error(`Request failed (${res.status}).`);
  }
  return data as T;
}
