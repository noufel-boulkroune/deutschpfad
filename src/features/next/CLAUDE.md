# next — "what now?" screens
**Purpose:** finish screens and the Stunde map, so the learner always has one obvious next step.
**User flow / routes:** no routes of its own; components used inside other pages.

**Entry points:**
- `CompletionCard({title, stats, step, emoji?, subtitle?, mapUnit?, onLearn?, onReview?, children?})` — finish screen: stats, one `data-primary` button, "Back to Today", optional "Keep learning".
- `usePlanText()` — returns `(planStep) => {action, reason}`.
- `NextInline({title})` — the next step as a card inside a page whose bottom bar is busy (Listen).
- `StundeMap({unitId, title?})` — "Where am I?": lessons → Listen → Practise, with status and links.
- `useStepLabel()` — label for a `UnitStep`.

**Files:**
- `CompletionCard.tsx` — `CompletionCard`, `usePlanText`.
- `NextInline.tsx` — inline variant.
- `StundeMap.tsx` — map and labels.

**State & data:**
- Read only: `useApp` `days`, `lessons`, `units`.
- Selectors: `nextStepFor`, `nextBlockFor`, `unitStepsFor`, `gentleStreak`.

**Depends on / used by:**
- `domain/nextStep.ts` (the one engine), `study/blockLabel`, `course/unitLabel`, `exercises/ActionBar`.
- `CompletionCard`: `study/StudyPage`, `speaking/SpeakPage`, `session/ClassSessionPage`, `lesson/DoneStep`.
- `NextInline`: `listen/ListenPage`. `StundeMap`: `course/CoursePage`. `usePlanText`: `home/HomePage`.

**Rules & gotchas:**
- Change the order of next steps in `domain/nextStep.ts`, not here.
- Exactly one `data-primary` button per finish screen.
- Pass `onLearn` / `onReview` when already on StudyPage: a link to the current page does nothing.
- No XP, no broken-streak message.

**Tests:**
- `npx vitest run src/domain/nextStep.test.ts src/domain/progress.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/guided.spec.ts`

**Status / TODO:** `practice/WeeklyTest` and `skip/QuickCheckPage` have their own result screens, not `CompletionCard`.
**Last updated:** 2026-12-28 · commit 4cb728f
