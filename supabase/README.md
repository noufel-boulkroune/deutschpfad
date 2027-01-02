# Accounts database

1. In the Supabase SQL editor run `migrations/0001_progress.sql`, then `migrations/0002_roles.sql`.
2. Make yourself the first super admin (sign in on the site once before this):

```sql
update public.profiles set role = 'super_admin'
where user_id = (select id from auth.users where email = 'YOUR_EMAIL' and email_confirmed_at is not null);
```
