# src/services/theme — light / dark / follow system

**Purpose:** Turn the device's theme choice into `data-theme` on `<html>`.
**User flow / routes:** Choice in `#/me/settings`; applies everywhere.

**Entry points (`index.ts`):** `initTheme()` (once, before first render; follows system and setting changes), `resolveTheme(choice, systemDark)` (pure).

**Files:** `index.ts` · `theme.test.ts`

**State & data:** Choice is `theme` in `services/device` (`localStorage deutschpfad.device`), not synced. Also sets `color-scheme` and `<meta name="theme-color">`.

**Depends on / used by:** `services/device`. Used by `main.tsx`.

**Rules & gotchas:**
- CSS reads only the attribute: dark rules are `:where([data-theme="dark"]) …`.
- The theme-color values are hard-coded here; change them together with the CSS and the PWA manifest (`vite.config.ts`).

**Tests:** `npx vitest run src/services/theme`
**Status / TODO:** Working.
**Last updated:** 2026-12-28 · commit 4cb728f
