# journey — My progress
**Purpose:** words learned, time, gentle streak, card mastery, weak words and sounds, missed exercises, optional plan.
**User flow / routes:** `#/me/progress` (old `#/journey` redirects). Back to `/me`. Plan line → `/plan`; weak words → `/practice/review`; missed → `/lesson/:id/practice`.
**Entry points:**
- `JourneyPage()` — route component.
**Files:**
- `JourneyPage.tsx` — page + private `PlanLine`.
**State & data:** `useApp` (lessons, units, packs, cards, days, settings, mistakes, plan, skills); selectors `masteryBuckets`, `weakCardIds(15)`, `learnedCount`, `lessonProgress`, `studiedMinutes`, `estimate`. Read only.
**Depends on / used by:** `domain/progress` (week days, longest run, totals), `domain/journey.dayKey`, `domain/skills` (weak/best sounds), `plan/format`, `content.findEntry`, `shared/ui`.
**Rules & gotchas:**
- Gentle streak only (days this week + longest run); hidden until there is one.
- Missed exercises: top 8 lessons; keys that are not lessons are left out.
- German words `lang="de" dir="ltr"`; every UI string in en.ts + ar.ts.
- The mastery bar has an `aria-label` with the numbers.
**Tests:** `npx vitest run src/domain/progress.test.ts src/domain/skills.test.ts src/domain/plan.test.ts src/store/selectors.test.ts`
`E2E_PORT=4183 npx playwright test e2e/listen.spec.ts e2e/flow.spec.ts e2e/newTypes.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
