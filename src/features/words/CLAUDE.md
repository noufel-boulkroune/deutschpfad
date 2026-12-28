# words — word list
**Purpose:** browse and search all words by lesson and topic, hear them, see which were practised.
**User flow / routes:** `#/words` (from Me and Practice; back goes to `#/me`).

**Entry points:**
- `WordsPage()`.

**Files:**
- `WordsPage.tsx` — search box and grouped lists.

**State & data:**
- Reads `useApp.cards`; a check mark when `reps > 0`. No writes.

**Depends on / used by:**
- `content` (`getLessons`, `getTopics`), `domain/cards`, `shared/ui/Say`.
- Used by router, `me/MePage`, `practice/PracticeHub`, search word hits.

**Rules & gotchas:**
- Lists words only, not phrases.
- Filter matches German, English and Arabic text.
- German `lang="de" dir="ltr"`; strings in `en.ts` + `ar.ts`.

**Tests:**
- No unit tests of its own.
- `E2E_PORT=4183 npx playwright test e2e/ux.spec.ts`

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-28 · commit 4cb728f
