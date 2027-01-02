-- DeutschPfad — two-step login (authenticator app). Run after 0002. Safe to re-run.
-- (If 0002 is ever run again, run this file again after it.)
--  * Admin rights only work in a session that passed the code step (aal2).
--  * An account that has two-step login can't read, change or delete its data with the password alone.

-- True when this session passed the code step, or the account has no two-step login.
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified')
$$;

-- The role the database acts on: an admin without the code step counts as a normal user.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select case when role = 'user' or coalesce(auth.jwt() ->> 'aal', '') = 'aal2' then role else 'user' end
  from public.profiles where user_id = auth.uid()
$$;

drop policy if exists "two-step" on public.progress;
create policy "two-step" on public.progress as restrictive for all to authenticated
  using (public.mfa_ok()) with check (public.mfa_ok());

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.mfa_ok() then raise exception 'enter your code first' using errcode = '42501'; end if;
  lock table public.profiles in share row exclusive mode;
  -- the STORED role: my_role() would call a super admin without the code step a user
  if (select role from public.profiles where user_id = auth.uid()) = 'super_admin'
     and (select count(*) from public.profiles where role = 'super_admin') <= 1 then
    raise exception 'the last super admin cannot be removed';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;
