# src/content — course content and its repository

**Purpose:** Lessons as JSON, and `index.ts`, the only place that reads them.

**User flow / routes:** none — data.

**Entry points (`index.ts`):**
- `getLevel`, `getLessons` (`PlacedLesson[]` in teacher order), `getLesson(id)`, `getUnit`, `getPacks`, `getTopics`, `getListening(unitId)`.
- `findEntry(de)`, `allEntries`, `levelBank`, `lessonCardIds(lesson)`, `exampleSentence`, `syllablesOf`, `searchDocs`, `studyPagePath`.

**Files:**
- `index.ts` — repository (globs `levels/*`)
- `types.ts` — content model
- `extras.ts` — attaches `extra/*.json` to lessons as `lesson.extra`
- `audioTexts.ts` — every playable German string (audio builder + tests)
- `content.test.ts` — content guards · `audioItems.test.ts` — audio says what the screen shows
- `syllables.json` — generated (`npm run syllables`) · `audio/manifest.json` — generated (`npm run audio`)

**State & data:**
- `levels/levels.json` — levels; only A1.1 is `ready`.
- `levels/a1.1/level.json` — units (Stunden) and lesson order: Stunde 0–9, Revision, g0 (Grundlagen = "Big ideas", `"optional": true`: shown in Learn, never on the Continue path), Extra (`x1`). A unit's `optional` flag keeps its lessons off the path (`store/selectors.lessonsForPath`), out of the first-visit Stunde list and the placement test.
- `lessons/<id>.json` — `a11-g01…g10` (Grundlagen), `a11-00…28`: `words`, `phrases`, `grammar` (tables list `germanColumns`), `exercises`.
- `vocabulary.json` (extra topics) · `packs/` (3, each with `after`) · `extra/` (dialogues, writing, minimal pairs) · `listening/` (dialogue + story, `s1`–`s9`).
- Text: German is a plain string; English is `{en, ar}`.
- Optional `visual` (`color` / `emoji` / `digits`) on concrete words.

**Depends on / used by:** `domain` (cards, examples, slug, search types, german, answers). Used by `features`, `store/selectors`, `shared` (types), `tools`, `mcp` (via `tools/content/load.ts`).

**Rules & gotchas:**
- Lesson ids are saved progress keys: **never rename**. Reorder in `level.json` only.
- Keep the teacher's order; new topics go to Extra, optional background ideas to Grundlagen (optional unit). Beginners start at Stunde 0 (owner decision 2026-12-28).
- German must be correct A1 and original; no digits in German text; the course book is copyrighted (cite section/page only).
- Every exercise has `explain {en, ar}`; speak exercises have `translation`.
- `extra` never joins `exercises` (path parts stay stable).
- The same German is one card (first entry wins); no duplicates inside a lesson.
- Tests enforce: unit lessons exist, both languages, valid answer indexes, pack ids, visual cues (colours, numbers), recorded audio for every German text.
- After changing German text run `npm run audio` (ends with `audio:check`).
- A new node-side reader must go through `tools/content/load.ts` too.

**Tests:** `npx vitest run src/content`

**Status / TODO:** A1.2+ have no content yet. Teacher's numbering gaps: `docs/content-gaps.md`.

**Last updated:** 2026-12-28 · commit 4cb728f
