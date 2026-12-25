-- A lesson being created is a hidden draft until Save. Additive and safe to re-run.
alter table public.lessons add column if not exists is_draft boolean not null default false;
