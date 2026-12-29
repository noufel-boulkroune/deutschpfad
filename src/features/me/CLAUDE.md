# me — the learner's own page
**Purpose:** who you are, where progress is kept, and the way to progress, words, class, settings, AI and about.
**User flow / routes:** `#/me` (tab "Me"). `#/more` redirects here. Sub-pages live in other folders.

**Entry points:**
- `MePage()` — name/avatar header, hint, `AccountCard`, menu, `Resources`.
- `AccountCard()` — accounts off: "saved on this device" + Export/Import; on: sign in, or sync status + manage/sign out.
- `MyLinks()` — the learner's own class links (list, add, remove). Rendered by `videos/VideosPage`, not by `MePage`.

**Files:**
- `MePage.tsx` — everything above.

**State & data:**
- `useApp`: `links`, `addLink`, `removeLink` (synced; newest list wins via `meta.linksAt`).
- `useDevice`: `intro.name` (device only).
- `useSync`: `email`, `status`; `signOut`, `syncConfigured` (`services/sync`).

**Depends on / used by:**
- Uses `settings/backup` (`useBackup`), `services/sync`, `services/device`.
- Used by router; `videos/VideosPage` imports `MyLinks`.
- Menu targets: `/me/progress`, `/words`, `/me/class`, `/me/settings`, `/me/ai`, `/about`; `/dev/audio-check` (dev or `VITE_QA=1`).

**Rules & gotchas:**
- Phase 7 (2026-12-29): no hint banner on Me (the page explains itself); owner tools (dev / private build) list the audio check and the design system preview `#/dev/design`.
- The account card is always visible; accounts stay optional.
- A link href is used only if it starts with `http(s)://`, else `#`.
- Every UI string in `en.ts` + `ar.ts`; e-mail and URLs are `dir="ltr"`.

**Tests:**
- No unit tests of its own.
- `E2E_PORT=4183 npx playwright test e2e/ux.spec.ts e2e/account.spec.ts`
- Accounts-off card: `npm run e2e:pwa` (`e2e-pwa/offline.spec.ts`).

**Status / TODO:** no known gaps in code.
**Last updated:** 2026-12-29 · Phase 7 (Me)
