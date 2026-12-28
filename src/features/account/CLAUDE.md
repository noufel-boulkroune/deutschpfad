# account — optional account, sync UI and start screen
**Purpose:** sign up / in to sync progress between devices; the site stays usable without an account.
**User flow / routes:**
- `#/account`: sign in / create account, magic link, password reset, new password (recovery link), signed-in status, sign out.
- Start screen (no route): `app/Layout.tsx` shows `AuthGate` when sync is configured, not signed in, not skipped, and the section is not `account`.
**Entry points:**
- `AccountPage()` — route component.
- `SignInForm({ onContinueWithout? })` — the form, shared with AuthGate. The prop only hides the "Continue without" link; it is never called here.
- `AuthGate()` — language picker + SignInForm + "Continue without an account".
**Files:**
- `AccountPage.tsx` — page, `SignInForm`, `SignedIn`, `NewPassword`, `useAuthAction` (busy + error text).
- `AuthGate.tsx` — start screen.
**State & data:**
- `services/sync`: `useSync` (email, status, lastSync, recovery, error, switched, gateSkipped), `signIn`, `signUp`, `signOut({removeLocal})`, `sendMagicLink`, `sendPasswordReset`, `setNewPassword`, `syncNow`, `skipAuthGate`, `syncConfigured`.
- `useApp`: `settings.lang`, `setSettings` (AuthGate).
- Skip choice remembered in localStorage `dp.authGate` (written by the service, not the view).
**Depends on / used by:** `services/sync` (+ `supabase.ts` errors), shared ui/i18n. Used by Layout, router; linked from `me/MePage`.
**Rules & gotchas:**
- Accounts exist only with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`; otherwise the page says they are off.
- Never block `#/account` (e-mail links land there).
- E-mail / password inputs stay `dir="ltr"`; errors come from `t.authErr[code]`.
- Every UI string in en.ts + ar.ts.
**Tests:** `npx vitest run src/services/sync/supabase.test.ts src/store/merge.test.ts`
`E2E_PORT=4183 npx playwright test e2e/account.spec.ts e2e/authGate.spec.ts` (fake Supabase)
**Status / TODO:** on `#/account`, "Continue without an account" is a plain link to `/` and does not call `skipAuthGate`, so an un-skipped visitor gets the start screen again. Real Supabase keys are planned for U7.
**Last updated:** 2026-12-28 · commit 4cb728f
