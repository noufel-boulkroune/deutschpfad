# speaking — say it, drills, recordings, conversation
**Purpose:** speaking practice with word-by-word feedback.
**User flow / routes:**
- `#/speak` — sound drills (6 items); `?start=today` starts today's drill.
- `#/recordings` — pick up to 3 recordings to send to the teacher.
- `#/talk` — voice conversation (Claude-hosted copy only; elsewhere `AskAI`).

**Entry points:**
- `useSpeech(target, onResult?, {replayOnMiss?, profile?})` → `Speech` state + `toggle`.
- `MicButton`, `SpeechResult`, `SpeakCheck` (inline), `RecordCompare` (record and compare by ear).
- `PronLoop({item, drill?, onDone(passed)})` — listen → repeat → score → compare.
- `SpeakPage()`, `RecordingsPage()`, `TalkPage()`.

**Files:**
- `SpeakCheck.tsx` — shared mic components.
- `PronLoop.tsx` — pronunciation loop.
- `SpeakPage.tsx` — drills. `RecordingsPage.tsx` — share/download. `TalkPage.tsx` — conversation.

**State & data:**
- `useApp`: `settings.pronScoring`, `logActivity({spoken})`, `skills`, `recordExercise`, `markPlanDone("speak")`, `mistakes`.
- Device only: `services/device/recordings` (IndexedDB), `services/device/talks` (localStorage store).

**Depends on / used by:**
- `services/speech/*` (recognizer, recorder, assess), `services/audio`, `services/tutor`.
- `domain/speech`, `pronunciation`, `assessment`, `soundTips`, `conversation`, `recordingShare`.
- `ai/AskAI`, `next/CompletionCard`.
- `SpeakCheck.tsx` is used by `exercises/Speak`, `lesson/PhrasesStep`, `practice/`, `study/IntroBuilder`.

**Rules & gotchas:**
- Strict verdict: "great" only when every word is right.
- Listen profiles: `reading` (text shown) or `recall` (from memory).
- `audio.stop()` before the mic opens; old turns are dropped with a turn counter.
- Azure scoring only with consent; demo scores are labelled and only in `PronLoop`.
- `PronLoop` plays the learner's recording with its own `new Audio()`: `audio.stop()` does not stop it (use `stopOwn`).
- Nothing is uploaded by the recordings page.

**Tests:**
- `npx vitest run src/domain/speech.test.ts src/domain/pronunciation.test.ts src/domain/assessment.test.ts src/domain/conversation.test.ts src/domain/recordingShare.test.ts src/domain/listening.test.ts src/services/speech`
- `E2E_PORT=4183 npx playwright test e2e/pronunciation.spec.ts e2e/speech.spec.ts e2e/scoring.spec.ts e2e/listening.spec.ts e2e/talk.spec.ts`

**Status / TODO:** real Azure scoring needs the Worker key; until then only the demo.
**Last updated:** 2026-12-28 · commit 4cb728f
