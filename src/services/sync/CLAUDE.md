# src/services/sync — optional account and progress sync (Supabase)

**Purpose:** Sign in / up and keep one progress document per learner in step across devices. Off unless configured.
**User flow / routes:** `#/account` (sign up/in, magic link, reset, sign out), the start screen (`features/account/AuthGate`), account card on `#/me`.

**Entry points:**
- `index.ts`: `initSync()`, `syncNow()`, `signIn`, `signUp` (true = e-mail confirmation needed), `sendMagicLink`, `sendPasswordReset`, `setNewPassword`, `signOut({removeLocal})`, `skipAuthGate()`, `useSync`, `syncConfigured`
- `supabase.ts`: `createSupabase({url, anonKey, fetch?})` (GoTrue + PostgREST on fetch, no SDK), `sessionFromHash`, `SupaError`
- `linkCapture.ts`: must be imported before the router (takes `#access_token=…` out, goes to `#/account`)

**Files:** `index.ts` · `supabase.ts` (+ `supabase.test.ts`) · `linkCapture.ts` · `fakeSupabase.ts` (tests only, never imported by the app)

**State & data:**
- `localStorage`: `dp.auth` (session, this device), `dp.sync.owner` (which account the local data belongs to), `dp.authGate`
- Synced: `PersistedData` (settings, plan, lessons, units, packs, cards, days, mistakes, skills, links). Since 2026-12-28 `classCode` syncs too (only into the learner's own RLS row; `meta.classCodeAt` decides, so "Forget" stays forgotten; a code arriving by sync unlocks the class via `main.tsx`). NOT synced: device id differences, anything in `services/device` or AI keys.
- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Table + RLS: see `supabase/`.

**Depends on / used by:** `src/store` (`useApp`, `merge`, `migrations`, `types`) — the one service that imports the store. Used by `main.tsx`, `app/Layout`, `features/{account,me}`.

**Rules & gotchas:**
- Another account on the same device never gets local progress merged in.
- Never push over data from a newer app version. Only a rejected session signs out; 5xx / 429 keep it.
- Sync: 2 s after a change, every 3 min while visible, on `online` / tab focus; retry 30 s → 5 min.
- CSP `connect-src` gets the Supabase origin only when the URL is set at build time.
- Accounts stay optional: the site must work without one.

**Tests:** `npx vitest run src/services/sync` · `npm run e2e -- e2e/account.spec.ts e2e/authGate.spec.ts`
**Status / TODO:** ROADMAP U7.1 (real project, two-browser test) is unticked.
**Last updated:** 2026-12-28 · after 8fbc4a2 (class code syncs with the account)
