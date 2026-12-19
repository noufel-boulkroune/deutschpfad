# DeutschPfad TTS Worker

A tiny Cloudflare Worker that turns German text into **correct German audio** on demand (for text that has no recorded clip yet: tutor replies, AI/MCP text, new content before `npm run audio`).

- `GET /tts?text=…&rate=normal|slow` → MP3 (WAV with the mock provider)
- `GET /health` → `{ ok, provider, voice, assess }`
- `POST /assess?text=<German sentence>` with a 16 kHz mono WAV body (≤ 30 s, ≤ 1 MB) → `{ assessment }`: Azure **Pronunciation Assessment** (de-DE) with word and phoneme accuracy and error types (Omission / Insertion / Mispronunciation). Syllable and prosody scores are en-US only at Microsoft, so they aren't used. The recording is forwarded to Azure and never stored or logged; the app only sends it after the learner turned on "Detailed pronunciation scoring". Same origin check, rate limit and daily budget as `/tts`.
- German only: voice must be `de-DE-*` and not "Multilingual"; SSML always `xml:lang="de-DE"`; letters → German names, numbers → German words, "–" → short pause (rules in `src/domain/germanSpeech.ts`, shared with the app and the audio generator).
- Text: 1–300 characters, mostly Latin script. Browsers may only use it from allowed sites (`ALLOWED_ORIGINS`, checked via `Origin` or `Referer`). This stops hot-linking from other websites, **not** scripts that fake those headers — the real protection against quota drain is below. Exception: a person opening a `/tts` link in a browser tab (top-level navigation: `Sec-Fetch-Mode: navigate`, `Sec-Fetch-Dest: document`, which pages can't fake) is allowed, so the MCP `pronounce` links work from AI chats; `<audio>` embeds on other sites stay blocked.
- Abuse protection: per-IP limit on new clips (Workers Rate Limiting binding `RATE_LIMITER`, 60/min) and a **daily character budget** for the whole Worker (`DAILY_CHAR_BUDGET`, default 15,000 ≈ 450k/month, under Azure F0's free 500k). On F0 Azure itself also stops at the free quota — it never bills.
- Cache: R2 bucket `AUDIO_CACHE` (required in production: the Cache API does not work on `*.workers.dev`) + Cache API on custom domains, keyed by SHA-256(provider, voice, rate, text). Cache hits never count toward limits. Byte-range requests get `206` (Safari/iOS).
- Keys are Worker secrets — never in code, `wrangler.toml`, the app bundle or git.

## 1. Get a free Azure Speech key (F0) 🔑
1. Sign in at https://portal.azure.com → **Create a resource** → search **Speech** → **Create**.
2. Pricing tier **Free F0** (0.5 M neural characters/month — far more than the course needs, especially with caching). Pick a region, e.g. **West Europe**.
3. Open the resource → **Keys and Endpoint** → copy **KEY 1** and the **Location/Region** (e.g. `westeurope`).
4. In this folder: `cp .dev.vars.example .dev.vars` and paste the key. If your region isn't `westeurope`, change `AZURE_REGION` in `wrangler.toml`.

## 2. Run locally
```
npm install                # at the repo root (workspaces)
npm run tts:dev            # real Azure voice, http://localhost:8787  (needs .dev.vars)
npm run tts:dev:mock       # no key needed: silent test audio
```
Then start the app with the Worker: create `.env.local` at the repo root with
```
VITE_TTS_URL=http://localhost:8787
```
and run `npm run dev`. Text without a recording now plays through the Worker.

Quick check: `curl -H "Origin: http://localhost:5173" "http://localhost:8787/tts?text=Wie%20hei%C3%9Ft%20du%3F" -o test.mp3`

## 3. Deploy (launch-later)
```
npx wrangler login
npx wrangler r2 bucket create deutschpfad-tts
npx wrangler secret put AZURE_SPEECH_KEY
# set ALLOWED_ORIGINS in wrangler.toml to your site, e.g. https://deutschpfad.example
npm run deploy -w tts-worker
```
Set `VITE_TTS_URL=https://deutschpfad-tts.<you>.workers.dev` for the site build.

## Switch to Google Cloud TTS (Chirp 3 HD)
`TTS_PROVIDER = "google"`, `TTS_VOICE = "de-DE-Chirp3-HD-…"` in `wrangler.toml`, and `wrangler secret put GOOGLE_TTS_KEY`. Chirp 3 HD takes plain text, so pauses become commas.

## Tests
Unit tests run with the app's tests (`npm test` at the root): `tts-worker/src/worker.test.ts`.
