# settings — preferences and backup
**Purpose:** language, theme, audio speed/voice, sounds, scoring, new words, reset skipped, export/import/reset.
**User flow / routes:** `#/me/settings` (`#/settings` redirects).

**Entry points:**
- `DailyGoalSetting()` — optional daily goal Off / 5 / 10 / 15 / 20 min (`settings.dailyGoal`, synced with the other settings).
- `SettingsPage()` — the page.
- `NewWordsSetting()` — auto or fixed new words per block (used only inside this file).
- `useBackup()` → `{ doExport, doImport(file) }`.

**Files:**
- `SettingsPage.tsx` — page.
- `backup.ts` — download / import the progress JSON.

**State & data:**
- `useApp`: `settings`, `setSettings` (lang, rate, voice, sfx, pronScoring, newWords), `resetProgress`, `resetSkipped`, `exportData`, `importData`.
- Settings sync: newest `settings.updatedAt` wins.
- `useDevice`: `theme`, `setTheme` (device only).
- `tts` voices; `useAssess` (scoring toggle only with real, non-demo scoring).

**Depends on / used by:**
- `skip/SkipSheet.itemsOf`, `domain/plan.NEW_WORDS_OPTIONS`, `services/audio`, `services/speech/assess`.
- `me/MePage` uses `useBackup`.

**Rules & gotchas:**
- "Reset progress" needs two taps within 4 s.
- Export never includes device-only data (own videos, AI keys, intro).
- Voices offered come from the German-only `tts` service.
- Strings in `en.ts` + `ar.ts`.

**Tests:**
- `npx vitest run src/store src/services/theme/theme.test.ts src/domain/plan.test.ts`
- `E2E_PORT=4183 npx playwright test e2e/ux.spec.ts e2e/skip.spec.ts`

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-29 · Phase 3 (daily goal)
