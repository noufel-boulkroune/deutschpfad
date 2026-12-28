# practice — Practice tab, weekly test, word cards
**Purpose:** practise outside the guided path; also holds the word-card screens of the learning ladder.
**User flow / routes:**
- `#/practice` — hub: repeat words, Listen, pronunciation, recordings, talk, tutor (only if ready), weekly test, packs, topics, words.
- `#/test` — weekly cumulative test.
- `#/practice/:kind/:id?` is served by `study/StartBlockPage`, not here.

**Entry points:**
- `PracticeHub()`, `WeeklyTest()`.
- `WEEKLY_TEST_ID`, `testLessons(lessons)` — done lessons with exercises (skipped ones excluded).
- `useMeaningOptions(entry)` — right meaning + 3 related.
- `Recall({entry, grade, onDone, onGrade?})` — ladder stage 5 (say from memory, then grade).
- `MeetCard` (stage 0), `SoundWord`, `LadderChoice` (stages 1–3), `BuildWord` (stage 4), `MatchGame` (end of batch).

**Files:**
- `PracticeHub.tsx` — hub. `WeeklyTest.tsx` — test.
- `cards.tsx` — meaning options and `Recall`.
- `ladder/MeetCard.tsx`, `ladder/LadderChoice.tsx`, `ladder/BuildWord.tsx`, `ladder/MatchGame.tsx`.
- `ladder/options.ts` — `useGermanOptions` (look-alike distractors).

**State & data:**
- `useApp`: cards, lessons, days, settings, mistakes, packs, `units["test:weekly"]`, `completeUnit`.
- `usePractice().reset` (exercise session). Card answers are recorded by the caller (`study/WordBlock`).

**Depends on / used by:**
- `exercises/` (ActionBar, ExerciseRunner, FeedbackSheet, AudioTools, Match), `speaking/SpeakCheck`, `plan/format`.
- `domain/exercisePool`, `skills`, `review`, `srs`, `sounds`; `services/audio`, `services/tutor`.
- `study/WordBlock` imports the cards and ladder screens.

**Rules & gotchas:**
- Phase 6 (2026-12-29): the hub is grouped (Every day · Test yourself · With your AI), each card says how long it takes, Repeat words shows how many words wait. Hidden until usable: "Send recordings" (only once a recording exists on this device), voice Talk (private Claude copy only), AI tutor (own key set up); the whole AI group is hidden without AI.
- All controls in the bottom `ActionBar` / `FeedbackSheet`.
- Hear before say; recall only at stage 5, never the day a word was met.
- Delayed audio only through `audio.later()`.
- German is `lang="de" dir="ltr"`; strings in `en.ts` + `ar.ts`.

**Tests:**
- `npx vitest run src/domain/ladder.test.ts src/domain/exercisePool.test.ts src/domain/sounds.test.ts src/domain/review.test.ts src/domain/srs.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/ladder.spec.ts e2e/weeklyTest.spec.ts`

**Status / TODO:**
- The weekly test result screen is custom (no `CompletionCard`, no `data-primary`).
- Root CLAUDE.md mentions `LadderSession` and "advanced-style cards"; neither matches the code.
**Last updated:** 2026-12-29 · Phase 6 (Practice hub)
