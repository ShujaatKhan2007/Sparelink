// Keyless geocoding for factory locations.
// 1) Known Nagpur industrial areas resolve instantly from a built-in table.
// 2) Anything else is looked up on OpenStreetMap Nominatim (free, no API key),
//    cached in localStorage, and sent one request at a time (policy: max 1/sec).
// 3) If that fails, the point falls back near Nagpur's centre so the factory still shows.

export interface LatLng {
  lat: number;
  lng: number;
}

export const NAGPUR_CENTER: LatLng = { lat: 21.1458, lng: 79.0882 };

// Approximate centres of the industrial areas (OpenStreetMap / public data).
const KNOWN_AREAS: Array<{ match: RegExp; pos: LatLng }> = [
  { match: /hingna/i, pos: { lat: 21.1, lng: 78.99 } },
  { match: /butibori/i, pos: { lat: 20.95, lng: 78.97 } },
  { match: /kalmeshwar/i, pos: { lat: 21.23, lng: 78.92 } },
  { match: /mihan/i, pos: { lat: 21.0, lng: 79.03 } },
  { match: /bhandara\s*road/i, pos: { lat: 21.1, lng: 79.12 } },
  { match: /\bkatol\b/i, pos: { lat: 21.27, lng: 78.58 } },
  { match: /\bumred\b/i, pos: { lat: 20.85, lng: 79.33 } },
  { match: /\bkamptee\b/i, pos: { lat: 21.23, lng: 79.2 } },
];

const CACHE_KEY = 'sparelink-geocode-cache-v1';

function readCache(): Record<string, LatLng> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, LatLng>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: caching is optional */
  }
}

export function lookupKnownArea(query: string): LatLng | null {
  for (const a of KNOWN_AREAS) if (a.match.test(query)) return a.pos;
  return null;
}

// Serialise network lookups so we never exceed 1 request/second.
let queue: Promise<unknown> = Promise.resolve();

async function nominatim(query: string): Promise<LatLng | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ lat: string; lon: string }>;
  if (!rows[0]) return null;
  return { lat: parseFloat(rows[0].lat), lng: parseFloat(rows[0].lon) };
}

export function geocode(query: string): Promise<LatLng | null> {
  const known = lookupKnownArea(query);
  if (known) return Promise.resolve(known);

  const key = query.trim().toLowerCase();
  const cache = readCache();
  if (cache[key]) return Promise.resolve(cache[key]);

  const job = queue.then(async () => {
    try {
      const pos = await nominatim(query);
      if (pos) {
        const c = readCache();
        c[key] = pos;
        writeCache(c);
      }
      await new Promise((r) => setTimeout(r, 1100));
      return pos;
    } catch {
      return null;
    }
  });
  queue = job;
  return job;
}

// Stable small offset so two factories in the same area don't sit on one pixel.
export function jitter(id: string, pos: LatLng): LatLng {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const dx = (((h & 0xff) / 255) - 0.5) * 0.012;
  const dy = ((((h >> 8) & 0xff) / 255) - 0.5) * 0.012;
  return { lat: pos.lat + dy, lng: pos.lng + dx };
}
