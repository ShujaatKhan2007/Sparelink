import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState } from '../types';
import { setCloudStore, getLocalEmail } from './cloudApi';
import { applySnapshot, keysOf, Row, sameMap, Snapshot, Table, TABLES, toSnapshot } from './rows';
import { SupabaseStore } from './supabaseStore';

export type CloudStatus = 'local' | 'connecting' | 'online' | 'offline';

const POLL_MS = 3000;

/**
 * Keeps the shared part of the state in Supabase.
 * - No Supabase configured  -> status 'local', the app behaves exactly as before.
 * - First device            -> seeds the empty database with the demo data.
 * - Every other device      -> adopts what is in the database, then stays in sync (realtime + 3 s polling).
 */
export function useCloudSync(state: AppState, setState: React.Dispatch<React.SetStateAction<AppState>>) {
  const [status, setStatus] = useState<CloudStatus>('connecting');
  const [ready, setReady] = useState(false);

  const storeRef = useRef<SupabaseStore | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastRef = useRef<Map<string, string>>(new Map()); // what the database is known to hold
  const busyRef = useRef(false);
  const dirtyRef = useRef(false);

  const localDiff = useCallback(() => {
    const snap = toSnapshot(stateRef.current);
    const mine = keysOf(snap);
    const upserts: Partial<Record<Table, Row[]>> = {};
    const deletes: Partial<Record<Table, string[]>> = {};
    let n = 0;
    for (const t of TABLES) {
      for (const r of snap[t]) {
        const k = `${t}:${r.id}`;
        if (lastRef.current.get(k) !== mine.get(k)) {
          (upserts[t] ??= []).push(r);
          n++;
        }
      }
    }
    for (const k of lastRef.current.keys()) {
      if (!mine.has(k)) {
        const i = k.indexOf(':');
        const t = k.slice(0, i) as Table;
        (deletes[t] ??= []).push(k.slice(i + 1));
        n++;
      }
    }
    return { upserts, deletes, n, mine };
  }, []);

  const adopt = useCallback(
    (snap: Snapshot) => {
      lastRef.current = keysOf(snap);
      setState((prev) => applySnapshot(prev, snap, getLocalEmail));
    },
    [setState],
  );

  const flush = useCallback(async () => {
    const store = storeRef.current;
    if (!store || busyRef.current) {
      dirtyRef.current = true;
      return;
    }
    busyRef.current = true;
    try {
      const d = localDiff();
      if (d.n > 0) {
        await store.apply({ upserts: d.upserts, deletes: d.deletes });
        for (const t of TABLES) for (const r of d.upserts[t] ?? []) lastRef.current.set(`${t}:${r.id}`, d.mine.get(`${t}:${r.id}`)!);
        for (const t of TABLES) for (const id of d.deletes[t] ?? []) lastRef.current.delete(`${t}:${id}`);
      }
      setStatus('online');
    } catch {
      setStatus('offline');
    } finally {
      busyRef.current = false;
      if (dirtyRef.current) {
        dirtyRef.current = false;
        if (localDiff().n > 0) void flush();
      }
    }
  }, [localDiff]);

  const pull = useCallback(async () => {
    const store = storeRef.current;
    if (!store || busyRef.current) return;
    if (localDiff().n > 0) return; // our own change is waiting to go out first
    busyRef.current = true;
    try {
      const snap = await store.fetchAll();
      if (snap.factories.length === 0 && lastRef.current.size > 0) {
        // Database was wiped (reset.sql): publish what this browser holds again.
        lastRef.current = new Map();
        dirtyRef.current = true;
        return;
      }
      if (!sameMap(keysOf(snap), lastRef.current)) {
        // A change may have been made while we were fetching; do not overwrite it.
        if (localDiff().n === 0) adopt(snap);
      }
      setStatus('online');
    } catch {
      setStatus('offline');
    } finally {
      busyRef.current = false;
    }
  }, [adopt, localDiff]);

  // Start-up
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        const cfg = await fetch('/api/cloud/config').then((r) => (r.ok ? r.json() : { enabled: false }));
        if (cancelled) return;
        if (!cfg?.enabled) {
          setStatus('local');
          setReady(true);
          return;
        }
        const store = new SupabaseStore({ url: cfg.url, anonKey: cfg.anonKey });
        const remote = await store.fetchAll();
        if (cancelled) return;
        storeRef.current = store;
        setCloudStore(store);
        if (remote.factories.length === 0) {
          // First device ever: publish the demo data (factories last = "seeded" marker).
          lastRef.current = new Map();
          busyRef.current = true;
          try {
            const d = localDiff();
            await store.apply({ upserts: d.upserts, deletes: {} });
            lastRef.current = d.mine;
          } finally {
            busyRef.current = false;
          }
        } else {
          adopt(remote);
        }
        setStatus('online');
        setReady(true);
        unsub = store.subscribe(() => {
          clearTimeout(debounce);
          debounce = setTimeout(() => void pull(), 300);
        });
        timer = setInterval(() => {
          void flush().then(() => pull());
        }, POLL_MS);
      } catch {
        // Could not reach the database: keep working on local data and retry nothing silently wrong.
        if (!cancelled) {
          setStatus('offline');
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
      if (timer) clearInterval(timer);
      clearTimeout(debounce);
      setCloudStore(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push local edits soon after they happen.
  useEffect(() => {
    if (storeRef.current) void flush();
  }, [state.factories, state.requests, state.gatePasses, state.ratings, state.notifications, state.callLogs, flush]);

  return { status, ready };
}
