-- Schoolbook: database schema, Row Level Security and Storage setup.
-- Run once in the Supabase SQL editor (safe to run again).

-- ───────────────────────── Tables ─────────────────────────
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 80),
  description    text check (char_length(description) <= 1000),
  color          text not null default 'indigo' check (color ~ '^[a-z]{1,20}$'),
  icon           text not null default 'book'   check (icon  ~ '^[a-z-]{1,30}$'),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  last_opened_at timestamptz,
  unique (id, user_id)
);

create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (char_length(description) <= 5000),
  lesson_date date not null default current_date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, subject_id, user_id),
  -- the composite key makes it impossible to attach a lesson to someone else's subject
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete cascade
);

create table if not exists public.lesson_images (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null,
  subject_id    uuid not null,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null check (char_length(file_name) <= 255),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  foreign key (lesson_id, subject_id, user_id)
    references public.lessons (id, subject_id, user_id) on delete cascade,
  check (storage_path like user_id::text || '/' || subject_id::text || '/' || lesson_id::text || '/%')
);

-- Files waiting to be removed from Storage. Filled by a trigger, so cascaded
-- deletes are covered too; the app empties it and retries if a removal fails.
create table if not exists public.storage_cleanup (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  storage_path text not null,
  created_at   timestamptz not null default now()
);

create index if not exists subjects_user_idx        on public.subjects (user_id);
create index if not exists lessons_subject_idx      on public.lessons (subject_id);
create index if not exists lessons_user_created_idx on public.lessons (user_id, created_at desc);
create index if not exists images_lesson_idx        on public.lesson_images (lesson_id, display_order);
create index if not exists cleanup_user_idx         on public.storage_cleanup (user_id);

-- ───────────────────────── Triggers ─────────────────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email) select id, email from auth.users on conflict (id) do nothing;

-- Opening a subject (last_opened_at) must not count as editing it.
create or replace function public.touch_subject_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.last_opened_at is not distinct from old.last_opened_at then
    new.updated_at = now();
  end if;
  return new;
end $$;

drop trigger if exists subjects_touch on public.subjects;
create trigger subjects_touch before update on public.subjects
  for each row execute function public.touch_subject_row();

create or replace function public.touch_lesson_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists lessons_touch on public.lessons;
create trigger lessons_touch before update on public.lessons
  for each row execute function public.touch_lesson_row();

create or replace function public.bump_subject() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.subjects set updated_at = now()
   where id = coalesce(new.subject_id, old.subject_id);
  return null;
end $$;

drop trigger if exists lessons_bump on public.lessons;
create trigger lessons_bump after insert or update or delete on public.lessons
  for each row execute function public.bump_subject();

create or replace function public.bump_lesson() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.lessons set updated_at = now()
   where id = coalesce(new.lesson_id, old.lesson_id);
  return null;
end $$;

drop trigger if exists images_bump on public.lesson_images;
create trigger images_bump after insert or update or delete on public.lesson_images
  for each row execute function public.bump_lesson();

create or replace function public.queue_storage_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- skipped when the whole account is being deleted
  if exists (select 1 from auth.users where id = old.user_id) then
    insert into public.storage_cleanup (user_id, storage_path) values (old.user_id, old.storage_path);
  end if;
  return old;
end $$;

drop trigger if exists images_cleanup on public.lesson_images;
create trigger images_cleanup after delete on public.lesson_images
  for each row execute function public.queue_storage_cleanup();

-- Saves a new photo order in one transaction. Runs with the caller's rights (RLS applies).
create or replace function public.reorder_lesson_images(p_lesson_id uuid, p_ids uuid[])
returns void language sql security invoker set search_path = '' as $$
  update public.lesson_images i
     set display_order = o.ord - 1
    from unnest(p_ids) with ordinality as o(id, ord)
   where i.id = o.id and i.lesson_id = p_lesson_id;
$$;

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.profiles        enable row level security;
alter table public.subjects        enable row level security;
alter table public.lessons         enable row level security;
alter table public.lesson_images   enable row level security;
alter table public.storage_cleanup enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "own subjects" on public.subjects;
create policy "own subjects" on public.subjects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own lessons" on public.lessons;
create policy "own lessons" on public.lessons for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own images" on public.lesson_images;
create policy "own images" on public.lesson_images for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "read own cleanup" on public.storage_cleanup;
create policy "read own cleanup" on public.storage_cleanup for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "clear own cleanup" on public.storage_cleanup;
create policy "clear own cleanup" on public.storage_cleanup for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.profiles, public.subjects, public.lessons, public.lesson_images, public.storage_cleanup from anon;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.subjects, public.lessons, public.lesson_images to authenticated;
grant select, delete on public.storage_cleanup to authenticated;
revoke execute on function public.reorder_lesson_images(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_lesson_images(uuid, uuid[]) to authenticated;

-- ───────────────────────── Storage ─────────────────────────
-- Private bucket, 10 MB per file, JPEG / PNG / WEBP only (enforced by Supabase).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-images', 'lesson-images', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Path layout: user_id/subject_id/lesson_id/filename
drop policy if exists "lesson images: read own" on storage.objects;
create policy "lesson images: read own" on storage.objects for select to authenticated
  using (bucket_id = 'lesson-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "lesson images: upload own" on storage.objects;
create policy "lesson images: upload own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lesson-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.lessons l
       where l.user_id = (select auth.uid())
         and l.subject_id::text = (storage.foldername(objects.name))[2]
         and l.id::text = (storage.foldername(objects.name))[3]
    )
  );

drop policy if exists "lesson images: delete own" on storage.objects;
create policy "lesson images: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────────────────────── Realtime ─────────────────────────
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['subjects','lessons','lesson_images'] loop
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
