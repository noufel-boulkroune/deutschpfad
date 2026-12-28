# src/app — shell: router, layout, first visit
**Purpose:** the frame around every screen: hash routes, header + 4 tabs, the full-screen first visit (`FirstRun`) and the "new version" banner. There is no sign-in wall: the account is offered after the first finished block (`features/account/SaveProgressCard`).

**User flow / routes:** `router.tsx` owns every route (`#/`, `#/course`, `#/practice`, `#/me…`, `#/continue`, `#/lesson/:id/:step`, `#/listen/:unit`, `#/session/:unit`, `#/speak`, …) and redirects old ones (`#/more`, `#/videos`, `#/journey`, `#/settings`, `#/settings/ai` → Me).

**Entry points:**
- `router` (router.tsx): routes, lazy-loaded pages.
- `Layout()`: header (logo, search, language), tabs Today · Learn · Practice · Me, hides tabs on focus screens (lesson, continue, review, session, practice/*), calls `audio.stop()` on route change (layout effect, so it never cancels the new page's auto-play), and renders `FirstRun` INSTEAD of the app until `settings.welcomed` (except `#/account`, so e-mail links always work). `placement` is a focus screen.
- `FirstRun()`: Welcome (choosing English / العربية is the start button; "I already have an account" → `#/account` when accounts are on) → "How much German do you know?" (Nothing yet → `#/continue` = Stunde 0 · A few words → `#/placement` · In an A1 class → pick the Stunde, earlier lessons skipped) . Back on every screen, progress bar on top.
- `UpdateBanner()`: service-worker "new version" prompt.

**Files:** `router.tsx` · `Layout.tsx` · `FirstRun.tsx` · `UpdateBanner.tsx`

**State & data:** `useApp` settings (`lang`, `welcomed`), `toggleLang`; first visit skips lessons via `lessonsBefore` + `skipLessons`. The optional plan/goal is no longer asked on the first visit (Me → My progress).

**Depends on / used by:** services/audio, services/sync (`syncConfigured`), features/course (unitLabel); mounted by `src/main.tsx`.

**Rules & gotchas:** keep `audio.stop()` on route change; tabs are labelled (icon + text); old routes must keep redirecting; every string in en.ts + ar.ts; RTL header order.

**Tests:** `E2E_PORT=4183 npx playwright test e2e/firstRun.spec.ts e2e/ux.spec.ts e2e/journey.spec.ts e2e/a11y.spec.ts`

**Status / TODO:** Phase 2 done (first visit). Later: ≤ 3 one-time tooltips on the real UI (Phase 3/4 screens).

**Last updated:** 2026-12-29 · Phase 2 (first visit)
