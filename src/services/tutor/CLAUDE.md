# src/services/tutor — optional AI tutor and shared AI replies

**Purpose:** The "Frau Lehmann" tutor, plus `aiComplete`, the one entry for any AI reply.
**User flow / routes:** `#/tutor` (from Practice), `#/me/ai`, "Explain this", `#/search` "Ask the teacher", speaking coach, `#/talk`.

**Entry points (`index.ts`):**
- `aiComplete(system, history, {onText, signal})` → reply; throws `AiError`
- `tutorBackend()` → built-in Claude `sample`, else own key, else `null`
- `tutorInstructions(mode, learnerContext)`; modes `intro, chat, correct, quiz, cafe, office`
- `sendToTutor`, `stopTutor`, `startTutor`, `resetTutor`, `useTutor`, `useTutorReady`, `initTutor()`

**Files:** `index.ts`

**State & data:** `localStorage deutschpfad.tutor` (mode + last 40 messages); device-only. Up to 30 earlier messages are sent with a request.

**Depends on / used by:** `services/{ai,claude,device}`, `domain/aiModels`. Used by `main.tsx`, `features/{tutor,explain,search,exercises,practice,speaking}`.

**Rules & gotchas:**
- The site must be fully useful with no backend.
- The system prompt holds no personal details.
- Replies are plain text (`features/tutor/TutorText`), never HTML.
- A1 only, learn first, one question at a time, corrected German first.
- `signal` and abort apply to own-key calls; the built-in `sample` call is not aborted.

**Tests:** No own unit tests; `npm run e2e -- e2e/explain.spec.ts e2e/talk.spec.ts e2e/search.spec.ts`
**Status / TODO:** Working.
**Last updated:** 2026-12-28 · commit 4cb728f
