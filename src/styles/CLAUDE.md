# src/styles — design tokens + global styles

**Purpose:** The look of the whole site: one set of tokens (colour, type, space, shape) and the component styles built on them.

**User flow / routes:** none. Live preview of every token and component: `#/dev/design` (dev or `VITE_QA=1` builds).

**Entry points / Files:**
- `tokens.css` — the ONLY place colours, fonts, type scale, spacing, radii and motion are defined. Light by default; dark = `:where([data-theme="dark"])` (zero specificity; light is `:where(:root)`, so dark wins when set; any element with `data-theme` re-themes its subtree) + an identical system-dark fallback `:root:not([data-theme])`.
- `global.css` — components grouped by feature, using only `var(--…)` tokens.
- `tokens.test.ts` — WCAG AA 4.5:1 for every text/background pair in light AND dark; fallback = dark; dark is charcoal, not navy; no hex colours in `global.css`.

**Palette (owner decision 2026-12-28):** warm paper `--bg #faf8f4`, white `--surface`, ink `#1f2328`, one green `--brand #2e7d5b` (text on tints: `--brand-strong #25664a`), logo yellow `--accent #f2b705` only as a fill or highlight (never text on light; yellow-family text = `--accent-ink`). Dark: charcoal `#16181d / #1e2128 / #272b33`, light green buttons with dark text. No navy, no large blue areas (`--info` only for small info marks).

**Fonts:** Atkinson Hyperlegible Next (variable, Latin incl. ä ö ü ß) + IBM Plex Sans Arabic 400/600, self-hosted via @fontsource (imported in `src/main.tsx`, precached by the PWA: `woff2` in workbox globPatterns). CSP `font-src 'self'`.

**Depends on / used by:** `services/theme` sets `data-theme`; everything in `features` and `shared/ui` uses these classes.

**Rules & gotchas:**
- Phase 8 (2026-12-29): `.hint` (PageIntro's "what to do here") is a quiet muted line, not a coloured banner; tab labels 13 px+; pages fade in (opacity only — never animate `transform` on wrappers of fixed bars).
- Never write a hex colour in `global.css` (the test fails). Add a token instead, add it to both themes and to the `PAIRS` list in `tokens.test.ts` if text sits on it.
- Filled coloured chips use `color: var(--bg)` (light text in light mode, dark text in dark mode); primary buttons `--brand` + `--on-brand`; neutral filled (selected chip/tab) `--ink` + `--bg`.
- Focus rings use `--focus` (green), never yellow (too little contrast on white).
- No `backdrop-filter` / `transform` / `filter` on `header`: it would trap the fixed bottom tabs inside the header.
- Labels ≥ 13 px, touch targets ≥ 44 px (`--tap`), reading width `--read`.
- Dark-only overrides per component are no longer needed: tokens switch. Add one only if a component truly differs.

**Tests:** `npx vitest run src/styles` · screenshots: `npm run screens`.

**Status / TODO:** Phase 1 done (tokens, fonts, restyle). Later phases move screens onto the shared components in `shared/ui`.

**Last updated:** 2026-12-29 · Phase 8 (polish)
