-- Additive only: existing photos become 'normal'. Safe to run again.
alter table public.lesson_images add column if not exists category text not null default 'normal'
  check (category in ('sketch','normal','homework'));

create table if not exists public.scan_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, subject_id uuid not null, lesson_id uuid not null,
  token_hash text not null unique, device_hash text,
  status text not null default 'waiting' check (status in ('waiting','connected','uploading','done','cancelled')),
  uploaded integer not null default 0, total integer not null default 0, base_order integer,
  expires_at timestamptz not null,
  foreign key (lesson_id, subject_id, user_id)
    references public.lessons (id, subject_id, user_id) on delete cascade
);
alter table public.scan_sessions enable row level security;
-- Owners may only read. All writes go through the Edge Function.
revoke all on public.scan_sessions from anon, authenticated;
grant select on public.scan_sessions to authenticated;
grant all on public.scan_sessions to service_role;
grant select, insert on public.lesson_images to service_role;
-- update is needed because adding a photo triggers a "last updated" change
grant select, update on public.lessons, public.subjects to service_role;
drop policy if exists "read own scans" on public.scan_sessions;
create policy "read own scans" on public.scan_sessions for select to authenticated using (user_id = (select auth.uid()));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists
    (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'scan_sessions') then
    alter publication supabase_realtime add table public.scan_sessions;
  end if;
end $$;
