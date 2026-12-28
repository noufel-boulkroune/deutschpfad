# explain — "Explain this"
**Purpose:** explains a word, phrase, grammar box or wrong answer: saved explanation first, then optional AI with follow-ups.
**User flow / routes:** no route. A button opens a dialog.
**Entry points:**
- `ExplainButton({ target, lessonId?, compact? })` — button + panel.
- `ExplainPanel({ target, lesson, onClose })` — the dialog.
- `lessonFor(id)` — lesson or pack by id (for grounding).
- `lessonIdFromKey(key)` — lesson/pack id inside an exercise key.
**Files:**
- `Explain.tsx` — everything (includes private `StaticExplanation`).
**State & data:** local chat state; `useTutorReady`, `aiComplete` (`services/tutor`). Nothing persisted.
**Depends on / used by:** `domain/explain` (`ExplainTarget`, `explainRequest`, `explainLinkPrompt`, `correctAnswer`), `domain/sounds.soundTip`, `content`, `ai/AskAI.openInAi`, `shared/ui/Dialog`.
Used by `exercises/ExerciseRunner`, `lesson/WordsStep`, `PhrasesStep`, `GrammarStep`.
**Rules & gotchas:**
- AI output is plain text only, never HTML.
- Without AI: offer the question to the learner's own ChatGPT / Claude / Gemini.
- Closing aborts the request and calls `audio.stop()`; a late reply after Stop is ignored.
- A failed turn is dropped from history so two user messages never follow each other.
- Keep the single effect for ask + abort (React dev double-mount).
- Static explanations are saved content, never generated live.
- Every UI string in en.ts + ar.ts.
**Tests:** `npx vitest run src/domain/explain.test.ts`
`E2E_PORT=4183 npx playwright test e2e/explain.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
