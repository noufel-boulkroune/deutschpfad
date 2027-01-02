-- DeutschPfad — roles (user / admin / super_admin) and account deletion.
-- Roles are enforced HERE, never in the app: nobody can give themselves a role.
-- The first super_admin is set once by the project owner in the SQL editor (see supabase/README.md).
-- Safe to re-run.

create table if not exists public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'user' check (role in ('user', 'admin', 'super_admin')),
  created_at timestamptz not null default now()
);

-- Who changed whose role, and when.
create table if not exists public.role_changes (
  id         bigint generated always as identity primary key,
  changed_by uuid,
  user_id    uuid not null,
  old_role   text not null,
  new_role   text not null,
  changed_at timestamptz not null default now()
);

-- Every new account starts as 'user'; existing accounts get a row now.
create or replace function public.profile_create() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists profile_create on auth.users;
create trigger profile_create after insert on auth.users
  for each row execute function public.profile_create();

insert into public.profiles (user_id) select id from auth.users on conflict do nothing;

-- The caller's own role. security definer: used inside policies without recursing into them.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where user_id = auth.uid()
$$;

-- The app can only READ: your own row, or every row if you are an admin. No write grants at all.
revoke all on public.profiles, public.role_changes from anon, authenticated;
grant select on public.profiles, public.role_changes to authenticated;

alter table public.profiles enable row level security;
alter table public.role_changes enable row level security;

drop policy if exists "read own or as admin" on public.profiles;
create policy "read own or as admin" on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.my_role() in ('admin', 'super_admin'));

drop policy if exists "super admin reads changes" on public.role_changes;
create policy "super admin reads changes" on public.role_changes for select to authenticated
  using (public.my_role() = 'super_admin');

-- Only a super_admin changes roles (for the dashboard later). The last super_admin can't be removed.
create or replace function public.set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare old_role text;
begin
  -- one role change at a time, so two super_admins can't demote each other at once
  lock table public.profiles in share row exclusive mode;
  if public.my_role() is distinct from 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select role into old_role from public.profiles where user_id = target;
  if old_role is null then raise exception 'unknown user'; end if;
  if old_role = 'super_admin' and new_role <> 'super_admin'
     and (select count(*) from public.profiles where role = 'super_admin') <= 1 then
    raise exception 'the last super admin cannot be removed';
  end if;
  update public.profiles set role = new_role where user_id = target;
  insert into public.role_changes (changed_by, user_id, old_role, new_role)
  values (auth.uid(), target, old_role, new_role);
end $$;

-- A learner can delete their own account (progress and profile go with it).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  lock table public.profiles in share row exclusive mode;
  if public.my_role() = 'super_admin'
     and (select count(*) from public.profiles where role = 'super_admin') <= 1 then
    raise exception 'the last super admin cannot be removed';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.profile_create(), public.my_role(), public.set_role(uuid, text), public.delete_my_account() from public, anon;
grant execute on function public.my_role(), public.set_role(uuid, text), public.delete_my_account() to authenticated;
