# src/shared/i18n — interface languages (English, Arabic)

**Purpose:** UI strings and helpers to pick the learner's language.

**User flow / routes:** none. Language = `settings.lang` (Arabic is RTL).

**Entry points (`index.ts`):**
- `useT()` → the `Messages` dictionary (`t.home`, `t.reviewDue(3)`).
- `useL()` / `localize(lang, text)` → `{en, ar}` content text; German strings pass through; falls back to `en`.
- `useMeaning()` → meaning of an `Entry`.
- `useLang()`, `messages(lang)` (non-hook).

**Files:**
- `en.ts` — source of keys; `Messages` type
- `ar.ts` — Arabic, typed as `Messages`
- `index.ts` — hooks and `localize`

**State & data:**
- `en.ts` defines the keys; `ar.ts` must match (TypeScript enforces it).
- Values are strings, nested objects, or functions for counts and names.
- Arabic number agreement is written inline in each `ar.ts` function (1 · 2 dual · 3–10 plural · 11+ singular); there is no shared helper.

**Depends on / used by:** `store` (`useApp`, `Lang`), `content/types` (`Text`). Used by `features`, `app`, `shared/ui`.

**Rules & gotchas:**
- Every UI string goes in both files; no hard-coded text in views.
- Use the same name for a feature everywhere ("Continue", "Practice", "Repeat words").
- Counted nouns in Arabic need the agreement forms above, not just `${n} …`.
- Mixed Arabic + German text: render with `Rich` (`shared/ui`) to keep word order.
- A new language = a dictionary + a value in `Lang` (`store/types.ts`); `localize` and content `{en, ar}` would need it too.
- Keep wording short and beginner-friendly; no broken-streak or guilt messages.

**Tests:** `npm run typecheck` (key parity); layouts in EN + AR via `npm run e2e`.

**Status / TODO:** nothing recorded.

**Last updated:** 2026-12-28 · commit 4cb728f
