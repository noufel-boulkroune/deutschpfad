# plan — optional study plan
**Purpose:** pick study days and minutes, see an estimated finish date for A1.1.
**User flow / routes:** `#/plan` (linked from My progress; back goes to `#/me/progress`). Also a step in onboarding.

**Entry points:**
- `PlanPage()` — editor, "remove plan", no-guilt note.
- `PlanEditor({onSaved?, onSkip?})` — day and minute chips, estimate, save.
- `formatDay(key, lang)`, `weekdayNames(lang, style?)`, `formatDuration(minutes, t)`.

**Files:**
- `PlanPage.tsx` — page.
- `PlanEditor.tsx` — form.
- `format.ts` — date and duration text (Latin digits in Arabic too).

**State & data:**
- `useApp`: `plan`, `setPlan(plan | null)`; reads lessons, cards, days, settings, mistakes, packs for `estimate`.
- Synced: newest plan wins; removal is kept through `meta.planClearedAt`.

**Depends on / used by:**
- `domain/plan.ts`, `store/selectors.estimate`.
- `app/Onboarding.tsx` uses `PlanEditor`; `journey/JourneyPage` and `practice/PracticeHub` use `format.ts`.

**Rules & gotchas:**
- The plan is optional; a missed day changes only the estimate.
- The week starts on Monday; weekday index 0 = Sunday.
- Every UI string in `en.ts` + `ar.ts`.

**Tests:**
- `npx vitest run src/domain/plan.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/flow.spec.ts -g plan`

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-28 · commit 4cb728f
