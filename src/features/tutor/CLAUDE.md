# tutor — AI chat and AI key setup
**Purpose:** optional German chat with a teacher persona; setup of the learner's own AI key.
**User flow / routes:**
- `#/tutor` — chat (from Practice when ready, or AI setup). Not ready → link to setup + copy prompt.
- `#/me/ai` — provider, key, model (`#/settings/ai` redirects).

**Entry points:**
- `TutorPage()`, `AiSetupPage()`.
- `learnerContext()` → level, finished lessons, current lesson, weak words (nothing personal).

**Files:**
- `TutorPage.tsx` — chat, modes, dictation, `learnerContext`.
- `AiSetupPage.tsx` — key and model form.

**State & data:**
- `services/tutor`: `useTutor` (persisted `deutschpfad.tutor`, last 40 messages), `useTutorReady`.
- `services/ai/keys`: session by default; "Remember on this device" uses localStorage.
- `useDevice.ai` (provider, models).

**Depends on / used by:**
- `services/ai/providers`, `services/claude/runtime.getDictation`, `services/audio`, `ai/CopyPrompt`.
- `domain/aiModels`, `lessonStatus`.

**Rules & gotchas:**
- The site must stay fully useful without AI.
- Keys go only to their provider; never logged, exported or committed.
- AI output is rendered as text; only `**bold**`, `>` German lines and `✏️` are styled.
- Explain that API use is billed separately.

**Tests:**
- `npx vitest run src/domain/aiModels.test.ts src/services/ai/sse.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/flow.spec.ts -g "AI tutor"`

**Status / TODO:** `useTutor.pending` ("Ask the tutor why") is read here but nothing in the code sets it.
**Last updated:** 2026-12-28 · commit 4cb728f
