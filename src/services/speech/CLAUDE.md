# src/services/speech — microphone: recognition, recording, scoring

**Purpose:** Patient German speech recognition, voice recording, and optional detailed pronunciation scoring.
**User flow / routes:** "Say it" in lessons/study/exercises, `#/speak`, `#/talk`, `#/test`, Settings (scoring consent).

**Entry points:**
- `recognizer.ts`: `listenGerman({onPartial, expectedWords, profile})` → `{result: Promise<string[]>, stop(), abort()}`; `recognitionSupported()`. Web Speech (`de-DE`), or Claude dictation inside Claude.
- `recorder.ts`: `recordingSupported()`, `startRecording(maxMs)` → `{result: {url, blob}, stop()}`
- `assess.ts`: `initAssess()`, `useAssess` (`available, demo`), `assessPronunciation(blob, reference, timeoutMs, browserResult)` → `Assessment | null`, `toWav16k(blob)`

**Files:** `recognizer.ts` (+ `recognizer.test.ts`) · `recorder.ts` · `assess.ts`

**State & data:** Nothing stored here (recordings are kept by `services/device/recordings`). Env: `VITE_TTS_URL` (Worker `/health`, `POST /assess`), `VITE_ASSESS_MOCK=1`; dev only `localStorage dp.assessMock`.

**Depends on / used by:** `domain/{listening,assessment,speech}`, `services/claude`, `services/audio/{providers,wav}`. Used by `main.tsx`, `features/{speaking,lesson,study,practice,session,settings}`.

**Rules & gotchas:**
- Timing rules live in `domain/listening.ts`: profiles `reading` (default) and `recall`. The session restarts if the browser ends early; tap-to-stop always works.
- One microphone turn at a time: a new `listenGerman` aborts the previous one.
- Audio is sent to the Worker only after the learner's consent; callers must check it.
- Demo scores must be labelled "Demo score".
- The caller revokes recording object URLs.
- Speech feedback is strict: "great" only when every word is right.

**Tests:** `npx vitest run src/services/speech` · `npm run e2e -- e2e/speech.spec.ts e2e/scoring.spec.ts e2e/pronunciation.spec.ts`
**Status / TODO:** Real Azure scoring waits for U7.2/U7.3.
**Last updated:** 2026-12-28 · commit 4cb728f
