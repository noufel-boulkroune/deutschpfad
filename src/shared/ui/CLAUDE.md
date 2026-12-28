# src/shared/ui — small shared components

**Purpose:** Building blocks used across screens.

**User flow / routes:** none.

**Entry points / Files:**
- `PageIntro.tsx` — `PageIntro({title, hint, children})`: title + "what to do here" line
- `BackLink.tsx` — `BackLink({to, label})`: "‹ Back" on sub-pages (arrow flips in RTL)
- `Dialog.tsx` — modal / bottom sheet: focus trap, Escape, restores focus, sets `body.modal-open`
- `Icon.tsx` — `Icon({name})`, inline SVG set (`IconName`), `aria-hidden`
- `Say.tsx` — `PlayButton`, `ListenButtons`, `usePlaying(text)` (plays via `services/audio`)
- `Rich.tsx` — `Rich({text})` keeps Latin runs LTR inside Arabic; `De` = German with `lang="de" dir="ltr"`
- `Progress.tsx` — `ProgressBar({value: 0–1, slim})`, `ScoreRing({value: 0–100, label})`
- `Visual.tsx` — colour swatch / emoji / digits cue (decorative)
- `toast.tsx` — `toast(msg)` (2.6 s) and `<Toaster/>` (`aria-live`)
- **Design system (Phase 1, 2026-12-28) — build new screens only from these:**
  - `Button.tsx` — `Button({variant: primary|secondary|ghost|destructive, size: sm|md|lg, icon, iconEnd, to?})`; one primary per screen; `lg` = full-width main action; `to` renders a Link
  - `Card.tsx` — `Card({tone: raised|quiet|outline, pad: sm|md})`
  - `ListRow.tsx` — `ListGroup` + `ListRow({icon, title, sub, trailing, to|onClick, current})`, whole row tappable, ≥ 56 px
  - `Chip.tsx` — `Chip({selected, onClick})` (aria-pressed) and `Tag({tone: neutral|good|warn|new})` (status, not tappable)
  - `EmptyState.tsx` — icon + title + text + optional action
  - `Skeleton.tsx` — loading placeholder (`lines` or `height`)
  - `StepDots.tsx` — step x of y as dots with an aria-label
  - Sheet = `Dialog`, PlayerBar = `features/audio`, FeedbackBanner = `features/exercises/FeedbackSheet`, ProgressBar/Ring = `Progress.tsx`, AudioButton = `Say.tsx`
  - Live preview of all of them: `#/dev/design` (`features/dev/DesignPage.tsx`)

**State & data:** only the toast's own tiny Zustand store (not persisted).

**Depends on / used by:** `shared/i18n`, `services/audio` (`Say`), `content/types` (`Visual`), `react-router` (`BackLink`). Used by `features` and `app`.

**Rules & gotchas:**
- Every page has a `PageIntro` (exception: Learn), sub-pages a `BackLink`.
- On practice screens all controls go in the bottom `ActionBar`, which lives in `features/exercises/ActionBar.tsx` (with `BarRow`), not here; `FeedbackSheet` is beside it. `sticky` is for intro screens.
- Labels ≥ 13 px, touch targets ≥ 44 px.
- Styles are global (`src/styles/global.css`) and use only tokens from `src/styles/tokens.css` (see `src/styles/CLAUDE.md`); dark mode comes from the tokens, no per-component dark rules.
- German inside Arabic text: wrap it in `<De>` (Rich.tsx), otherwise „?“ and „!“ jump to the wrong side.
- `Icon` uses `dangerouslySetInnerHTML` on its own constant paths only; never pass it outside input.
- Icon-only buttons need an `aria-label`.
- Audio must stop when the learner moves on (`audio.stop()`); delayed plays use `audio.later()`.

**Tests:** no unit tests here; covered through `npm run e2e`.

**Status / TODO:** nothing recorded.

**Last updated:** 2026-12-28 · Phase 1 (design system)
