import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { emptySnapshot, Row, Snapshot, Table, TABLES } from './rows';

export interface CloudConfig {
  url: string;
  anonKey: string;
}

/** Thin wrapper over the Supabase client: read everything, write changes, hear about changes. */
export class SupabaseStore {
  private client: SupabaseClient;

  constructor(cfg: CloudConfig) {
    this.client = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async fetchAll(): Promise<Snapshot> {
    const snap = emptySnapshot();
    const results = await Promise.all(
      TABLES.map(async (t) => {
        const { data, error } = await this.client.from(t).select('id,data,created_ms,parent');
        if (error) throw new Error(`${t}: ${error.message}`);
        return [t, (data ?? []) as Row[]] as const;
      }),
    );
    for (const [t, rows] of results) snap[t as Table] = rows.map((r) => ({ ...r, created_ms: Number(r.created_ms) }));
    return snap;
  }

  async apply(changes: { upserts: Partial<Record<Table, Row[]>>; deletes: Partial<Record<Table, string[]>> }): Promise<void> {
    // Deletes first, then upserts; factories last so "factories exist" also means "seeding finished".
    const order = [...TABLES.filter((t) => t !== 'factories'), 'factories' as const];
    for (const t of order) {
      const ids = changes.deletes[t];
      if (ids?.length) {
        const { error } = await this.client.from(t).delete().in('id', ids);
        if (error) throw new Error(`${t}: ${error.message}`);
      }
    }
    for (const t of order) {
      const rows = changes.upserts[t];
      if (rows?.length) {
        const { error } = await this.client.from(t).upsert(rows, { onConflict: 'id' });
        if (error) throw new Error(`${t}: ${error.message}`);
      }
    }
  }

  /** The legal document goes into a table the public key can write but never read. */
  async saveDocument(factoryId: string, docDataUrl: string): Promise<void> {
    const { error } = await this.client
      .from('factory_documents')
      .upsert([{ factory_id: factoryId, data: { docDataUrl } }], { onConflict: 'factory_id' });
    if (error) throw new Error(error.message);
  }

  async deleteDocument(factoryId: string): Promise<void> {
    await this.client.from('factory_documents').delete().eq('factory_id', factoryId);
  }

  /** Instant refresh when realtime is enabled. Polling covers the case where it is not. */
  subscribe(onChange: () => void): () => void {
    try {
      const channel = this.client
        .channel('sparelink-shared')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => onChange())
        .subscribe();
      return () => {
        void this.client.removeChannel(channel);
      };
    } catch {
      return () => undefined;
    }
  }
}
