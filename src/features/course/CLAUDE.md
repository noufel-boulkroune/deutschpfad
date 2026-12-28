# course — the Learn tab
**Purpose:** every Stunde in the teacher's order with progress, so the learner sees where they are and can browse, skip or practise.
**User flow / routes:** `#/course`. Level chips, totals, "Where am I?" (`StundeMap`) for the current Stunde, then collapsible Stunden (current open). Each: practise (`/session/:unit?step=practise`), class video (only if unlocked/attached), skip Stunde, lesson links.
**Entry points:**
- `CoursePage()` — route component (includes the private `Ring` progress ring).
- `unitLabel(unit, L)` — "Stunde N", or the unit name when it has no number.
**Files:**
- `CoursePage.tsx` — page.
- `unitLabel.ts` — helper used across many features.
**State & data:** `useApp` (`lessons`, `nextLesson`, `lessonProgress`), `useDevice.videos`, `useClass`. Open/closed state is local and resets when Continue moves to another Stunde.
**Depends on / used by:** `skip/SkipSheet` (SkippedBadge, SkipUnitButton), `next/StundeMap`, `domain/lessonStatus`, `content` (getLevel, LEVELS).
`unitLabel` is used by home, lesson, listen, class, study, skip, session, videos, speaking, next, `app/Onboarding`.
**Rules & gotchas:**
- Phase 5 (2026-12-29): level buttons are all selectable; an upcoming level (not `ready`) shows a "coming" card (back to the current level, or the Extra topics) instead of a disabled padlock. Optional units show an "Optional" tag (`unit.optional`).
- Order comes from `level.json`; never rename lesson ids.
- No hint banner here (owner's exception to the PageIntro rule).
- "Skipped" counts as finished, with its own badge and undo.
- Levels not `ready` are disabled with a lock.
- German titles `lang="de" dir="ltr"`; every UI string in en.ts + ar.ts.
**Tests:** `E2E_PORT=4183 npx playwright test e2e/learn.spec.ts` · `npx vitest run src/domain/lessonStatus.test.ts src/store/selectors.test.ts`
`E2E_PORT=4183 npx playwright test e2e/ux.spec.ts e2e/skip.spec.ts e2e/vorschau.spec.ts e2e/guided.spec.ts`
**Status / TODO:** other level tabs do nothing until their content exists (CLAUDE.md backlog).
**Last updated:** 2026-12-29 · Phase 5 (Learn)
