# audio — the one player for multi-line audio
**Purpose:** Play/Pause, Stop, previous/next/replay line and 1× / 0.75× for dialogues, stories, Play all and Listen → repeat.
**User flow / routes:** no route. A bar inside the screen's bottom ActionBar (WordsStep shows it inline in a card).
**Entry points:**
- `usePlaylist(items, events?) → Playlist` — items `{text, male?, gapAfterMs=450}`; events `onLine`, `onHeard`, `onEnd`, `onHalt`, `endOnInterrupt`; returns `pos`, `speed`, `count`, `play(from?)`, `playLine(i)`, `pause`, `stop`, `prev`, `next`, `replay`, `toggleSpeed`.
- `PlayerBar({ pl, label?, extra? })` — the controls; `extra` sits next to the speed chip.
**Files:**
- `usePlaylist.ts` — state around `audio.playSequence`.
- `PlayerBar.tsx` — UI.
**State & data:** local React state only (position, speed); nothing persisted.
**Depends on / used by:** `domain/playlist` (pure rules), `services/audio`.
Used by `listen/ListenPage`, `lesson/WordsStep`, `lesson/PhrasesStep`, `exercises/NewTypes` (Dialogue).
**Rules & gotchas:**
- Never two sounds at once: other audio or `audio.stop()` cancels the sequence → "paused" on that line (idle with `endOnInterrupt`).
- `quiet` ref stops our own cancel from overwriting the new state.
- Unmount cancels the sequence.
- Media controls and the speed chip stay `dir="ltr"` in Arabic.
- Specs use `data-player="toggle"` / `"stop"`: keep them.
- German voices only (`services/audio/providers.ts`). Every UI string (`t.player.*`) in en.ts + ar.ts.
**Tests:** `npx vitest run src/domain/playlist.test.ts src/services/audio/audio.test.ts`
`E2E_PORT=4183 npx playwright test e2e/player.spec.ts e2e/audioStop.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
