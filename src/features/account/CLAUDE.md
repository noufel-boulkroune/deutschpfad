# account — optional account, sync UI and the account offer
**Purpose:** sign up / in to sync progress between devices; the site stays fully usable without an account.
**User flow / routes:**
- `#/account`: sign in / create account, magic link, password reset, new password (recovery link), signed-in status, sign out.
- No start screen any more (owner decision 2026-12-28, Phase 2): the first visit is `app/FirstRun`. The account is offered on finish screens from the first block on, until the learner taps "Not now" or signs in (`SaveProgressCard` inside `next/CompletionCard`), and from FirstRun's "I already have an account" link.
**Entry points:**
- `AccountPage()` — route component.
- `SignInForm({ onContinueWithout? })` — the form. The prop only hides the "Continue without" link; it is never called here.
- `SaveProgressCard()` — "Save your progress?" · Create account or sign in → `#/account` · Not now → `skipAuthGate()` (remembered on this device). Renders nothing when accounts are off, signed in, or already dismissed.
**Files:**
- `AccountPage.tsx` — page, `SignInForm`, `SignedIn`, `NewPassword`, `useAuthAction` (busy + error text).
- `SaveProgressCard.tsx` — the account offer on the finish screen.
**State & data:**
- `services/sync`: `useSync` (email, status, lastSync, recovery, error, switched, gateSkipped = "Not now" chosen), `signIn`, `signUp`, `signOut({removeLocal})`, `sendMagicLink`, `sendPasswordReset`, `setNewPassword`, `syncNow`, `skipAuthGate`, `syncConfigured`.
- "Not now" remembered in localStorage `dp.authGate` (written by the service, not the view).
**Depends on / used by:** `services/sync` (+ `supabase.ts` errors), shared ui/i18n. Used by router, `next/CompletionCard`; linked from `me/MePage` and `app/FirstRun`.
**Rules & gotchas:**
- Accounts exist only with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`; otherwise the page says they are off and the offer never shows.
- Never block studying with the account; never block `#/account` (e-mail links land there, even before the first visit is done).
- E-mail / password inputs stay `dir="ltr"`; errors come from `t.authErr[code]`.
- Every UI string in en.ts + ar.ts (`t.saveOffer`).
**Tests:** `npx vitest run src/services/sync/supabase.test.ts src/store/merge.test.ts`
`E2E_PORT=4183 npx playwright test e2e/account.spec.ts e2e/firstRun.spec.ts e2e/journey.spec.ts` (fake Supabase)
**Status / TODO:** working; accounts live on GitHub Pages since 2026-12-28.
**Last updated:** 2026-12-29 · Phase 2 (account offer after the first block)
