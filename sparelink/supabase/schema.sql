-- SpareLink AI · Supabase schema
-- Run once: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again.

-- Shared tables. Each row is one record; "data" holds the full JSON of the record.
do $$
declare t text;
begin
  foreach t in array array['factories','requests','responses','gate_passes','ratings','notifications','call_logs']
  loop
    execute format($f$
      create table if not exists public.%I (
        id         text primary key,
        data       jsonb  not null,
        created_ms bigint not null default 0,
        parent     text,
        updated_at timestamptz not null default now()
      )$f$, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "prototype_all" on public.%I', t);
    -- PROTOTYPE LEVEL ACCESS: anyone with the public key can read and write these tables.
    -- Before real use, replace with Supabase Auth based policies.
    execute format('create policy "prototype_all" on public.%I for all to anon using (true) with check (true)', t);
    execute format('create index if not exists %I on public.%I (parent)', t || '_parent_idx', t);
  end loop;
end $$;

-- Legal documents: the public key may WRITE them but can never READ them back.
-- Only the SpareLink server (service role key) reads them, and only for a logged-in authority.
create table if not exists public.factory_documents (
  factory_id text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.factory_documents enable row level security;
drop policy if exists "docs_insert" on public.factory_documents;
drop policy if exists "docs_update" on public.factory_documents;
drop policy if exists "docs_delete" on public.factory_documents;
create policy "docs_insert" on public.factory_documents for insert to anon with check (true);
create policy "docs_update" on public.factory_documents for update to anon using (true) with check (true);
create policy "docs_delete" on public.factory_documents for delete to anon using (true);

-- Alert emails: no public access at all. Only the server (service role key) reads and writes.
create table if not exists public.factory_private (
  factory_id text primary key,
  email      text not null,
  updated_at timestamptz not null default now()
);
alter table public.factory_private enable row level security;

-- Realtime: lets open browsers refresh instantly (the app also polls every 3 s, so it works without this).
do $$
declare t text;
begin
  foreach t in array array['factories','requests','responses','gate_passes','ratings','notifications','call_logs']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
