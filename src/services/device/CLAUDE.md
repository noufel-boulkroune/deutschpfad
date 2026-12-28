# src/services/device — data that stays on THIS device

**Purpose:** Own class videos, resume positions, intro details, AI provider choice, theme, listen mode, recordings, saved voice talks.
**User flow / routes:** `#/me`, `#/me/class`, `#/me/settings`, `#/me/ai`, `#/listen/:unit`, `#/speak`, `#/recordings`, `#/talk`.

**Entry points:**
- `index.ts`: `useDevice` (`attachLink`, `attachFile`, `removeVideo`, `setPosition`, `setIntro`, `setAi`, `setTheme`, `setListenMode`), `DEVICE_KEY`
- `recordings.ts`: `saveRecording`, `listRecordings` (newest first), `deleteRecording` (keeps the last `MAX_RECORDINGS` = 30)
- `videoFiles.ts`: `saveVideoFile`, `loadVideoFile`, `deleteVideoFile` (keyed by Stunde id)
- `talks.ts`: `useTalks` (`save`, `remove`; keeps `MAX_TRANSCRIPTS`)

**Files:** `index.ts` — persisted device store · `recordings.ts` — voice recordings · `videoFiles.ts` — video files · `talks.ts` — transcripts

**State & data:**
- `localStorage deutschpfad.device` (v1), `deutschpfad.talks` (v1)
- IndexedDB `deutschpfad-recordings` / `recordings`, `deutschpfad-videos` / `files`
- Nothing here is synced or exported. Progress is NOT here (`src/store`); AI keys are in `services/ai`.

**Depends on / used by:** zustand, `domain/conversation`. Used by `services/{theme,tutor}`, `features/{settings,study,course,listen,videos,tutor,me,speaking}`.

**Rules & gotchas:**
- Never upload, export or commit anything stored here (private video links, recordings).
- IndexedDB may be missing (private mode): recordings are then silently not kept.
- Attaching a link replaces a stored file; both reset the resume position.

**Tests:** No own unit tests; `npm run e2e -- e2e/pronunciation.spec.ts e2e/talk.spec.ts`
**Status / TODO:** Working.
**Last updated:** 2026-12-28 · commit 4cb728f
