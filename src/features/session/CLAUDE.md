# session — one Stunde page
**Purpose:** a class session: video, notes, listening, its lessons, and "Practise this Stunde".
**User flow / routes:** `#/session/:unit` (overview → practise → done). `?step=practise` opens the exercises. Unknown unit → `#/course`.

**Entry points:**
- `ClassSessionPage()` — remounts per unit.

**Files:**
- `ClassSessionPage.tsx` — all three steps.

**State & data:**
- `useApp`: `lessons`, `completeUnit(unitId, score)`, `mistakes` (question weighting).
- Exercise session key `unit:<unitId>` (`usePractice`).
- `useClass`: number of teacher's notes for the unit.

**Depends on / used by:**
- `videos/ClassVideo`, `skip/SkipSheet` (`SkippedBadge`, `SkipUnitButton`), `next/CompletionCard`.
- `exercises/ExerciseRunner`, `ActionBar`, `course/unitLabel`.
- `domain/unitPractice.buildUnitQueue`, `exercisePool.mixedReview` (8, no speaking), `lessonStatus`.
- Linked from Learn, Today, Me → Class, lesson page, `StundeMap`, teacher's notes.

**Rules & gotchas:**
- Works without any video.
- Speaking items only when speech recognition is supported.
- `audio.stop()` before starting practice.
- Class video data is private: never commit or log it.

**Tests:**
- `npx vitest run src/domain/unitPractice.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/guided.spec.ts e2e/flow.spec.ts e2e/ux.spec.ts`
- Video/notes on the production build: `npm run e2e:class`.

**Status / TODO:** no known gaps in code. (Teacher's notes page is `features/class`, not this folder.)
**Last updated:** 2026-12-28 · commit 4cb728f
