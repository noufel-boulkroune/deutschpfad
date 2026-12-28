# study — the guided path (Continue)
**Purpose:** one ~5-minute block at a time, chosen by the site; stop any time.
**User flow / routes:**
- `#/continue` — the path.
- `#/practice/review`, `#/practice/pack/:id`, `#/practice/topic/:id` — start with that block, then follow the path.

**Entry points:**
- `StudyPage()`, `StartBlockPage()`.
- `BlockView({block, onDone(summary)})` — renders by `block.kind`; `BlockSummary` type.
- `WordBlock({due, batch, graded?, onDone})` — ladder session.
- `CheckBlock({lessonId, onDone})` — "Can I do this?".
- `PackBlock({packId, onDone(score)})`, `IntroBuilder()`.
- `blockLabel(block, t, L)` → `{where, what}`.

**Files:**
- `StudyPage.tsx` — page, 2 s "Next: …", block done.
- `BlockView.tsx` — block switch. `WordBlock.tsx` — word cards.
- `CheckBlock.tsx` — topic check. `PackBlock.tsx` — extra pack. `IntroBuilder.tsx` — "my introduction".
- `blockLabel.ts` — labels.

**State & data:**
- `useApp`: `logBlock`, `finishLessonBlock`, `meetCard`, `answerCard`, `restCard`, `topicCheck`, `completePack`.
- Selectors: `nextBlockFor`, `nextStepFor`, `dueCardIds`, `reviewReadyIds`, `knownCardIds`, `newWordsInfo`, `pathLesson`.
- `useDevice.intro` (device only).

**Depends on / used by:**
- `domain/path`, `wordSession`, `ladder`, `check`, `practice`, `intro`.
- `practice/` (cards, ladder), `lesson/` (GrammarStep, PhrasesStep), `exercises/`, `next/CompletionCard`, `videos/ClassVideo`, `speaking/SpeakCheck`, `ai/AskAI`.
- `blockLabel` is also used by `home/HomePage` and `next/CompletionCard`.

**Rules & gotchas:**
- Phase 4 (2026-12-29): focus mode top bar = a ✕ close button (`.backbtn.closebtn`, aria "Close (your progress is saved)", no confirm — progress is saved after every answer). The finish card of a learn / phrases block shows "You can now say" (`CanSay`: up to 4 German items, playable) — no XP.
- Call `audio.stop()` on every move to the next card or block.
- Controls in the bottom `ActionBar`; one `data-primary` on finish screens.
- ≤ `REVIEW_MAX` words per review block; `free` blocks schedule nothing.
- "Next: …" does not auto-advance with reduced motion.
- A mistake brings the MEET card back in the same block.

**Tests:**
- `npx vitest run src/domain/path.test.ts src/domain/wordSession.test.ts src/domain/ladder.test.ts src/domain/check.test.ts src/domain/intro.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/journey.spec.ts e2e/ladder.spec.ts e2e/guided.spec.ts e2e/audioStop.spec.ts`

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-29 · Phase 4 (lesson player)
