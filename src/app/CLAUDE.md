# src/app — shell: router, layout, first visit
**Purpose:** the frame around every screen: hash routes, header + 4 tabs, the first-visit onboarding, the account start gate and the "new version" banner.

**User flow / routes:** `router.tsx` owns every route (`#/`, `#/course`, `#/practice`, `#/me…`, `#/continue`, `#/lesson/:id/:step`, `#/listen/:unit`, `#/session/:unit`, `#/speak`, …) and redirects old ones (`#/more`, `#/videos`, `#/journey`, `#/settings`, `#/settings/ai` → Me).

**Entry points:**
- `router` (router.tsx): routes, lazy-loaded pages.
- `Layout()`: header (logo, search, language), tabs Today · Learn · Practice · Me, hides tabs on focus screens (lesson, continue, review, session, practice/*), calls `audio.stop()` on route change (layout effect, so it never cancels the new page's auto-play), shows `Onboarding` until `settings.welcomed`, and `AuthGate` when accounts are configured.
- `Onboarding()`: dialogs language → where to start (earlier Stunden skipped) → optional plan → how it works.
- `UpdateBanner()`: service-worker "new version" prompt.

**Files:** `router.tsx` · `Layout.tsx` · `Onboarding.tsx` · `UpdateBanner.tsx`

**State & data:** `useApp` settings (`lang`, `welcomed`), `toggleLang`; `useSync` (`email`, `gateSkipped`); onboarding skips lessons via `lessonsBefore` + store skip actions; plan via `features/plan/PlanEditor`.

**Depends on / used by:** services/audio, services/sync, features/account (AuthGate), features/plan, features/course (unitLabel); mounted by `src/main.tsx`.

**Rules & gotchas:** keep `audio.stop()` on route change; tabs are labelled (icon + text); old routes must keep redirecting; every string in en.ts + ar.ts; RTL header order.

**Tests:** `E2E_PORT=4183 npx playwright test e2e/ux.spec.ts e2e/authGate.spec.ts e2e/journey.spec.ts`

**Status / TODO:** the onboarding is a stack of dialogs (brief 2026-12-28 Phase 2 replaces it with a full-screen one-question-per-screen flow).

**Last updated:** 2026-12-28 · commit 4cb728f
