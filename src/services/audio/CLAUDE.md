# src/services/audio — German audio: provider chain, one player, one stop

**Purpose:** Play German text with the best CORRECT German audio available, or say it is unavailable. Also answer sound effects.
**User flow / routes:** Every screen with audio (lessons, study, exercises, listen `#/listen/:unit`, speaking); QA page `#/dev/audio-check` (dev + private build).

**Entry points (`index.ts`):**
- `audio.play(text, {slow, male, rate, onEnd})`, `playSequence(items, callbacks)` / `playAll(texts, onDone)` → stop function
- `audio.stop()`, `audio.later(ms, fn)`, `audio.state()`, `audio.preload(packId)`, `audio.preloadTexts(texts)`, `audio.playWith(provider, text)` (QA)
- `configureAudio({rate, voice})`, `onAudioFailure(fn)`, `useAudioState`; `sfx.right()/wrong()`, `setSfx(on)`

**Chain (first that can play wins):** pack → TTS Worker → Claude voice (`CLAUDE_TTS_APPROVED = false`; QA page only) → German browser voice → `onAudioFailure("unavailable")`.

**Files:**
- `index.ts` — public API, sequences, cancellation, hidden-tab stop
- `providers.ts` — the four providers, pack loading, `TTS_URL`, `ttsUrl`
- `player.ts` — the one shared `<audio>` element, iOS unlock, 8 s stall timeout
- `tts.ts` — browser speech, German voices only
- `manifest.ts` — index of recorded clips (`src/content/audio/manifest.json`); male clips are `m:<text>`
- `wav.ts` — PCM → WAV (pack slices; also used by `services/speech`)
- `sfx.ts` — synthesised right/wrong tones
- `audio.test.ts`

**State & data:** Memory only here (decoded packs, blob URLs). Service-worker caches `audio-packs` and `tts-clips` (configured in `vite.config.ts`). Env: `VITE_TTS_URL` (empty = no Worker).

**Depends on / used by:** `domain/germanSpeech`, content manifest, `services/claude`. Used by `main.tsx`, `app/Layout`, `shared/ui/Say`, most features, `services/speech/assess`.

**Rules & gotchas:**
- German only. Never a non-German voice, not even as a fallback; no "Multilingual" voices.
- `audio.stop()` is THE central stop: call it in every Next / Continue / Got it handler and on route change (`Layout`, layout effect). It also runs on hidden tab and `pagehide`.
- Delayed auto-play uses `audio.later()`, never a bare `setTimeout`.
- UI calls only `audio` / `sfx`, never a provider or its own `<audio>` for German.
- The public CSP allows media from `'self' blob: https:` only — never `data:` (the iOS unlock clip is a blob URL).
- Every playable item must say what the screen shows. After changing German content, run `npm run audio`.

**Tests:** `npx vitest run src/services/audio src/content/audioItems.test.ts` · `npm run audio:check` · `npm run e2e -- e2e/audioStop.spec.ts e2e/germanAudio.spec.ts e2e/audioCheck.spec.ts e2e/player.spec.ts`
**Status / TODO:** Worker not deployed (U7.3). Claude voice awaits the owner's German QA.
**Last updated:** 2026-12-28 · commit 4cb728f
