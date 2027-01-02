# Accounts database

1. In the Supabase SQL editor run `migrations/0001_progress.sql`, then `migrations/0002_roles.sql`, then `migrations/0003_two_step.sql`.
2. Make yourself the first super admin (sign in on the site once before this):

```sql
update public.profiles set role = 'super_admin'
where user_id = (select id from auth.users where email = 'YOUR_EMAIL' and email_confirmed_at is not null);
```

3. Admin rights need two-step login: on the site open Me → Account → **Set up two-step login**, right after running the migrations.

Lost the phone with the authenticator app? Remove the factor in the SQL editor, then set it up again:

```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'YOUR_EMAIL');
```
