# tools — build, content, privacy and class-material scripts

**Purpose:** Node/Python scripts run by hand or by npm; never shipped to the browser (CSP and Markdown helpers are shared with the build and MCP).
**User flow / routes (commands):** `npm run audio`, `audio:check`, `seo` (also before `dev`/`build`), `syllables`, `privacy` (part of `check`).

**Files:**
- `audio/` — `build-audio.ts` (German packs → `public/audio/`, `src/content/audio/manifest.json`; needs ffmpeg), `backend.ts` (Azure if a key exists, else Edge), `check-collisions.ts` (different texts must not sound alike), tests
- `content/` — `load.ts` (`loadCourse`, `findLesson`, `ROOT`; also used by MCP), `markdown.ts`, `syllables.ts` (→ `src/content/syllables.json`), tests
- `seo/` — `build-pages.ts` (`buildAll({outDir, siteUrl})` → `learn/`, `about/`, robots, llms, sitemap), `html.ts`, `csp.ts` (CSP for app and study pages; imported by `vite.config.ts`), tests
- `privacy/` — `check-staged.cjs`: class-video ids/keys and API-key patterns in tracked or to-be-staged files
- `test/` — `make-class-fixture.mjs` (FAKE locked class files → `e2e-pwa/fixtures/`)
- root — `make_private.py <docs folder> <out>` (teacher's .docx + `private/videos.json` → `private/class-private.js`; needs mammoth, Pillow), `lock_class.mjs "<code>"` (→ `public/class-locked.js`, code ≥ 12 chars), `lock_class.py` (same format, needs `cryptography`), `commit-checked.sh "msg"` (check, then `git add -A` + commit)

**State & data:** Cache `tools/audio/.cache` (git-ignored). Env names: `AZURE_SPEECH_KEY`, `AZURE_REGION`, `AZURE_RPM`, `AUDIO_BACKEND`, `VOICE`, `MALE_VOICE`, `WORKERS`, `SITE_URL`, `DEUTSCHPFAD_ROOT`. Keys may also come from `tts-worker/.dev.vars`.

**Depends on / used by:** `src/content`, `src/domain`, `tts-worker/src/providers`. Used by `package.json`, `vite.config.ts`, `mcp/`.

**Rules & gotchas:**
- Voices must be `de-DE-*`, never Multilingual.
- Never log or commit class codes, links, keys or `private/`. The lock code is a command-line argument: don't record it anywhere.
- After a re-lock, share the new code. After changing the video mapping: `make_private.py`, then lock again.
- Generated SEO files are git-ignored and never contain private content.
- `commit-checked.sh` stages everything: check `git status` first.

**Tests:** `npx vitest run tools` · `npm run audio:check` · `npm run privacy`
**Status / TODO:** Packs use Edge Katja until the Azure key (U7.2).
**Last updated:** 2026-12-28 · commit 4cb728f
