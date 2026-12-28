# ai — "Practise with your AI"
**Purpose:** opens the learner's own ChatGPT / Claude / Gemini with a teacher prompt for a lesson (no AI cost for us). No API calls here.
**User flow / routes:** no route. Card shown on the lesson Done step, path block end (`study/StudyPage`), Talk fallback, Tutor and AI setup pages.
**Entry points:**
- `AskAI({ lesson })` — card: copy prompt, three provider buttons, show prompt, study-sheet link.
- `openInAi(provider, name, prompt, t)` — copies, opens a new tab, toasts the result.
- `copy(text): Promise<boolean>` — clipboard with `execCommand` fallback.
- `CopyPrompt()` — AskAI for the next lesson (else the last one).
**Files:**
- `AskAI.tsx` — card, `copy`, `openInAi`.
- `CopyPrompt.tsx` — picks the lesson.
**State & data:** `useApp` (`nextLesson`, `weakCardIds` — up to 8 weak words, read once from `getState()`). Nothing persisted.
**Depends on / used by:** `domain/aiPrompt` (`lessonPrompt`, `aiLink`, `AI_PROVIDERS`), `content.studyPagePath`, toast.
Used by `lesson/DoneStep`, `study/StudyPage`, `speaking/TalkPage`, `tutor/TutorPage`, `tutor/AiSetupPage`; `openInAi` by `explain/Explain`; `copy` by `speaking/RecordingsPage`.
**Rules & gotchas:**
- Copy must start synchronously inside the tap, before the new tab takes focus.
- Keep prompts short (< ~1,400 chars; enforced in `domain/aiPrompt`).
- Gemini cannot be prefilled: the learner pastes.
- Every UI string in en.ts + ar.ts.
- Own-key AI is elsewhere: `services/ai`, `services/tutor`.
**Tests:** `npx vitest run src/domain/aiPrompt.test.ts`
`E2E_PORT=4183 npx playwright test e2e/askAi.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
