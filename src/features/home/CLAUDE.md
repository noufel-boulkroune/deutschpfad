# home — the Today tab
**Purpose:** one obvious next step, a short checklist for the rest of today, one stats line.
**User flow / routes:** `#/` and `#/home`. Main card = Welcome back (≥ 3 days away, nothing done today, words due → `#/practice/review`, "Skip" → `#/continue`) or Learn → Listen → Speak → Review → "Today done ✓". Optional daily goal ring next to "Hallo!" (Settings → Daily goal; links to settings). Checklist leaves out the step on the main card. Stats line → `/me/progress`.
**Entry points:**
- `HomePage()` — route component.
**Files:**
- `HomePage.tsx` — the whole screen.
**State & data:** `useApp` (lessons, units, packs, cards, days, settings, mistakes, plan); selectors `dailyGoal`, `todayMinutes`, `dueCardIds`, `todayLog`, `nextBlockFor`, `nextStepFor`, `todayPlanFor`, `pathLesson`, `introGoal`, `awayDays`, `gentleStreak`, `studiedMinutes`, `learnedCount`, `lessonProgress`. Read only.
**Depends on / used by:** `domain/path.lessonStep`, `next/CompletionCard.usePlanText`, `study/blockLabel`, `course/unitLabel`, `videos/ClassVideo.useHasVideo`.
Imported eagerly by `app/router.tsx`.
**Rules & gotchas:**
- One main button (`data-primary`) per state; specs rely on it and on `data-step` / `data-done`.
- The site picks the next step; no XP, lock or pile of reviews. The daily goal is optional, off by default, a ring only (no reminder, no guilt text).
- Streak only as the gentle line on "Today done"; never a broken-streak message.
- Review appears in the checklist only once there are cards.
- Video link only when a video is unlocked/attached.
- Every UI string in en.ts + ar.ts.
**Tests:** `npx vitest run src/domain/nextStep.test.ts src/domain/path.test.ts src/domain/progress.test.ts src/store/selectors.test.ts`
`E2E_PORT=4183 npx playwright test e2e/today.spec.ts e2e/guided.spec.ts e2e/flow.spec.ts e2e/ux.spec.ts e2e/listen.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-29 · Phase 3 (goal ring, welcome back)
