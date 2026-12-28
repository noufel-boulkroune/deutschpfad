# src/shared/hooks — shared React hooks

**Purpose:** Hooks used by several features (currently one).

**User flow / routes:** none.

**Entry points:** `useKeys(map, active = true)` — desktop keyboard shortcuts, e.g. `useKeys({ Enter: next, " ": play, "1": pick })`. Falsy entries are ignored; returns nothing.

**Files:**
- `useKeys.ts` — one `keydown` listener on `window`

**State & data:** none.

**Depends on / used by:** React only. Used by exercises, ladder and card screens, lesson practice and `FeedbackSheet`.

**Rules & gotchas:**
- Ignores events with Meta / Ctrl / Alt.
- Ignores all keys, Enter included, while focus is in an input, textarea or select (forms handle Enter).
- Silent while a dialog is open (`body.modal-open`, set by `shared/ui/Dialog`).
- Enter / Space on a focused button are left to the button.
- A handled key calls `preventDefault()`.
- The map may change every render; the listener is only re-added when `active` changes.
- Two mounted hooks with the same key both fire.

**Tests:** no unit tests here; covered through `npm run e2e`.

**Status / TODO:** nothing recorded.

**Last updated:** 2026-12-28 · commit 4cb728f
