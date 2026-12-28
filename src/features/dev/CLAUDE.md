# dev — owner-only pages: German audio QA + design system preview
**Purpose:** not for learners. The owner listens to tricky German items through each audio provider to catch any non-German accent.
**User flow / routes:** `#/dev/design` — design system preview (tokens read live, type scale, every shared component, feedback sheet inside a `.ds-frame`, light/dark side by side via nested `data-theme`). `#/dev/audio-check` — only when `import.meta.env.DEV` or `VITE_QA=1` (private build). Status card, "listen to one lesson", then the `AUDIO_QA` groups; one ▶ per provider (pack, worker, claude, browser).
**Entry points:**
- `AudioCheckPage()` — route component.
- `DesignPage()` — route component (strings under `t.design`).
**Files:**
- `AudioCheckPage.tsx` — page + private `QaTable`.
- `DesignPage.tsx` — design system preview.
**State & data:** local state only (cells: playing / played / n/a, slow toggle, lesson pick).
**Depends on / used by:** `services/audio` (`audio.playWith`, `tts`, `TTS_URL`, `CLAUDE_TTS_APPROVED`), `services/claude/runtime`, `domain/audioQa`, `content/audioTexts.collectAudioTexts`.
**Rules & gotchas:**
- The Claude voice is enabled in the app only after passing here (`CLAUDE_TTS_APPROVED`).
- A lesson's list must match what `npm run audio` voices (same `collectAudioTexts`).
- A tap interrupted by another tap leaves the cell unmarked, not "n/a".
- Keep it out of the public build.
- UI strings are under `t.qa` in en.ts + ar.ts.
**Tests:** `npx vitest run src/content/audioItems.test.ts` · `E2E_PORT=4183 npx playwright test e2e/design.spec.ts`
`E2E_PORT=4183 npx playwright test e2e/audioCheck.spec.ts`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · Phase 1 (design system)
