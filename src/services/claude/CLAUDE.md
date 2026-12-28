# src/services/claude — bridge to the Claude artifacts runtime

**Purpose:** Access `window.claude` capabilities, which exist only in the owner's private Claude-hosted copy.
**User flow / routes:** `#/tutor`, `#/talk` (private copy only), `#/dev/audio-check`, speech recognition.

**Entry points (`runtime.ts`):** `inClaude()`, `getSample()` → `SampleFn | null` (AI replies), `getDictation()` → `Dictation | null`. Both are memoised and resolve `null` when unavailable. The `tts` capability is requested in `services/audio/providers.ts`.

**Files:** `runtime.ts` — types and capability loading

**State & data:** None stored. No env vars.

**Depends on / used by:** Nothing. Used by `services/{tutor,speech,audio}`, `features/{tutor,speaking,dev}`.

**Rules & gotchas:**
- On the public site `window.claude` is undefined: every feature that needs it must stay hidden or show its static alternative ("Practise with your AI").
- Always go through `inClaude()` / these getters.
- Claude voice must speak `de-DE` explicitly and stays off until German QA approves it.

**Tests:** No own tests; covered by `npm run check` (typecheck) and features that use it.
**Status / TODO:** Working.
**Last updated:** 2026-12-28 · commit 4cb728f
