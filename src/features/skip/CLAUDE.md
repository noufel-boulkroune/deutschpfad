# skip — "I already know this"
**Purpose:** skip a lesson or Stunde, optionally after a quick check, and undo it.
**User flow / routes:** `#/quick/:kind/:id` (`kind` = lesson | unit; `?words=1` adds words to review). Sheets open from course, lesson and Stunde pages.

**Entry points:**
- `QuickCheckPage()` — 5 questions (lesson) or 2 per lesson (Stunde); ≥ 80 % → done.
- `SkipSheet({kind, id, onClose})` — Skip / Quick check first / add words.
- `UnskipSheet({lessonId, onClose, onStudy?})`, `SkippedBadge({lessonId})`, `SkipUnitButton({unitId})`.
- `skipTargets(kind, id, lessons)` → unfinished lesson ids; `itemsOf(ids)` → card ids.

**Files:**
- `QuickCheckPage.tsx` — the check and its result.
- `SkipSheet.tsx` — sheets, badge, button, helpers.

**State & data:**
- `useApp`: `skipLessons(ids, items?)`, `passQuickCheck(ids, score, items?)`, `unskipLesson(id, items)`, `lessons`.
- `LessonProgress.skipped` (synced); state changes in `store/skip.ts`.
- Session key `quick:<kind>:<id>`, reset on each open.

**Depends on / used by:**
- `domain/check` (`buildQuickCheck`, `checkPassed`), `domain/lessonStatus`, `exercises/`.
- Used by `course/CoursePage`, `lesson/LessonPage`, `session/ClassSessionPage`, `settings/SettingsPage` (`itemsOf`).

**Rules & gotchas:**
- Nothing is ever required; "Skip anyway" stays after a failed check.
- No retries; answers are not counted as mistakes.
- Skipped counts as finished; undo changes nothing else.
- Lesson ids are saved-data keys: never rename.

**Tests:**
- `npx vitest run src/store/skip.test.ts src/domain/lessonStatus.test.ts src/domain/check.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/skip.spec.ts`

**Status / TODO:** the result screen is custom (no `CompletionCard`, no `data-primary`).
**Last updated:** 2026-12-28 · commit 4cb728f
