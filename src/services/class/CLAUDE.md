# src/services/class — class videos and teacher's notes (PRIVATE content)

**Purpose:** Load the owner's private class file, or unlock the encrypted public copy with the class code.
**User flow / routes:** `#/me/class` (code entry, Forget class code), `#/class/:unit`, `#/session/:unit`, `#/course`.

**Entry points (`index.ts`):**
- `initClass(savedCode, onStale)` — once at start-up
- `unlockClass(code)` → `{ok: true, code}` or `{ok: false, reason: "wrong" | "missing" | "crypto"}`
- `forgetClass()`, `hasClassMaterials(state, unitId)`, `useClass` (`ready, data, lockedUnits, stale`)
- `codeVariants(input)` (as typed + lower-case first letter), `embedUrl(share)`

**Files:** `index.ts` — load, decrypt (PBKDF2-SHA256 → AES-GCM), state · `code.test.ts` · `embed.test.ts`

**State & data:**
- The code is kept in the app store (`classCode` in `localStorage deutschpfad.store`), not here. It is **device-only**: stripped before upload and ignored by merge.
- `public/class-locked.js?v=<lock id>`, downloaded only when a code is saved or tried; then cached by the service worker (`class-materials`, CacheFirst).
- `class-private.js` only in the dev server and `npm run build:private`.
- Build constants `__CLASS_UNITS__`, `__CLASS_LOCK_ID__`; `VITE_PRIVATE`.

**Depends on / used by:** zustand, Web Crypto (needs https or localhost). Used by `main.tsx`, `features/{videos,class,session,course}`. Built by `tools/make_private.py` + `tools/lock_class.mjs`.

**Rules & gotchas:**
- Never commit, print or log class codes, share links, video keys or `private/`. `npm run privacy` checks. Never print `public/class-locked.js`.
- Tests use fake data only (`tools/test/make-class-fixture.mjs`).
- A wrong saved code is forgotten only when decryption really fails, never on a network error (retried on `online`).
- A re-lock changes the URL; learners must enter the new code.
- Only Awesome Screenshot links become embeds here (other video links: `domain/videoLink`).

**Tests:** `npx vitest run src/services/class` · `npm run e2e:class` (production build under `/deutschpfad/`)
**Status / TODO:** Unlock is per device; syncing the unlock with the account is not built.
**Last updated:** 2026-12-28 · commit 4cb728f
