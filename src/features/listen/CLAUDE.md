# listen — Listen & read for one Stunde
**Purpose:** a two-voice dialogue (dictation + 3 questions) and a mini story with karaoke, tap-a-word meaning and questions.
**User flow / routes:** `#/listen/:unit` (no data → first unit that has it). Tabs Dialogue / Story. Dialogue: "Listen" (lines hidden, tap to reveal) or "Listen + read". Heard or all answered → `NextInline`.
**Entry points:**
- `ListenPage()` — route component.
**Files:**
- `ListenPage.tsx` — page, `DialogueView`, `StoryView`, `DictationLine`, `Questions`, `useLogListen`.
**State & data:** `useApp`: `logActivity({listened})`, `logUnitListen(unit, sec)`, `markPlanDone("listen")`. `useDevice`: `listenMode`, `setListenMode` (device only). Content: `getListening`, `allListening`. Answers are not saved.
**Depends on / used by:** `audio/usePlaylist` + `PlayerBar`, `next/NextInline`, `exercises/ActionBar`, `course/unitLabel`, `domain/dictation`, `domain/progress.wordTimings`, `content/audioTexts.storyWords`.
Linked from `session/ClassSessionPage`, `practice/PracticeHub`, the next-step engine.
**Rules & gotchas:**
- Speaker B = male voice (`male: true`); German voices only.
- `WORD_SPLIT` must match `storyWords`, or tapped words have no recording.
- Listening time counts only lines heard to the end.
- `audio.stop()` on tab switch and unmount; karaoke timers cleared on halt (they only highlight).
- Data lives in `content/levels/a1.1/listening/*.json`; run `npm run audio` after changing German.
- Specs use `data-listen="listen" | "read" | "text"`.
- Player in the ActionBar; dictation Check and answers are inline in the page.
- Every UI string in en.ts + ar.ts.
**Tests:** `npx vitest run src/domain/playlist.test.ts src/domain/dictation.test.ts src/domain/progress.test.ts`
`E2E_PORT=4183 npx playwright test e2e/listen.spec.ts e2e/player.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
