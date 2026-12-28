# videos — class videos and unlocking
**Purpose:** watch each Stunde's recording (or your own video); unlock with the class code.
**User flow / routes:** `#/me/class` (`#/videos` redirects): code form, forget code, one card per Stunde + Revision, my links.

**Entry points:**
- `VideosPage()`.
- `ClassVideo({unitId, title, compact?})` — class recording → own video → unlock / attach; `compact` shows only an existing video (or a lock line).
- `useHasVideo(unitId)`.
- `UnlockClass({title?})` — class code form.

**Files:**
- `VideosPage.tsx` — page.
- `ClassVideo.tsx` — players, attach form, resume position, "Open video".
- `UnlockClass.tsx` — code form and error messages.

**State & data:**
- `useClass`: `data` (videos, notes), `lockedUnits`, `stale`; `unlockClass`, `forgetClass`.
- `useApp`: `classCode`, `setClassCode` — device-only in sync (`store/merge.ts` keeps the local one).
- `useDevice`: `videos`, `positions`, `attachLink`, `attachFile`, `removeVideo`, `setPosition` (never synced or exported; files in IndexedDB via `services/device/videoFiles`).

**Depends on / used by:**
- `services/class`, `domain/videoLink`, `me/MePage.MyLinks`, `course/unitLabel`.
- `ClassVideo` used by `session/`, `study/CheckBlock`, `lesson/LessonPage`, `class/ClassPage`; `useHasVideo` also by `home/HomePage`; `UnlockClass` by `class/ClassPage`.

**Rules & gotchas:**
- Phase 8 (2026-12-29): Me → Class while locked shows the unlock form + a compact list of class sessions (no wall of identical cards).
- Never commit or log share links, keys or the class code; `npm run privacy` checks.
- Never open `private/` for UI work.
- Code field: no auto-capital / autocorrect.
- Keep the "Open video" link: a refused frame may still fire `load`.
- CSP allows media only from `'self' blob: https:`.

**Tests:**
- `npx vitest run src/domain/videoLink.test.ts src/services/class`
- `npm run e2e:class` (production build under `/deutschpfad/`, fake fixtures)
- `E2E_PORT=4183 npx playwright test e2e/flow.spec.ts -g "class video"`

**Status / TODO:**
- The unlock does not sync with the account.
- Owner to-do in `docs/ROADMAP.md` (Fix round C): re-lock `public/class-locked.js`.
**Last updated:** 2026-12-29 · Phase 8 (polish)
