# exercises — exercise views, runner and bottom bar
**Purpose:** shows one exercise at a time with instant feedback; wrong answers come back once.
**User flow / routes:** no route. Embedded in lesson practice, Stunde session, path blocks, checks, quick check, weekly test.
**Entry points:**
- `ExerciseRunner({ sessionKey, build, onFinish(score), retry=true, mistakes=true })` — runs a queue.
- `ExerciseView({ ex, locked, onAnswer(AnswerResult) })` — instruction + prompt + body by `ex.type`.
- `ActionBar({ children, tone?, className?, sticky? })`, `BarRow` — bottom controls; publishes `--bar-h` (not when sticky).
- `FeedbackSheet({ ok, title?, solution?, children?, onContinue, label? })`; Enter continues.
- `AudioTools({ text })` — play + slow round buttons.
- `AnswerResult {ok, note?, solution?, given?, skipped?}`, `ExerciseProps<E>` (`types.ts`).
**Files:**
- `ExerciseRunner.tsx` · `ExerciseView.tsx` · `types.ts`
- `ActionBar.tsx` · `FeedbackSheet.tsx` · `AudioTools.tsx`
- `Choice.tsx` (choice + listen) · `Fill.tsx` · `Order.tsx` · `Match.tsx` · `Speak.tsx`
- `NewTypes.tsx` — dictation, pairs, sort, mistake, conjugate, picture, dialogue, write.
**State & data:** `usePractice` (in `lesson/practiceSession`, in memory); `useApp.recordExercise(key, ok, {mistake, tags})` on the first attempt only; `useTutorReady` / `aiComplete` (write correction).
**Depends on / used by:** `domain/practice`, `answers`, `dictation`, `skills`, `explain`; `services/audio` (+ sfx); `speaking/SpeakCheck`; `audio/*`; `explain/Explain`.
ActionBar / FeedbackSheet / Match are reused by lesson, listen, study, practice, speaking, skip, session, next.
**Rules & gotchas:**
- Controls in the bottom ActionBar.
- Call `audio.stop()` on answer and on Continue; delayed plays use `audio.later()`, never `setTimeout`.
- Hear before building/saying (Order, Speak, Dictation auto-play).
- Speak: "incomplete" does not count; fails after 3 tries; can be skipped (not scored). Text the mic can't check (letters, syllables) gets record-and-compare.
- Write is self-graded ("Not yet" = skipped); AI reply is plain text only.
- German `lang="de" dir="ltr"`; every UI string in en.ts + ar.ts.
- New type: content types + `content.test.ts`, `ExerciseView`, `t.instr[type]`.
**Tests:** `npx vitest run src/domain/practice.test.ts src/domain/answers.test.ts src/domain/dictation.test.ts src/domain/skills.test.ts`
`E2E_PORT=4183 npx playwright test e2e/newTypes.spec.ts e2e/explain.spec.ts e2e/player.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
