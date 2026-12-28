# class — one Stunde's class materials
**Purpose:** class video and teacher's notes for a Stunde, with its lessons and a way to practise.
**User flow / routes:** `#/class/:unit` (unknown id → the second unit). Back to `/me/class`. Lesson chips, unlock box or video, "Watch & practise" → `/session/:unit`, notes, chips for other Stunden with materials.
**Entry points:**
- `ClassPage()` — route component.
**Files:**
- `ClassPage.tsx` — the whole page.
**State & data:** `useClass()` from `services/class` (`data.videos[unit]`, `data.notes[unit]` = `{title, html}[]`), `hasClassMaterials`. Nothing written here.
**Depends on / used by:** `videos/ClassVideo`, `videos/UnlockClass`, `course/unitLabel`, `content`, `domain/german.isGermanText`, `services/audio`.
Linked from `videos/VideosPage` and `session/ClassSessionPage`.
**Rules & gotchas:**
- Private class data is never committed or logged (`private/`, links, keys, class code). Run `npm run privacy`.
- Videos/notes exist only after unlock (encrypted `public/class-locked.js`) or in the private build.
- Notes are rendered with `dangerouslySetInnerHTML`: only the teacher's own files converted by `tools/make_private.py`. Never put other or AI text there.
- Tapping a German `td` / `li` in the notes plays it.
- Without unlock, only `UnlockClass` is shown below the lesson chips.
- The "Rev." chip label is hard-coded English.
- Every UI string in en.ts + ar.ts; RTL (`back` icon uses `flip-rtl`).
**Tests:** `npx vitest run src/services/class`
`npm run e2e:class` (production build under /deutschpfad/, fake fixtures)
**Status / TODO:** ROADMAP "Fix round" item C: the owner still has to re-lock the class file and commit it.
**Last updated:** 2026-12-28 · commit 4cb728f
