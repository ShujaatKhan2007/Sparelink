import { AppState, Factory, GatePass, SparePartRequest } from '../types';

/**
 * The shared part of the app state, flattened into database rows.
 * Everything else (which tab you are on, drafts, AI caches, photos) stays in the browser.
 */
export const TABLES = ['factories', 'requests', 'responses', 'gate_passes', 'ratings', 'notifications', 'call_logs'] as const;
export type Table = (typeof TABLES)[number];

export interface Row {
  id: string;
  data: Record<string, unknown>;
  created_ms: number;
  parent: string | null;
}
export type Snapshot = Record<Table, Row[]>;

export const emptySnapshot = (): Snapshot => ({
  factories: [],
  requests: [],
  responses: [],
  gate_passes: [],
  ratings: [],
  notifications: [],
  call_logs: [],
});

/** Stable JSON (sorted keys) so Postgres' jsonb key reordering never looks like a change. */
export function canon(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.keys(val as object)
          .sort()
          .reduce<Record<string, unknown>>((acc, key) => {
            acc[key] = (val as Record<string, unknown>)[key];
            return acc;
          }, {})
      : val,
  );
}

/** Timestamp embedded in ids such as resp-1766400000000 or n-1766400000000-s (0 when none). */
export const tsFromId = (id: string): number => {
  const big = id.match(/\d{9,}/);
  if (big) return Number(big[0]);
  const any = id.match(/\d+/);
  return any ? Number(any[0]) : 0;
};

/** Heavy or private fields are kept out of the shared tables. */
function publicFactory(f: Factory): Record<string, unknown> {
  const { email: _email, verification, ...rest } = f;
  void _email;
  if (!verification) return rest;
  const { docDataUrl: _doc, ...v } = verification;
  void _doc;
  return { ...rest, verification: v };
}

export function toSnapshot(state: Pick<AppState, 'factories' | 'requests' | 'gatePasses' | 'ratings' | 'notifications' | 'callLogs'>): Snapshot {
  const snap = emptySnapshot();
  for (const f of state.factories) {
    snap.factories.push({ id: f.id, data: publicFactory(f), created_ms: f.verification?.submittedAt ?? 0, parent: null });
  }
  for (const r of state.requests) {
    const { responses, ...req } = r;
    snap.requests.push({ id: r.id, data: req, created_ms: r.createdAtMs ?? tsFromId(r.id), parent: r.requesterId });
    for (const resp of responses) {
      snap.responses.push({ id: resp.id, data: resp as unknown as Record<string, unknown>, created_ms: tsFromId(resp.id), parent: r.id });
    }
  }
  for (const g of state.gatePasses) snap.gate_passes.push({ id: g.id, data: g as unknown as Record<string, unknown>, created_ms: g.issuedAt, parent: g.reqId });
  for (const r of state.ratings) snap.ratings.push({ id: r.id, data: r as unknown as Record<string, unknown>, created_ms: r.createdAt, parent: r.factoryId });
  for (const n of state.notifications) snap.notifications.push({ id: n.id, data: n as unknown as Record<string, unknown>, created_ms: tsFromId(n.id), parent: n.factoryId ?? null });
  for (const c of state.callLogs) snap.call_logs.push({ id: c.id, data: c as unknown as Record<string, unknown>, created_ms: tsFromId(c.id), parent: c.callerFactoryId });
  return snap;
}

/** "table:id" -> canonical JSON of the row, used to diff local against remote. */
export function keysOf(snap: Snapshot): Map<string, string> {
  const m = new Map<string, string>();
  for (const t of TABLES) for (const r of snap[t]) m.set(`${t}:${r.id}`, canon([r.data, r.created_ms, r.parent]));
  return m;
}

export const sameMap = (a: Map<string, string>, b: Map<string, string>) => {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
};

const byIdDesc = (a: Row, b: Row) => (b.created_ms !== a.created_ms ? b.created_ms - a.created_ms : b.id.localeCompare(a.id));
const byIdAsc = (a: Row, b: Row) => (a.created_ms !== b.created_ms ? a.created_ms - b.created_ms : a.id.localeCompare(b.id));

/** Builds the shared part of the state from database rows. */
export function applySnapshot(
  prev: AppState,
  snap: Snapshot,
  localEmail: (factoryId: string) => string | undefined,
): AppState {
  const prevById = new Map(prev.factories.map((f) => [f.id, f]));
  const factories = [...snap.factories].sort(byIdAsc).map((r) => {
    const f = r.data as unknown as Factory;
    const old = prevById.get(f.id);
    const email = localEmail(f.id) ?? old?.email;
    let next: Factory = email ? { ...f, email } : f;
    // Keep the document preview this browser already holds (the shared row never contains it).
    if (old?.verification?.docDataUrl && next.verification && old.verification.docName === next.verification.docName) {
      next = { ...next, verification: { ...next.verification, docDataUrl: old.verification.docDataUrl } };
    }
    return next;
  });

  const respByReq = new Map<string, Row[]>();
  for (const r of snap.responses) {
    const list = respByReq.get(r.parent ?? '') ?? [];
    list.push(r);
    respByReq.set(r.parent ?? '', list);
  }
  const requests = [...snap.requests].sort(byIdDesc).map((r) => ({
    ...(r.data as unknown as Omit<SparePartRequest, 'responses'>),
    responses: (respByReq.get(r.id) ?? []).sort(byIdDesc).map((x) => x.data as unknown as SparePartRequest['responses'][number]),
  })) as SparePartRequest[];

  const list = <T,>(rows: Row[]) => [...rows].sort(byIdDesc).map((r) => r.data as unknown as T);
  const next: AppState = {
    ...prev,
    factories,
    requests,
    gatePasses: list<GatePass>(snap.gate_passes),
    ratings: list(snap.ratings),
    notifications: list(snap.notifications),
    callLogs: list(snap.call_logs),
  };

  // The business you were using may have been unregistered on another device.
  if (!factories.some((f) => f.id === next.currentFactoryId)) {
    next.currentFactoryId = factories[0]?.id ?? '';
    if (next.view === 'workspace' && factories.length === 0) {
      next.view = 'auth';
      next.authMode = 'register';
    }
  }
  return next;
}
