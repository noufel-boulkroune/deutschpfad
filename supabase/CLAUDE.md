# supabase — database schema for progress sync

**Purpose:** The one table behind optional accounts.
**User flow / routes:** Used by `src/services/sync` (PostgREST `/rest/v1/progress`, auth `/auth/v1/*`).

**Entry points:** `migrations/0001_progress.sql`, applied by hand to the Supabase project (no npm script; safe to re-run).

**Files:** `migrations/0001_progress.sql` — table, size check, grants, RLS, `updated_at` trigger

**State & data:**
- `public.progress`: `user_id` uuid PK → `auth.users` (cascade delete), `version` int (default 8), `data` jsonb (< ~2 MB), `updated_at` (set by trigger)
- RLS on, policy "own progress": `authenticated` may read/write only the row where `auth.uid() = user_id`; `anon` has no access.
- Holds progress only: no names, class videos, AI keys or recordings; the class code IS stored (2026-12-28, so signing in unlocks the class on a new device); RLS keeps it readable only by that learner.
- App env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (`.env.local` / GitHub Actions secrets).

**Depends on / used by:** Supabase Auth. Mirrored in tests by `src/services/sync/fakeSupabase.ts` — change both together.

**Rules & gotchas:**
- Only the public anon/publishable key belongs in the app; never the service-role key.
- Every new table needs RLS. Add a new numbered migration rather than editing an applied one.
- `docs/backend-plan.md` is the older plan ("not built yet"); the code is what counts.

**Tests:** `npx vitest run src/services/sync` (fake Supabase; the SQL itself has no automated test)
**Status / TODO:** ROADMAP U7.1 (create project, apply, verify sync) is unticked.
**Last updated:** 2026-12-28 · after 8fbc4a2 (class code syncs with the account)
