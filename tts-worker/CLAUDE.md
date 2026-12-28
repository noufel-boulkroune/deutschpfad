# tts-worker — Cloudflare Worker: German audio and pronunciation scoring

**Purpose:** On-demand German TTS for text with no recorded clip, plus optional Azure pronunciation assessment. See `README.md`.
**User flow / routes (endpoints):**
- `GET /tts?text=&rate=normal|slow` → MP3 (WAV with mock); byte ranges → 206
- `GET /health` → `{ok, provider, voice, assess}`
- `POST /assess?text=` with 16 kHz mono WAV (≤ 30 s, ≤ 1 MB) → `{assessment}`

**Entry points:** `src/index.ts` (binds env) → `handle(req, deps)` in `src/handler.ts` (all dependencies injected). Scripts: `npm run tts:dev`, `tts:dev:mock`; `npm run deploy -w tts-worker`.

**Files:**
- `src/index.ts` — env wiring · `src/handler.ts` — validation, CORS, cache, limits
- `src/providers.ts` — Azure / Google / mock TTS and assessors (also used by `tools/audio`)
- `src/ratelimit.ts` — per-IP limiter, daily budgets · `src/worker.test.ts`
- `wrangler.toml`, `.dev.vars.example`, `tsconfig.json`

**State & data:** Cache API + R2 `AUDIO_CACHE` (clips keyed by SHA-256 of provider, voice, rate, text; daily budget counters). Binding `RATE_LIMITER`. Vars: `TTS_PROVIDER`, `TTS_VOICE`, `AZURE_REGION`, `ALLOWED_ORIGINS`, `RATE_LIMIT_PER_MIN`, `DAILY_CHAR_BUDGET`, `DAILY_ASSESS_SECONDS`. Secrets: `AZURE_SPEECH_KEY`, `GOOGLE_TTS_KEY`.

**Depends on / used by:** `src/domain/{germanSpeech,assessment,speech}`. Used by the app when `VITE_TTS_URL` is set, and by MCP `pronounce` links.

**Rules & gotchas:**
- German only: `de-DE-*` voice, not Multilingual; SSML always `xml:lang="de-DE"`; text 1–300 chars.
- Secrets only in `.dev.vars` (git-ignored; never open or commit) or `wrangler secret put`.
- Never echo provider errors or keys; never store or log recordings.
- The origin check stops hot-linking, not scripts; rate limit + daily budget protect the quota. A top-level navigation to `/tts` is allowed on purpose.
- R2 is needed in production (no Cache API on `*.workers.dev`).

**Tests:** `npx vitest run tts-worker` · `npm run typecheck -w tts-worker`
**Status / TODO:** Not deployed (U7.3); `ALLOWED_ORIGINS` lists localhost only. Add the live site origin at deploy.
**Last updated:** 2026-12-28 · commit 4cb728f
