# DeutschPfad — Learn German step by step

A free website for learning German, starting at A1.1, for Arabic and English speakers. Press **Continue** and it picks the next 5-minute step: do one block or twenty, stop any time — no daily limit, no streaks. Every word and phrase has **natural recorded German audio** (normal and slow, always a German voice). The app **listens to you and corrects your pronunciation word by word**. A **spaced-repetition review** brings words and phrases back right before you forget them. Explanations are in English and Arabic. Learners can continue with **their own AI** (ChatGPT, Claude, Gemini) through prefilled lesson prompts or the **DeutschPfad MCP server**.

## Run it
You need Node.js 24+.
```
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server with hot reload. |
| `npm run check` | Typecheck + lint + tests (run before every release) |
| `npm run build` | Public site in `dist/` (strict Content Security Policy) |
| `npm run build:private` | Your Claude-hosted copy in `dist-private/` (built-in Claude tutor, audio QA page) |
| `npm run preview` | Serve the built site locally |
| `npm run audio` | Generate recorded audio for new or changed German text (needs ffmpeg) |
| `npm run seo` | Generate the static study pages, `robots.txt`, `llms.txt`, `llms-full.txt`, `sitemap.xml` (runs automatically before dev/build) |
| `npm run privacy` | Privacy gate: no class-video id/key and no API keys in tracked or staged files (part of `check`) |
| `npm run e2e` | Playwright browser tests: 390×844 and 1280×800, English and Arabic, fake microphone + fake TTS host |
| `npm run e2e:pwa` | Service worker and offline tests on a production build |
| `npm run check:all` | `check` + `e2e` + `e2e:pwa` |
| `npm run tts:dev` / `tts:dev:mock` | Run the TTS Worker locally (real Azure voice / mock voice) |
| `npm run mcp:build` / `mcp:test` | Build the MCP server / smoke-test every tool over stdio and HTTP |
| `sh tools/commit-checked.sh "msg"` | Commit only if `npm run check` passes |

**Settings by environment variable** (never put keys in the app or in git):

| Variable | Where | Purpose |
|---|---|---|
| `SITE_URL` | build (GitHub repo variable for CI) | Absolute links: canonical/OG tags, sitemap, breadcrumbs |
| `VITE_TTS_URL` | `.env.local` / build | TTS Worker URL for German text without a recording |
| `AZURE_SPEECH_KEY` | `tts-worker/.dev.vars` or Worker secret (region: `AZURE_REGION` in `tts-worker/wrangler.toml`) | Azure neural voice + pronunciation scoring |

## Put it online
* **GitHub Pages:** push to `main`. `.github/workflows/deploy.yml` checks, builds and deploys (pushes to `dev` are checked only). In the repo, set Settings → Pages → Source to **GitHub Actions**. Custom domain, `SITE_URL` and robots.txt: see `docs/hosting.md`.
* **Netlify:** connect the repo (`netlify.toml` is ready), or run `npm run build` and drag `dist/` onto https://app.netlify.com/drop.

Offline support and "Add to Home Screen" are automatic. A new version shows an **Update** button to learners; no version bump is needed.

## Architecture
```
src/
  content/      Course data (JSON, one file per lesson) + the repository that reads it
  domain/       Pure learning rules: the Continue path, plan, topic check, ladder + FSRS review, answer checking, speech comparison (unit tested)
  store/        Zustand store: the single source of truth for progress, saved to localStorage, versioned with migrations
  services/     Browser/outside world: audio, speech recognition, recorder, device-only data (videos), AI (own key), tutor
  features/     One folder per screen (home, course, lesson, exercises, review, journey, words, …)
  shared/       i18n (en/ar), UI building blocks
  app/          Layout, router (hash URLs, lazy-loaded pages)
tools/          Audio generator, content loader + Markdown, SEO page generator + CSP, privacy gate
tts-worker/     Cloudflare Worker: GET /tts (German neural voice), POST /assess (pronunciation scoring)
mcp/            MCP server for Claude / ChatGPT / Gemini (see mcp/README.md)
e2e/, e2e-pwa/  Playwright tests
public/         Static files copied as-is (icons, audio packs)
private/        The owner's private class links. Git-ignored, never published (the privacy gate reads them).
```
Data flows one way: **content → domain rules → store actions → React views**. Views never change state directly; they call store actions such as `completeLesson` and `gradeCard`. The rules live in `src/domain` and have no React or browser code, so they are easy to test and reuse.

**Stack:** React 19, TypeScript (strict), Vite, Zustand, React Router (hash routes), ts-fsrs, Vitest, ESLint, Workbox PWA.

### Growing it
* **More words:** add entries or topics to the level's `vocabulary.json`, then `npm run audio`.
* **New lesson:** add `src/content/levels/a1.1/lessons/<id>.json` and list it in that level's `level.json` (unit order = the teacher's class order). Then run `npm run audio` and `npm run check`.
* **New level (A1.2, A2…):** create `src/content/levels/<level>/` with `level.json` and `lessons/`, and set `ready: true` in `src/content/levels/levels.json`.
* **New exercise type:** add it to `Exercise` in `src/content/types.ts`, then add a component in `src/features/exercises/`. TypeScript points to every place that must handle it.
* **New interface language:** add a dictionary next to `src/shared/i18n/ar.ts`. TypeScript reports any missing string.
* **Accounts and sync later:** everything a learner owns is in one `PersistedData` object (`src/store/types.ts`). Sync means saving that object to a backend such as Firebase or Supabase instead of only `localStorage`. No screen needs to change.

Lesson ids (`a11-00` …) are progress keys in learners' saved data. **Never rename them.**

## How progress works
* Progress is saved in the browser under `deutschpfad.store` (versioned, v4) through one storage interface (`src/store/repository.ts`), so it can move to an account later (`docs/backend-plan.md`). Every older version, including the old site's data, is migrated automatically; no progress is lost.
* **Settings → Export / Import** moves progress to another device. It accepts files from the old site too. Class videos and AI keys stay on the device and are never exported.

## Learning features
* **One button:** Home has one big **Continue**. The site picks the next block of about 5 minutes: new words, listen-and-repeat phrases, grammar, practice, or a few words to repeat. After each block: Continue or Finish. No daily limit, no lock, no streak; after a break nothing piles up (at most 8 words per review block, weakest first).
* **"Can I do this?"** Each topic starts with an optional one-minute check; 80 % or more skips the topic (its words still come back in reviews).
* **Teacher's order:** topics follow the class (Stunden), starting from letters and sounds. Every lesson stays open for free browsing: Words → Phrases → Grammar → Practice.
* **Optional plan:** pick days and minutes (5 min to 2+ hours) and see an estimated finish date. Skippable, editable, removable.
* **New words: learn first, test later.** See + hear (normal and slow), repeat, recognise (listen, read, choose the German, build it), and only on later days recall. A mistake brings the word back at once. New words per block are suggested from your recent accuracy (2–5); you can change it.
* **Extra practice packs:** W oder V? (wir/vier, Wein/fein, Wetter/Vetter…), du / er / ihr, and the first goal **Ich stelle mich vor** with a "My introduction" builder (your details stay on your device).
* **Natural audio:** neural German voice for every word, phrase, table cell and exercise, at normal and slow speed. Letters are spoken by their German names (A = "ah", J = "jott", V = "fau", W = "weh"). Never an English voice.
* **Speaking:** "Say it" listens to you (Chrome, Edge, Safari) and marks each word green, orange or red. Tap a word to hear it slowly. "Excellent" means every word was right. Browsers without speech recognition get record-and-compare.
* **Exercises** explain every answer. A missed question comes back at the end. A missing umlaut or capital letter gets a gentle note.
* **Watch & practise in one place:** each Stunde page has the class video (unlocked with the class code), the teacher's notes, its lessons and its practice. You can also add your own video (link or file, kept in your browser). Lessons work without video.
* **Thumb-friendly controls:** on practice screens every control sits in one bottom bar. Sentences always play before you build or say them. Keyboard: 1–4 choose, Space replays, Enter checks/continues.
* **Progress page:** how well you know your words, minutes studied, and the words and exercises to work on. No streaks.
* **Practise with your AI (no key needed):** "Copy prompt for my AI" and ChatGPT / Claude / Gemini buttons with a teacher prompt for your lesson and weak words.
* **Pronunciation scoring (optional):** with the Worker and an Azure key, a learner can opt in to word- and sound-level scores. Nothing is recorded or sent without consent.
* **AI tutor (optional, your own key):** Settings → AI tutor: choose Claude, OpenAI or Gemini and add your API key. Kept for the session only unless you tick "Remember on this device"; sent only to that provider; delete it any time. API usage is billed by the provider separately from a chat subscription — set a spending limit. The tutor knows your current lesson and weak words, stays at A1, corrects gently and can role-play. (The owner's Claude-hosted copy has it built in.)

## Study pages (search engines and AI assistants)
The app uses hash URLs, which crawlers can't read. So `npm run seo` writes plain HTML pages to `public/learn/` (one per lesson + a vocabulary page), with German | English | Arabic tables, practice with answers, print styles and schema.org data, plus `robots.txt`, `llms.txt`, `llms-full.txt`, an About page (`about/`) and (with `SITE_URL`) `sitemap.xml`. No inline scripts (strict CSP). The service worker leaves these paths alone. robots.txt only works at the domain root: see `docs/hosting.md`.

## MCP server
`mcp/` lets Claude Desktop, Claude Code (and later ChatGPT and Gemini, once hosted) teach from the course: course overview, lessons in English or Arabic, exercises with a hidden answer key, reading practice, vocabulary quizzes, search, and native-German pronunciation links. Setup: `mcp/README.md`.

## Audio
German audio comes from the first source that can play **correct German** (`src/services/audio/providers.ts`):
1. **Recorded packs** (`public/audio`, offline) — built by `npm run audio`.
2. **TTS Worker** (`tts-worker/`, Cloudflare) for text without a recording — enabled by `VITE_TTS_URL` (e.g. in a git-ignored `.env.local`). See `tts-worker/README.md`.
3. **Claude voice** — private Claude copy only, after it passes the German QA page (`#/dev/audio-check`). Off until the owner approves it.
4. **Browser voice — German voices only.** No German voice → "German audio unavailable". A non-German voice is never used.

Shared German rules (`src/domain/germanSpeech.ts`): German-only voices (`de-DE-*`, never "Multilingual"), SSML `xml:lang="de-DE"`, letters by German names, numbers as German words, "–" as a short pause.

`npm run audio` voices every German text and packs one file per lesson/topic. With `AZURE_SPEECH_KEY` (env or `tts-worker/.dev.vars`) it uses the **official Azure Speech API** through the Worker's adapter (free tier: `AZURE_RPM` ≤ 20/min); without a key it uses the free, unofficial Edge read-aloud service. Clips are cached in `tools/audio/.cache`, so only new or changed text is synthesised. The content tests fail if any German text has no recording.

## Class materials (videos + teacher's notes)
* **Videos** tab: every Stunde in class order. Tap one → the Stunde page: watch the recording, read the teacher's notes, open its lessons and "Practise this Stunde", all on one page. When Continue starts a new Stunde, its video is shown first; Home links to your current Stunde's video.
* `private/class-private.js` holds the class videos and notes. It is git-ignored and only goes into `npm run dev` and `npm run build:private`. Rebuild it with `python3 tools/make_private.py /path/to/GR private/class-private.js` (`pip install mammoth pillow`).
* `public/class-locked.js` is the encrypted copy for the public site. Classmates unlock it once with the class code. To change the code: `node tools/lock_class.mjs "new-code"`.
* Anyone can also add their own video for a Stunde (a link or a file); it stays in that browser only.

## Content & copyright
Lessons are original material that follows a typical A1 course order. The book *Deutsch üben – Wortschatz & Grammatik A1* (Hueber) is referenced only by section and page. Don't upload the book or class recordings to the public site.
