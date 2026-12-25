-- MyClass repair. Paste this whole file into the Supabase SQL Editor and press Run.
-- Safe to run more than once. It does not delete any classroom, subject, lesson or file.
-- Needs 001_init.sql to have been run.

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  created_at timestamptz not null default now());
create table if not exists public.class_codes (
  class_id uuid primary key references public.classrooms on delete cascade,
  code text not null unique);
create table if not exists public.class_members (
  class_id uuid references public.classrooms on delete cascade,
  user_id uuid references auth.users on delete cascade,
  display_name text not null,
  is_admin boolean not null default false,
  can_subjects boolean not null default false,
  can_upload boolean not null default false,
  can_manage boolean not null default false,
  primary key (class_id, user_id));


-- Bring tables left over from an older version up to date. Existing rows are kept.
alter table public.classrooms add column if not exists description text not null default '';
alter table public.classrooms add column if not exists created_at timestamptz not null default now();
alter table public.class_members add column if not exists display_name text not null default 'member';
alter table public.class_members add column if not exists is_admin boolean not null default false;
alter table public.class_members add column if not exists can_subjects boolean not null default false;
alter table public.class_members add column if not exists can_upload boolean not null default false;
alter table public.class_members add column if not exists can_manage boolean not null default false;
create or replace function public.member_can(c uuid, perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_members m where m.class_id = c and m.user_id = auth.uid()
    and (perm = 'member' or m.is_admin or (perm = 'subjects' and m.can_subjects)
      or (perm = 'upload' and m.can_upload) or (perm = 'manage' and m.can_manage))) $$;
create or replace function public.my_name() returns text
language sql stable security definer set search_path = '' as $$
  select split_part(email, '@', 1) from auth.users where id = auth.uid() $$;

create table if not exists public.class_subjects (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classrooms on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  unique (id, class_id));
create table if not exists public.class_lessons (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null, subject_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  file_path text, file_name text,
  uploaded_by uuid not null default auth.uid(),
  uploader_name text not null default public.my_name(),
  created_at timestamptz not null default now(),
  check (file_path is null or file_path like class_id::text || '/%'),
  foreign key (subject_id, class_id) references public.class_subjects (id, class_id) on delete cascade);


alter table public.class_subjects alter column id set default gen_random_uuid();
alter table public.class_lessons alter column id set default gen_random_uuid();
alter table public.class_lessons add column if not exists description text not null default '';
alter table public.class_lessons add column if not exists file_path text;
alter table public.class_lessons add column if not exists file_name text;
alter table public.class_lessons add column if not exists uploaded_by uuid;
alter table public.class_lessons alter column uploaded_by set default auth.uid();
alter table public.class_lessons add column if not exists uploader_name text;
alter table public.class_lessons alter column uploader_name set default public.my_name();
alter table public.class_lessons add column if not exists created_at timestamptz not null default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.class_subjects'::regclass and contype in ('u','p')
      and pg_get_constraintdef(oid) like '%(id, class_id)%') then
    alter table public.class_subjects add unique (id, class_id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.class_lessons'::regclass and contype = 'f'
      and confrelid = 'public.class_subjects'::regclass) then
    alter table public.class_lessons add foreign key (subject_id, class_id)
      references public.class_subjects (id, class_id) on delete cascade not valid;
  end if;
end $$;

-- Remove every existing MyClass rule first, so a leftover one cannot block or loop.
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('classrooms','class_codes','class_members','class_subjects','class_lessons') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
-- Codes are only created and checked inside these functions.
create or replace function public.new_code() returns text language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) $$;
create or replace function public.create_classroom(p_name text, p_description text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Please log in.'; end if;
  insert into public.classrooms (name, description) values (trim(p_name), p_description) returning id into c;
  insert into public.class_members (class_id, user_id, display_name, is_admin) values (c, auth.uid(), public.my_name(), true);
  insert into public.class_codes values (c, public.new_code());
  return c;
end $$;
create or replace function public.join_classroom(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Please log in.'; end if;
  select class_id into c from public.class_codes where code = upper(trim(p_code));
  if c is null then raise exception 'No classroom has that code.'; end if;
  insert into public.class_members (class_id, user_id, display_name) values (c, auth.uid(), public.my_name())
    on conflict do nothing;
  if not found then raise exception 'You are already in this classroom.'; end if;
  return c;
end $$;
create or replace function public.reset_class_code(c uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.member_can(c, 'admin') then raise exception 'Administrators only.'; end if;
  update public.class_codes set code = public.new_code() where class_id = c;
end $$;
revoke execute on function public.create_classroom(text, text), public.join_classroom(text), public.reset_class_code(uuid) from public, anon;
grant execute on function public.create_classroom(text, text), public.join_classroom(text), public.reset_class_code(uuid),
  public.member_can(uuid, text), public.my_name() to authenticated;

do $$ declare t text; begin
  foreach t in array array['classrooms','class_codes','class_members','class_subjects','class_lessons'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant update (name, description), delete on public.classrooms to authenticated;
grant update (can_subjects, can_upload, can_manage), delete on public.class_members to authenticated;
grant insert (class_id, name), update (name), delete on public.class_subjects to authenticated;
grant insert (class_id, subject_id, title, description, file_path, file_name), update (title, description), delete on public.class_lessons to authenticated;

do $$ declare p record; begin
  for p in select * from (values
    ('classrooms','select','using','public.member_can(id,''member'')'),
    ('classrooms','update','using','public.member_can(id,''admin'')'),
    ('classrooms','delete','using','public.member_can(id,''admin'')'),
    ('class_codes','select','using','public.member_can(class_id,''admin'')'),
    ('class_members','select','using','public.member_can(class_id,''member'')'),
    ('class_members','update','using','public.member_can(class_id,''admin'') and not is_admin'),
    ('class_members','delete','using','not is_admin and (user_id = auth.uid() or public.member_can(class_id,''admin''))'),
    ('class_subjects','select','using','public.member_can(class_id,''member'')'),
    ('class_subjects','insert','with check','public.member_can(class_id,''subjects'')'),
    ('class_subjects','update','using','public.member_can(class_id,''manage'')'),
    ('class_subjects','delete','using','public.member_can(class_id,''manage'')'),
    ('class_lessons','select','using','public.member_can(class_id,''member'')'),
    ('class_lessons','insert','with check','public.member_can(class_id,''upload'') and uploaded_by = auth.uid()'),
    ('class_lessons','update','using','public.member_can(class_id,''manage'')'),
    ('class_lessons','delete','using','public.member_can(class_id,''manage'')')
  ) v(t, op, clause, expr) loop
    execute format('drop policy if exists %I on public.%I', 'class_' || p.op, p.t);
    execute format('create policy %I on public.%I for %s to authenticated %s (%s)', 'class_' || p.op, p.t, p.op, p.clause, p.expr);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit) values ('class-files', 'class-files', false, 20971520)
  on conflict (id) do nothing;
drop policy if exists "class files read" on storage.objects;
create policy "class files read" on storage.objects for select to authenticated using (
  case when bucket_id = 'class-files' then public.member_can(((storage.foldername(name))[1])::uuid, 'member') else false end);
drop policy if exists "class files add" on storage.objects;
create policy "class files add" on storage.objects for insert to authenticated with check (
  case when bucket_id = 'class-files' then public.member_can(((storage.foldername(name))[1])::uuid, 'upload') else false end);
drop policy if exists "class files remove" on storage.objects;
create policy "class files remove" on storage.objects for delete to authenticated using (
  case when bucket_id = 'class-files' then public.member_can(((storage.foldername(name))[1])::uuid, 'manage') else false end);

-- Tell the API to re-read the tables right away.
notify pgrst, 'reload schema';
