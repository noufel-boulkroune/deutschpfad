# DeutschPfad — Learn German step by step

A free website for learning German, starting at A1.1. Every word and phrase has **natural recorded German audio** (normal and slow, always a German voice). The app **listens to you and corrects your pronunciation word by word**. A **spaced-repetition review** brings words and phrases back right before you forget them. Explanations are in English and Arabic. Learners can continue with **their own AI** (ChatGPT, Claude, Gemini) through prefilled lesson prompts or the **DeutschPfad MCP server**.

## Run it
You need Node.js 24+.
```
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server with hot reload. Also serves your private class file. |
| `npm run check` | Typecheck + lint + tests (run before every release) |
| `npm run build` | Public site in `dist/` (no private class file) |
| `npm run build:private` | Your own copy in `dist-private/` (includes `private/class-private.js`) |
| `npm run preview` | Serve the built site locally |
| `npm run audio` | Generate recorded audio for new or changed German text (needs ffmpeg) |
| `npm run seo` | Generate the static study pages, `robots.txt`, `llms.txt`, `llms-full.txt`, `sitemap.xml` (runs automatically before dev/build) |
| `npm run privacy` | Privacy gate: no class-video id/key in tracked or staged files (part of `check`) |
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
* **GitHub Pages:** push to `main`. `.github/workflows/deploy.yml` checks, builds and deploys. In the repo, set Settings → Pages → Source to **GitHub Actions**.
* **Netlify:** connect the repo (`netlify.toml` is ready), or run `npm run build` and drag `dist/` onto https://app.netlify.com/drop.

Offline support and "Add to Home Screen" are automatic. A new version shows an **Update** button to learners; no version bump is needed.

## Architecture
```
src/
  content/      Course data (JSON, one file per lesson) + the repository that reads it
  domain/       Pure learning rules: answer checking, speech comparison, FSRS review, streaks, practice sessions (unit tested)
  store/        Zustand store: the single source of truth for progress, saved to localStorage, versioned with migrations
  services/     Browser/outside world: audio, speech recognition, recorder, class materials, Claude tutor
  features/     One folder per screen (home, course, lesson, exercises, review, journey, words, …)
  shared/       i18n (en/ar), UI building blocks
  app/          Layout, router (hash URLs, lazy-loaded pages)
tools/          Audio generator, content loader + Markdown, SEO page generator, privacy gate, class-material tools
tts-worker/     Cloudflare Worker: GET /tts (German neural voice), POST /assess (pronunciation scoring)
mcp/            MCP server for Claude / ChatGPT / Gemini (see mcp/README.md)
e2e/, e2e-pwa/  Playwright tests
public/         Static files copied as-is (icons, encrypted class file, audio packs)
private/        Your private class file. Git-ignored, never published.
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
* Progress is saved in the browser under `deutschpfad.store` (versioned). Learners of the old site keep their lessons, review words and streak: they are imported automatically on first visit.
* **Settings → Export / Import** moves progress to another device. It accepts files from the old site too.

## Learning features
* **Easy to follow:** a first-run setup (language, words per day, how it works). Home always shows one big "next step" button and today's checklist. Every page has a one-line "what to do here" hint and a labelled Back button.
* **Lessons:** Words → Phrases → Grammar → Practice (numbered steps), with one Continue button.
* **Natural audio:** neural German voice for every word, phrase, table cell and exercise, at normal and slow speed. Letters are spoken by their German names (A = "ah", J = "jott", V = "fau", W = "weh").
* **Speaking:** "Say it" listens to you (Chrome, Edge, Safari) and marks each word green, orange or red. Tap a word to hear it slowly. "Excellent" means every word was right. Umlaut slips such as "schon" for "schön" count as a mistake. Every lesson ends with two speaking drills. Browsers without speech recognition get record-and-compare.
* **Exercises** explain every answer. A missed question comes back at the end. A missing umlaut or capital letter gets a gentle note.
* **Daily words (FSRS):** the learner chooses how many new words per day (3, 5, 10, 20, or "as many as I want"); asked once at the start, changeable in Settings. A new word is met first (see, hear, say), then quizzed a few cards later. Known words: see the meaning, say the German, rate yourself. A word never comes back within the next 6 cards. When the day's words are done: "Learn 5 more", or **endless practice** that never runs out.
* **Word bank:** each level has the lessons' words and phrases plus a vocabulary bank by topic (`src/content/levels/a1.1/vocabulary.json`, ~600 items for A1.1 in total). New words are drawn from finished lessons first, then the bank.
* **Daily habit: watch, then practise.** Home's first step each day is the current Stunde: watch the class video in the site, then a short practice built from that Stunde: hear words and pick their meaning, hear and say words/phrases (speech checked), hear a sentence and build it from tiles.
* **Thumb-friendly controls:** on practice screens the bottom tabs hide and every control (replay, slow, microphone, Check/Continue) sits in one bottom bar. Choices are checked the moment you tap them; feedback appears in that same bar as a sheet. Sentences and speaking drills always play first. Keyboard: 1–4 choose, Space replays, Enter checks/continues. Optional answer sounds (Settings).
* **Class videos:** a Videos tab lists every Stunde's recording, playable inside the site. The first lesson of each Stunde shows its video at the top.
* **Journey:** daily XP goal, streak, today's plan, mastery chart, 14-day activity, and the words and exercises you struggle with.
* **Practise with your AI:** the lesson's Done step (and every study page) has ChatGPT / Claude / Gemini buttons. They open the learner's own AI with a short teacher prompt for that lesson (ChatGPT and Claude prefilled; Gemini: copied, then paste). No AI cost for us.
* **Pronunciation scoring (optional):** with the Worker and an Azure key, a learner can opt in to word- and sound-level scores. Nothing is recorded or sent without consent.
* **AI tutor:** only in the owner's private Claude-hosted copy (`window.claude`). It knows your finished lessons and weak words.

## Study pages (search engines and AI assistants)
The app uses hash URLs, which crawlers can't read. So `npm run seo` writes plain HTML pages to `public/learn/` (one per lesson + a vocabulary page), with German | English | Arabic tables, practice with answers, print styles and schema.org data, plus `robots.txt`, `llms.txt`, `llms-full.txt` and (with `SITE_URL`) `sitemap.xml`. The service worker leaves these paths alone.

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
* `private/class-private.js` holds the class videos and notes. It is git-ignored and only goes into `npm run build:private`.
* Rebuild it from the teacher's folder with `python3 tools/make_private.py /path/to/GR private/class-private.js` (`pip install mammoth pillow`).
* `public/class-locked.js` is the encrypted copy for the public site. Classmates unlock it in the app with the class code. To change the code, run `node tools/lock_class.mjs "new-code"` (no packages needed; `tools/lock_class.py` still works with `pip install cryptography`).

## Content & copyright
Lessons are original material that follows a typical A1 course order. The book *Deutsch üben – Wortschatz & Grammatik A1* (Hueber) is referenced only by section and page. Don't upload the book or class recordings to the public site.
