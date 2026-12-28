# search — offline search
**Purpose:** find words, phrases and grammar in German, English or Arabic; optionally ask the AI teacher.
**User flow / routes:** `#/search?q=…` (header icon).

**Entry points:**
- `SearchPage()` — search box, numbered results, play button, `AskTeacher` (only if AI is ready).

**Files:**
- `SearchPage.tsx` — page and `AskTeacher`.

**State & data:**
- No store writes. Query kept in the URL (`replace`, no history entries).
- Index built once per session (module variable).
- `useTutorReady`; `aiComplete` (aborted on unmount or new query).

**Depends on / used by:**
- `content.searchDocs()`, `domain/search.ts` (`buildIndex`, `search`, `hitHref`, `askTeacherRequest`).
- `services/tutor`, `shared/ui/Say`.
- Used by router; link in `app/Layout.tsx`.

**Rules & gotchas:**
- Must work offline without AI.
- AI output is plain text, never HTML; answers are grounded in the listed results.
- Result links come from `hitHref` (word hits can point to `/words`).
- Strings in `en.ts` + `ar.ts`; German `lang="de" dir="ltr"`.

**Tests:**
- `npx vitest run src/domain/search.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/search.spec.ts`

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-28 · commit 4cb728f
