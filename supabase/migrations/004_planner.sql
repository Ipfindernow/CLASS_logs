-- Tests, events, homework and notes. Additive and safe to re-run.
create table if not exists public.planner_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('test','homework','event')),
  title text not null check (char_length(title) between 1 and 120),
  subject_id uuid references public.subjects(id) on delete set null,
  description text not null default '',
  due_date date not null,
  remind_days integer check (remind_days between 0 and 60),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '',
  category text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['planner_items','notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
