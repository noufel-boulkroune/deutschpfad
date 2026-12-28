# about — the About page
**Purpose:** says who DeutschPfad is for, how it works, privacy, and that it is free.
**User flow / routes:** `#/about`, reached from Me. Back link to `/me`; main button to `/continue`; link to the static study pages (`learn/`).
**Entry points:**
- `AboutPage()` — no props.
**Files:**
- `AboutPage.tsx` — four text cards from i18n (`aboutFor*`, `aboutHow*`, `aboutPrivacy*`, `aboutFree*`).
**State & data:** none (i18n only).
**Depends on / used by:** `shared/ui` (BackLink, PageIntro, Icon), `shared/i18n`; lazy-loaded by `app/router.tsx`.
**Rules & gotchas:**
- Every UI string in `en.ts` + `ar.ts`.
- A static copy for search engines lives at `public/about/` (built by `tools/seo`): keep the two consistent.
- Study-page link must use `import.meta.env.BASE_URL`; it is a real page, not a hash route.
**Tests:** no unit tests. `#/about` is visited by `e2e/ux.spec.ts` and `e2e-pwa/offline.spec.ts`:
`E2E_PORT=4183 npx playwright test e2e/ux.spec.ts` · `npm run e2e:pwa`
**Status / TODO:** nothing visible.
**Last updated:** 2026-12-28 · commit 4cb728f
