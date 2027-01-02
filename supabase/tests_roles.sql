-- Local test of the migrations on a plain, empty Postgres (stubs the parts Supabase provides).
\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table auth.mfa_factors (user_id uuid not null, status text not null);
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal', current_setting('test.aal', true)) $$;
grant usage on schema auth, public to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'); -- exists before the migration
\i supabase/migrations/0001_progress.sql
\i supabase/migrations/0002_roles.sql
\i supabase/migrations/0002_roles.sql
\i supabase/migrations/0003_two_step.sql
\i supabase/migrations/0003_two_step.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000002'), ('00000000-0000-0000-0000-000000000003');
update public.profiles set role = 'super_admin' where user_id = '00000000-0000-0000-0000-000000000001';

create function public.must_fail(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'should have failed: %', q;
end $$;
create function public.expect(ok boolean, what text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %', what; end if; end $$;

set role authenticated;
set test.aal = 'aal1';
set test.uid = '00000000-0000-0000-0000-000000000002';
select expect((select count(*) from profiles) = 1, 'a user sees only their own profile');
select expect(my_role() = 'user', 'new accounts are users');
select must_fail($q$update profiles set role = 'super_admin'$q$);
select must_fail($q$insert into profiles values (gen_random_uuid(), 'admin')$q$);
select must_fail($q$select set_role('00000000-0000-0000-0000-000000000002', 'admin')$q$);
select expect((select count(*) from role_changes) = 0, 'a user sees no role history');

set test.uid = '00000000-0000-0000-0000-000000000001';
select expect(my_role() = 'user' and (select count(*) from profiles) = 1, 'no admin rights without the code step');
select must_fail($q$select set_role('00000000-0000-0000-0000-000000000002', 'admin')$q$);
select must_fail($q$select delete_my_account()$q$); -- still the last super admin
set test.aal = 'aal2';
select expect((select count(*) from profiles) = 3, 'super admin sees everyone');
select set_role('00000000-0000-0000-0000-000000000002', 'admin');
select must_fail($q$select set_role('00000000-0000-0000-0000-000000000001', 'user')$q$);
select must_fail($q$select set_role('00000000-0000-0000-0000-000000000002', 'boss')$q$);
select must_fail($q$select delete_my_account()$q$);
select expect((select count(*) from role_changes) = 1, 'the change is logged');

set test.uid = '00000000-0000-0000-0000-000000000002';
select must_fail($q$select set_role('00000000-0000-0000-0000-000000000003', 'admin')$q$);

-- an account with two-step login: the password alone reaches nothing
set test.uid = '00000000-0000-0000-0000-000000000003';
insert into progress (user_id, data) values ('00000000-0000-0000-0000-000000000003', '{}');
reset role;
insert into auth.mfa_factors values ('00000000-0000-0000-0000-000000000003', 'verified');
set role authenticated;
set test.aal = 'aal1';
select expect((select count(*) from progress) = 0, 'progress hidden without the code');
select must_fail($q$insert into progress (user_id, data) values ('00000000-0000-0000-0000-000000000003', '{}') on conflict (user_id) do update set data = '{}'$q$);
select must_fail($q$select delete_my_account()$q$);
set test.aal = 'aal2';
select expect((select count(*) from progress) = 1, 'progress back with the code');
select delete_my_account();
reset role;
select expect((select count(*) from auth.users) = 2 and (select count(*) from profiles) = 2, 'own account and profile are gone');
set role anon;
select must_fail($q$select * from profiles$q$);
select must_fail($q$select delete_my_account()$q$);
\echo ROLES OK
