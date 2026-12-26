-- DeutschPfad — learner progress (U6.4).
-- One row per learner: the whole progress document (the same JSON as the in-app export: PersistedData)
-- plus the store version and when it last changed. Only learning progress lives here: no names,
-- no class videos, no AI keys, no recordings (those stay on the device).

create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  version    integer not null default 8,
  data       jsonb   not null,
  updated_at timestamptz not null default now()
);

-- At most ~2 MB of progress per learner (sign-up is open: nobody can store unlimited data).
do $$ begin
  alter table public.progress add constraint progress_size check (octet_length(data::text) < 2000000);
exception when duplicate_object then null; end $$;

-- Only signed-in learners may touch the table at all (RLS below narrows it to their own row).
revoke all on public.progress from anon;
grant select, insert, update, delete on public.progress to authenticated;

-- Row level security: every learner can read and write ONLY their own row.
alter table public.progress enable row level security;

drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Keep updated_at honest on every write.
create or replace function public.progress_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists progress_touch on public.progress;
create trigger progress_touch before insert or update on public.progress
  for each row execute function public.progress_touch();
