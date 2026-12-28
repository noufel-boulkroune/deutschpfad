# lesson — free browsing of one lesson
**Purpose:** words → phrases → grammar → practice → done, one step per screen.
**User flow / routes:** `#/lesson/:id/:step?` (no step → the stored one; unknown id → `/course`; `done` before finishing → practice). Top: Back, "I already know this", video/session link. Offers once to mark earlier lessons as known.
**Entry points:**
- `LessonPage()` — route; also exports `GoalBox({lesson})`, `NextBar({to?|onClick?, label?})`.
- `WordsStep({lesson, nextHref})`.
- `PhrasesStep({lesson, nextHref?, phrases?, onNext?})` — includes Listen → repeat.
- `GrammarStep({lesson, nextHref?, onNext?, nextLabel?})`, `GrammarTables({grammar, lessonId?})`.
- `PracticeStep({lesson})`, `DoneStep({lesson})`.
- `usePractice` — in-memory exercise sessions: `ensure`, `answer`, `next`, `reset`.
**Files:**
- `LessonPage.tsx` · `WordsStep.tsx` · `PhrasesStep.tsx` · `GrammarStep.tsx` · `PracticeStep.tsx` · `DoneStep.tsx` · `practiceSession.ts`
**State & data:** `useApp`: `lessons[id]` (step, done, best, skipped, skipAsked), `reachStep`, `completeLesson` (returns cards added), `skipLessons`, `dismissSkipOffer`; selectors `skippableBefore`, `unitCompletedBy`, `nextLesson`. Practice sessions are not saved.
**Depends on / used by:** exercises, audio, explain, ai, speaking/SpeakCheck, skip/SkipSheet, videos/ClassVideo, next/CompletionCard; `domain/journey.stepsOf`, `exercisePool`, `shadowing`, `skills`.
Reused: PhrasesStep / GrammarStep in `study/`; `usePractice` by exercises, study, skip, session, practice.
**Rules & gotchas:**
- Phase 4 (2026-12-29): "Mark the earlier lessons as known?" (`EarlierOffer`) only on the Words step; the step hint is a quiet line (`.stephint`), not a banner.
- Next / Check live in the bottom ActionBar.
- `audio.stop()` on Next; route change stops audio (Layout).
- Never rename lesson ids. Every lesson stays open.
- Steps import `GoalBox` / `NextBar` from `LessonPage` (a circular import).
- Every UI string in en.ts + ar.ts; German `lang="de" dir="ltr"`.
**Tests:** `npx vitest run src/domain/journey.test.ts src/domain/shadowing.test.ts src/domain/exercisePool.test.ts src/store/skip.test.ts`
`E2E_PORT=4183 npx playwright test e2e/journey.spec.ts e2e/listening.spec.ts e2e/skip.spec.ts e2e/vorschau.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-29 · Phase 4 (lesson player)
