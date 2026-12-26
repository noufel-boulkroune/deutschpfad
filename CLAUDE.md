# DeutschPfad — project guide for Claude Code

A free German-learning website (A1 to start). It was built for Nawfel, a beginner who takes a remote A1 course, and it will be shared with his classmates and any other learner. Interface and explanations are in **English + Arabic** (Arabic is RTL). The owner speaks Arabic, French and English, and he is a Flutter/mobile developer.

## Hard rules
- **Stack (decided by the owner on 2026-12-15):** React 19 + TypeScript (strict) + Vite + Zustand + React Router (hash routes) + ts-fsrs + Vitest. The old "no framework, no build step" rule is retired. The output is still a static site (GitHub Pages / Netlify / Claude-hosted copy). Double-clicking `index.html` no longer works; use `npm run dev` or `npm run preview`.
- **Architecture:** content (JSON) → `src/domain` (pure rules, unit tested) → `src/store` (Zustand, the only mutable state, persisted + versioned) → `src/features` (views). Views call store actions; they never mutate state or touch localStorage. Browser APIs live in `src/services`.
- **Keep it easy to use.** The owner got lost in an earlier version: every page needs a `PageIntro` hint (what to do here), sub-pages a `BackLink`, and Home must always offer one obvious next step. Use the same name for a feature everywhere (e.g. "Continue", "Practice", "Repeat words"). On practice screens all controls go in the bottom `ActionBar` (thumb reach), never spread between top and bottom; beginners always hear a sentence before they must build or say it. One "Continue" button, short steps, nothing that frustrates a beginner. Every change keeps both languages working: `src/shared/i18n/en.ts` + `ar.ts` (TypeScript enforces matching keys), and `{en, ar}` in content.
- **German must be correct.** Audio comes from the German-only provider chain (`src/services/audio/providers.ts`): recorded packs → TTS Worker (`VITE_TTS_URL`) → Claude voice (private copy, only after QA approval) → German browser voice → "German audio unavailable". Never a non-German voice. Shared rules in `src/domain/germanSpeech.ts`. Letters are spoken by their German names (`LETTER_NAMES` in `src/domain/german.ts`). Speech feedback is strict: "great" only when every word is right.
- **The course follows the teacher's class order exactly** (Stunde = class session). See "Course structure".
- **Flexible pace (owner's decision 2026-12-24):** one big **Continue** button; the site picks the next ~5-minute block (`src/domain/path.ts`); after each block "Continue" or "Finish". No daily limit, no lock, no XP, no review counters or badges, no streak on Home (owner 2026-12-26: only a **gentle streak** on the progress page — days studied this week + longest run, never a broken-streak message); after missed days nothing piles up (≤ 8 words per review block, weakest first). Optional plan (days + minutes → estimated finish date). New words per block: suggested from the last 7 days' accuracy (2–5), the learner can change it. Every lesson stays open for free browsing.
- **Skip / "I already know this" (owner's decision 2026-12-26):** nothing is ever required to reach later lessons. Lesson status `skipped` (store v5, `skipped` time + `skipAsked` on `LessonProgress`; rules in `src/domain/lessonStatus.ts`, state changes in `src/store/skip.ts`) counts as finished for Continue, next lesson, counts and progress bars (`lessonProgress` selector = the one count on Home and Course), but shows a dashed "Skipped" badge; tapping it → "Study this lesson" (undo, nothing else changes); Settings → "Reset skipped lessons". Where: lesson page chip "I already know this" and "Skip this Stunde" (Course header + Stunde page) → sheet "Skip" / "Quick check first" (+ "Add these words to my review", off by default → stage 3 cards with one "easy" review); quick check `#/quick/:kind/:id` = 5 of the lesson's own exercises (2 per lesson for a Stunde, no speaking), ≥ 80 % → done + `known`, else "Study it" / "Skip anyway"; opening a later lesson offers once "Mark the earlier lessons as known?"; onboarding "Where do you want to start?" skips every earlier Stunde. Skipped lessons teach nothing and their pack isn't offered.
- **Class videos (owner's decision 2026-12-24: keep them as before, in one place with the practice):** the class recordings + teacher's notes come from `private/class-private.js` (git-ignored; dev server + `npm run build:private`) or the encrypted `public/class-locked.js` (unlocked once with the class code; `src/services/class`). Anyone can also attach their own video per Stunde **on their device** (`src/services/device`, never exported). `ClassVideo` shows the class recording first, else the own video, else unlock / attach. Videos tab = every Stunde in order → Stunde page (video + notes + lessons + "Practise this Stunde"); the path shows the video when a new Stunde starts; Home links to the current Stunde's video. Never put a share link/key in tracked files or logs; `npm run privacy` fails on a class-video id/key or an API-key-like string.
- **AI is optional; the site is fully useful without it.** Tutor backends: the owner's Claude-hosted copy (`window.claude.use("sample")`, `src/services/claude/runtime.ts`) or the learner's **own** Claude / OpenAI / Gemini key (Settings → AI tutor, `src/services/ai`). Keys: session-only by default, opt-in "Remember on this device", delete button, sent only to that provider (CSP `connect-src` enforces it), never logged/exported/committed. Explain that API usage is billed separately. No paid backend, no keys of ours. Without a key: "Copy prompt for my AI".
- **Security:** no third-party scripts; strict CSP `<meta>` in the public build and on study pages (`tools/seo/csp.ts`, no inline scripts); AI output rendered as plain text (never HTML).
- Run `npm run check` before calling anything done.

## Upgrade plan 2026-12-26 (current work)
The owner's 7-phase upgrade (U1 content · U2 AI teacher · U3 exercises · U4 speaking · U5 listening/reading/progress · U6 accounts code · U7 go-live) is in `docs/ROADMAP.md` → "Upgrade plan 2026-12-26": **resume from the first unticked U-step there.** Key decisions:
- Work on `dev`, one commit per step, never push/merge `main`. Each phase: plan → owner says "go" → build → one fresh reviewer (code + German + Arabic) → STOP with a 5-line report; the owner `/clear`s and says "continue with the next phase".
- Teacher's order stays untouched: new A1.1 topics go into a unit **"Extra A1.1 — Vorschau" after Revision**; the Foundations unit **"Grundlagen" goes before Stunde 0** (skippable via the skip feature). New lessons get new ids; existing ids never change.
- Claude-only features (`sample` / `dictation`) run only in the private Claude-hosted copy; the public site shows the static explanation + "Practise with your AI". Static explanations are written once and saved as content, never generated live.
- **Start screen (owner 2026-12-26):** when accounts are configured, the site opens on sign in / create account with "Continue without an account" (remembered on the device, `dp.authGate`); the Account page (e-mail links) is never blocked. Accounts stay optional.
- No accounts or keys before U7: Supabase / Azure / Cloudflare code is built behind config flags with mock providers and tests; mocks are labelled "demo".
- German content: correct A1, original (other courses' topic lists only as a coverage checklist); the reviewer lists uncertain German/Arabic for the owner.
- U5.3 streak: the owner chose a **gentle streak** (2026-12-26): "days studied this week" + "longest run" on the progress page only.

## Files
| Path | Purpose |
|---|---|
| `src/content/levels/a1.1/lessons/*.json` | **Lesson content**, one file per lesson (types in `src/content/types.ts`) |
| `src/content/levels/a1.1/level.json` | Units (Stunden) in the teacher's order |
| `src/content/levels/a1.1/vocabulary.json` | Extra A1.1 word bank by topic (offered after the course; any topic can be started from Practice) |
| `src/content/levels/a1.1/packs/*.json` | Extra practice packs (lesson-shaped, `after` = the lesson they follow): W vs V, du/er/ihr, Ich stelle mich vor (first goal) |
| `src/domain/path.ts` | **The Continue engine**: next block (check → learn → phrases → grammar → practice per lesson, packs, extra topics; reviews mixed in, ≤ 8 per block), remaining blocks |
| `src/domain/lessonStatus.ts`, `src/store/skip.ts`, `src/features/skip/` | Lesson status incl. "skipped", skip/undo/pass state changes, `SkipSheet` / `UnskipSheet` / `SkippedBadge` / `SkipUnitButton`, `QuickCheckPage` |
| `src/domain/plan.ts`, `src/domain/check.ts` | Optional plan + finish date, new-words suggestion, days away · "Can I do this?" topic check (pass ≥ 80 % → topic skipped) + `buildQuickCheck` (skip quick check) |
| `src/features/study/` | `StudyPage` (#/continue and #/practice/:kind/:id), `BlockView`, `WordBlock` (ladder), `CheckBlock`, `PackBlock`, `IntroBuilder` |
| `src/features/session/` + `src/domain/unitPractice.ts` | Stunde page: class video (device only), its lessons, "Practise this Stunde" |
| `src/store/repository.ts` | **The one storage interface** (`ProgressRepository`: local now, account later). See `docs/backend-plan.md` |
| `src/services/device/` | Device-only data: class videos (links / IndexedDB files) + resume position, intro details, AI provider choice |
| `src/services/ai/` | Own-key AI: `keys.ts` (session/device storage), `providers.ts` (Claude SDK, OpenAI Responses, Gemini SSE), `sse.ts` |
| `src/features/exercises/ExerciseRunner.tsx` | Shared exercise runner (lesson practice + Stunde practice). Controls live in `ActionBar`, feedback in `FeedbackSheet` |
| `src/domain/videoLink.ts` | Video links: embeds (Awesome Screenshot, YouTube, Vimeo, Drive), direct files, resume times |
| `src/content/index.ts` | Content repository (only place that reads content files) |
| `src/content/audio/manifest.json` | Generated by `npm run audio`: where each clip sits in its pack |
| `src/domain/` | Pure rules: `speech.ts` (pronunciation check), `answers.ts`, `srs.ts` (FSRS), `review.ts`, `practice.ts`, `journey.ts`, `german.ts` |
| `src/store/` | Zustand store (v5: `meta`, `updatedAt` everywhere, lesson `skipped`), selectors, migrations (every older version incl. `deutschpfad.v1` is imported automatically) |
| `src/services/` | audio (provider chain: packs → Worker → Claude → German browser voice), speech recognition (patient, restartable), recorder, class materials, tutor |
| `src/domain/assessment.ts` + `src/services/speech/assess.ts` | Optional Azure pronunciation scoring (consent first): Azure JSON → word/sound result |
| `src/domain/germanSpeech.ts` | German-only guarantees: voice whitelist, SSML (`xml:lang="de-DE"`), letters/numbers/pauses, TTS text checks, cache keys |
| `tts-worker/` | Cloudflare TTS Worker (npm workspace): `GET /tts`, Azure/Google/mock providers, R2 cache, rate limit, daily budget. See its README |
| `src/features/dev/AudioCheckPage.tsx` | `#/dev/audio-check` German audio QA page (dev + private build) |
| `e2e/`, `e2e-pwa/` | Playwright: `npm run e2e` (390/1280 × EN/AR, fake recogniser, fake TTS host), `npm run e2e:pwa` (service worker on a production build) |
| `src/features/` | Screens. `speaking/SpeakCheck.tsx` is the "Say it" component |
| `tools/audio/build-audio.ts` | Neural TTS → per-lesson audio packs in `public/audio/` |
| `tools/make_private.py`, `tools/lock_class.mjs` (or `.py`) | Class materials (private file / encrypted copy). Video links are read from `private/videos.json` |
| `src/services/class/`, `src/features/videos/`, `src/features/class/ClassPage.tsx` | Class materials (private file or class code), Videos tab, `ClassVideo` (class recording → own video → unlock/attach), teacher's notes |
| `tools/privacy/check-staged.cjs` | Privacy gate (`npm run privacy`): no class-video id/key (from `private/`) and no API-key-like strings in tracked or to-be-staged files |
| `tools/seo/csp.ts` | Content Security Policy for the app build and the study pages |
| `docs/backend-plan.md`, `docs/hosting.md` | Future accounts (data model, endpoints, auth, privacy) · GitHub Pages / custom domain / robots.txt |
| `src/domain/exercisePool.ts`, `src/domain/dictation.ts`, `src/domain/conjugation.ts`, `src/domain/skills.ts` | Practice pool (24 per lesson, rotating, weighted by mistakes), mixed Stunde review + weekly test (`#/test`), new exercise types (views in `src/features/exercises/NewTypes.tsx`), item/skill log (store v7) and weak sounds |
| `src/content/levels/a1.1/extra/*.json` + `src/content/extras.ts` | Dialogues, writing tasks, minimal pairs per lesson, attached as `lesson.extra` (app, audio builder, Node loader) |
| `src/domain/pronunciation.ts`, `src/domain/conversation.ts`, `src/domain/recordingShare.ts`, `src/features/speaking/` | Pronunciation loop + weak-sound drills (`#/speak`), voice conversation (`#/talk`, private only), "send 3 recordings to my teacher" (`#/recordings`); device-only stores `services/device/recordings.ts` (IndexedDB) and `talks.ts` |
| `src/content/levels/a1.1/listening/*.json`, `src/features/listen/ListenPage.tsx`, `src/domain/progress.ts` | Dialogue (A female / B male German voice: "m:" clips, `de-DE-ConradNeural`) + mini story per Stunde (`#/listen/:unit`, karaoke, tap-to-hear words with glossary); progress numbers + gentle streak (Journey page) and Home's today's plan (Learn → Listen → Speak → Review); store v8 logs `listened` seconds and `spoken` sentences per day |
| `src/services/sync/` (`supabase.ts`, `index.ts`, `fakeSupabase.ts`), `src/store/merge.ts`, `src/features/account/AccountPage.tsx`, `supabase/migrations/0001_progress.sql` | Optional account + progress sync (U6): fetch client (no SDK), pull → merge → push, offline retry, `#/account` (sign up/in, magic link, reset, sign out); ON only with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (`.env.local` / GitHub secrets). RLS: one row per user |
| `src/domain/explain.ts` + `src/features/explain/Explain.tsx` | "Explain this" (words, phrases, grammar boxes, wrong answers): static explanation + grounded AI (Claude `sample` or own key via `aiComplete` in `src/services/tutor`) with follow-ups, else AskAI links |
| `src/domain/search.ts` + `searchDocs()` (`src/content`) + `src/features/search/SearchPage.tsx` | Offline search `#/search` (header icon) in DE/EN/AR over words, phrases, grammar, Grundlagen; "Ask the teacher" (AI, grounded in the top results, cites [n]) |
| `src/domain/aiPrompt.ts` + `src/features/ai/AskAI.tsx` | "Practise with your AI": lesson prompt (≤ 1,400 chars, ≤ 4,000 URL-encoded) + ChatGPT/Claude/Gemini buttons on the Done step |
| `tools/content/load.ts`, `tools/content/markdown.ts` | Node content loader + Markdown (shared by study pages and the MCP server) |
| `tools/seo/build-pages.ts` | Study pages `public/learn/…`, robots/llms/llms-full/sitemap (`npm run seo`, runs before dev/build; output git-ignored) |
| `mcp/` | MCP server: `server.ts` (SDK), `logic.ts` (pure, tested), `http.ts` (HTTP guard), `test/smoke.ts`; build → `mcp/dist/server.mjs` (git-ignored). See `mcp/README.md` |
| `tools/commit-checked.sh` | Commit only if `npm run check` passes |
| `src/domain/ladder.ts`, `src/domain/wordSession.ts` | Learning ladder (stages, exercise per stage, migration rule) and the word-block session (one-topic batches, retries) used by `WordBlock` |
| `src/domain/sounds.ts`, `src/domain/examples.ts` | MEET card helpers: tricky-sound highlights + tips (`t.sound` EN/AR), build tiles, look-alike distractors, example sentences |
| `src/features/practice/ladder/` | MEET card, listen/read/choose-German, build, match game, `LadderSession` (beginner style); `practice/cards.tsx` = advanced-style cards |
| `src/content/syllables.json` + `tools/content/syllables.ts` | Spoken syllables from the German hyphenation patterns (`npm run syllables`; a test fails when stale) |
| `docs/ROADMAP.md` | **Step-by-step roadmap with checkboxes + decisions log. Start every session here.** |

Teacher's source files: `/Users/mac/Downloads/GR` (Stunde 1–9 .docx notes, Übungen, Hausaufgaben, revision, 2 photos, and the Hueber book PDF "Deutsch üben – Wortschatz & Grammatik A1"). The book is copyrighted: reference it by section and page only, and never copy it in.

## Course structure (`level.json` units)
| Unit | Teacher's lessons | Site lessons (ids) |
|---|---|---|
| Grundlagen (`g0`, before Stunde 0; not the teacher's, skippable) | 10 big ideas | a11-g01 der/die/das · g02 Nomen groß · g03 Verb auf Platz 2 · g04 Ja/Nein-Fragen · g05 du/Sie · g06 Verbendungen · g07 Fall · g08 ein/kein/nicht · g09 trennbare Verben · g10 Laute (store v6 skips them for learners who already had progress) |
| Stunde 0 | (pre-course) alphabet, sounds, syllables | a11-00 Alphabet, a11-01 Laute & Silben |
| Stunde 1 | Lektion 1 Erste Kontakte | a11-02 |
| Stunde 2 | Zahlen, Lektion 2 Sie/du | a11-03, a11-04 |
| Stunde 3 | Lektion 3 Herkunft, 5 Länder & Sprachen, 7 Berufe | a11-05, a11-06, a11-08 |
| Stunde 4 | Lektion 8 Pronomen & Präsens, 9 Formular | a11-07, a11-09 |
| Stunde 5 | Lektion 10 Café, Artikel | a11-10, a11-11 |
| Stunde 6 | Lektion 11 Leute/Familie + 17 Possessiv | a11-12 |
| Stunde 7 | Lektion 12 Hobbys, 14 W-Fragen | a11-13, a11-19 |
| Stunde 8 | Lektion 15 Restaurant, Negation | a11-16, a11-15 |
| Stunde 9 | Lektion 18 Plural, 19 Wohnung, 20 Komposita | a11-17, a11-14, a11-20 |
| Revision | Revision A1.1 | a11-18 |
| Extra A1.1 — Vorschau (`x1`, after Revision; not the teacher's, "ahead of class") | — | a11-21 Uhrzeit, a11-22 Tage/Monate/Datum, a11-23 Mein Tag (trennbare Verben), a11-24 Modalverben, a11-25 Akkusativ, a11-26 Imperativ, a11-27 Auf dem Markt, a11-28 und/aber/oder/denn |

Lesson ids are **progress keys in users' saved data**. Never rename them. To reorder, change `level.json` only.

Gaps in the teacher's numbering (Lektion 4, 6, 13, 16): see `docs/content-gaps.md` (guesses + checklist for the owner). New A1.1 lessons must meet this bar: correct A1 German, no digits in German text (times/prices/dates as words), every exercise with `explain`, speak exercises with `translation`.

Video → Stunde mapping (`private/videos.json`) was **checked against the slides in each video on 2026-12-21**. Recording order and video titles are not reliable (several classes were recorded out of order; the video titled "revision A1.1" is the Stunde 6 family class). Stunde 3 has no recording. After changing the mapping, regenerate `private/class-private.js` (`tools/make_private.py`) and re-lock (`node tools/lock_class.mjs "<code>"`).

## Lesson format
Each lesson JSON has `words`, `phrases`, `grammar` (tables list their `germanColumns`) and `exercises`. Exercise types: `choice`, `fill`, `order`, `match`, `listen`, `speak`. Every exercise should have `explain: {en, ar}`. Text in English must be `{en, ar}`; German text is a plain string. `src/content/content.test.ts` enforces this. After changing German text, run `npm run audio`.

## Audio fixes (2026-12-19)
- **Every playable item must say what the screen shows.** Letter names are spelled so no voice reads them as numbers (X = "Iks": "Ix" was read as the Roman numeral IX → "neun"). Lone syllables and syllable rows are spelled long ("mo" → "moh", "we" → "weh"): voices read "mo" as "Montag" and "we" as "wie". Tests: `src/content/audioItems.test.ts` (letters, numbers, Roman-numeral tokens, clip index) and `npm run audio:check` (decodes every clip; different texts must not sound the same, except listed homophones) — runs at the end of `npm run audio`.

- **Audio stops when the learner moves on.** `audio.stop()` is the one central stop: it ends the clip, sequences ("normal, then slow", Play all, Listen → repeat), every delayed play scheduled with `audio.later()` (never use a bare `setTimeout` to play audio), in-flight loading (AbortController) and browser / Claude speech. It is called in every Next / Continue / Got it handler and on route changes (`Layout`, as a layout effect so it never cancels the new page's auto-play). Tests: `src/services/audio/audio.test.ts`, `e2e/audioStop.spec.ts`.
- **Microphone timing has two profiles** (`LISTEN_PROFILES` in `src/domain/listening.ts`): **reading** — the German is on screen (MEET card, phrases, speak exercises; the default): 6 s for the first sound, 2.5 s pause while words are missing, stop 1.2 s after all words, max 7 s + 0.9 s/word (≤ 20 s); **recall** — from memory (recall card, ladder stage 5): 8 s / 4 s / 1.6 s, max 9 s + 1.5 s/word (≤ 30 s). Pick it with `useSpeech(target, cb, { profile })`; tap-to-stop always works.

## Learning method (decided by the owner on 2026-12-18 — overrides "recall first")
Beginners must **see + hear** German first, repeat it, recognise it several times, and only then recall it. Producing German from an English meaning too early failed (the owner couldn't keep 5 colours).
- **Ladder per word/phrase card** (`stage` on the card): 0 MEET (no test: big German word, audio normal then slow, meaning EN/AR, visual cue, tricky sounds highlighted + one-line tip, syllables, example sentence; replay · slow · optional "Say it" · "Got it") → 1 LISTEN & CHOOSE (hear, no text → pick meaning) → 2 READ & CHOOSE → 3 CHOOSE THE GERMAN (meaning + visual → pick German; audio after) → 4 BUILD IT (letter/syllable tiles, first letter given) → 5 RECALL (say/type; only after stage 4, never on the day the word was met).
- Up one stage after success, **down one after a mistake**, and after ANY mistake the MEET card comes back and the word is retried later in the same session. Only answers from stage 3 up are FSRS reviews; stages 0–2 repeat within the session/day.
- **New words:** batches of 3–5 from ONE topic. Batch flow: MEET all → LISTEN round → READ round → CHOOSE-GERMAN round → short match game (German ↔ visual) → done. New words per block: 2–5, suggested from recent accuracy (setting `newWords`, null = automatic). Reviews use the card's current stage (weak card → easier exercise).
- One learning style only (the "Advanced — recall first" style was removed 2026-12-24): recall never appears before stage 5, and never on the day a word was met.
- **Visual cues:** optional `visual` on word entries (`color` swatch / `emoji` / `digits`) for concrete words only; no forced emojis on abstract words.
- **Migration:** existing cards with ≥ 2 successful reviews → stage 3, other reviewed cards → stage 1, due dates kept. v4 (2026-12-24) drops streak / XP / daily goal / daily limit and keeps all progress (incl. the class code).

## Owner's learning profile (use when writing content or tutor prompts)
- Complete beginner. Hard for him: reading W as V, the pronouns ihr/er/du, and some letters and sounds.
- Learns best by listen → repeat → see it written. He wants slow audio and one phrase at a time.
- Near-term goal: introduce himself and answer basic questions.

## Roadmap & decisions (2026-12-18)
Full step list and progress: `docs/ROADMAP.md` (tick as you go; one commit per step, `feat(x): …`/`fix(x): …`; never force-push or rewrite history).

**Goals, in priority order:** 1) German audio always native German — never an English voice or accent. 2) Patient, fair speaking/listening practice that says which sound was wrong. 3) Be found by search (Google, Bing, Brave) and AI assistants (ChatGPT, Claude, Gemini, Perplexity); niche = *free German A1 with English AND Arabic explanations*. 4) Work with learners' own AI: "Practise with your AI" buttons + an MCP server (no AI cost for us). 5) Fast dev: no long audio step for every content change.

**Research facts (verified, don't redo):** auto-detect / "Multilingual" voices misread short German (letters, single words) with an English accent and can ignore `<lang>`; browsers fall back to an English voice when no German voice exists. Fix = German-only voice (Azure `de-DE-KatjaNeural`/`de-DE-ConradNeural`, or Google `de-DE` Chirp 3 HD) + always SSML `xml:lang="de-DE"` + letters by German names + never a non-German fallback. Free tiers: Azure Speech F0 0.5 M neural chars/month; Google Chirp 3 HD 1 M/month then $30/M; Cloudflare Workers 100k req/day. Web Speech API = Chrome/Edge/Safari; dictation inside Claude. Hash-routed SPA is invisible to crawlers → plain HTML study pages + robots/llms/sitemap/schema.org. Claude search ≈ Brave, ChatGPT search ≈ Bing; recommendations lean on web mentions. ChatGPT Apps SDK, Claude Connectors Directory and Google Connected Apps all take a remote MCP server (public HTTPS → launch-later). Prefill: `https://chatgpt.com/?q=`, `https://claude.ai/new?q=` (keep prompts < ~1,400 chars); Gemini: copy to clipboard + open `https://gemini.google.com/app`. Chrome Prompt API (Gemini Nano) is out of scope.

**Architecture decisions:**
- **A. Audio chain** (`src/services/audio`), first provider that can play correct German wins: 1) recorded packs (`public/audio`, offline); 2) on-demand neural TTS via our Cloudflare Worker `tts-worker/` (`GET /tts?text=&rate=normal|slow`, ≤300 chars, rejects empty/mostly non-Latin, SSML `<speak xml:lang="de-DE"><voice name="de-DE-KatjaNeural"><prosody rate>`, Azure REST → MP3, cache by SHA-256(voice,rate,text) in Cache API (+R2 if free/easy), CORS allow-list, per-IP rate limit, key = Worker secret, provider adapter so Google Chirp can replace Azure); app uses it only when `VITE_TTS_URL` is set, service worker CacheFirst for `/tts`; 3) Claude `tts` capability — private copy only, only if it passes the German QA (step 2.5); 4) browser voice only if `voice.lang` starts with `de`; 5) else show "German audio unavailable" — **never** play a non-German voice.
- **German guarantees** in pure `src/domain/germanSpeech.ts` (tested): voice whitelist (`de-DE-*`, no "Multilingual"), SSML builder (always `xml:lang="de-DE"`, escaped), letters → German names (`LETTER_NAMES`), numbers → words (`numberToGerman`), `–` → `<break time="300ms"/>`.
- **Azure Pronunciation Assessment for de-DE (checked in Microsoft's docs 2026-12-26):** supported; word- and phoneme-level accuracy scores (REST short audio: 16 kHz mono WAV/PCM or OGG/Opus, ≤ 30 s); phoneme NAMES, syllable scores and prosody are en-US only — so we know a weak phoneme's position and score, not its name (our sound tips come from `domain/sounds.ts`). Until the Worker has a key, scoring runs as a labelled **demo** (`VITE_ASSESS_MOCK=1`, or dev `localStorage dp.assessMock=1`; `mockAssessment` in `domain/assessment.ts`). Pronunciation loop + weak-sound drills: `domain/pronunciation.ts`, `features/speaking/PronLoop.tsx`, `#/speak`.
- **B. Speaking:** Web Speech check (patient since 12-16) stays the free default; optional Azure Pronunciation Assessment (`de-DE`, `POST /assess` on the Worker) for word/phoneme scores — verify de-DE support + audio format in Microsoft docs first; skip if unsupported. Everything works without the Worker.
- **C. Discovery:** `tools/seo/build-pages.ts` (tsx, runs before dev/build) generates into `public/` (git-ignored): `learn/index.html`, `learn/a1-1/<slug>/index.html` per lesson (DE | EN | العربية tables, practice with answers in `<details>`, link to `#/lesson/<id>`, print, prev/next, "Practise with your AI"), `learn/a1-1/vocabulary/`, `robots.txt` (allow Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Google-Extended, Applebot-Extended; `llms.txt`, `llms-full.txt`, `sitemap.xml` (only with `SITE_URL`). JSON-LD: `Course` (index), `LearningResource` + `BreadcrumbList` (lessons), `DefinedTermSet` (vocabulary), `WebApplication` + OG in app `index.html`. Slugs: ä→ae, ö→oe, ü→ue, ß→ss. Never private content. Also `about/index.html` (`AboutPage`) and `learn/study.js` (the study pages' only script; CSP-safe). **Required:** workbox `navigateFallbackDenylist` for `/learn/`, `/about/`, `llms*.txt`, `robots.txt`, `sitemap.xml`.
- **D. "Practise with your AI":** pure `src/domain/aiPrompt.ts` (`lessonPrompt(lesson, lang)` < 1,400 chars, `aiLink(provider, prompt)`); `AskAI` component (ChatGPT/Claude/Gemini: copy + open + toast) on the lesson Done step and study pages, plus "Study sheet (print)".
- **E. MCP server** `mcp/server.ts` (`@modelcontextprotocol/sdk` + `zod`, esbuild → `mcp/dist/server.mjs`), content read at runtime via shared `tools/content/load.ts`; teaching instructions (A1 only, learner's language, correct every mistake: corrected German first + one-line reason, one question at a time, no early answers, W/V, ei/ie, er/ihr traps); read-only tools `course_overview`, `get_lesson`, `get_exercises` (hidden key), `reading_practice`, `vocabulary_quiz`, `search_german`, `pronounce` (link to native audio); prompts `study_lesson`, `daily_practice`; one resource per lesson; stdio now, Streamable HTTP behind a flag; `npm run mcp:build`, `mcp:test`; `mcp/README.md` with absolute `node` path (project path has a space).

**Hard rules (added 12-18):** never rename lesson ids · never publish/log `private/` content, class videos or notes · no API keys of ours in the browser bundle or git (only `.dev.vars` / Worker secrets; both git-ignored; learners' own AI keys stay in their browser) · one obvious next step per screen · every UI string in `en.ts` + `ar.ts` · definition of done = `npm run check` + unit tests for new domain logic + Playwright at 390×844 and 1280×800 in EN and AR + no console errors + ROADMAP ticked + commit.

**Decisions log:** see `docs/ROADMAP.md` → "Decisions".

## Ideas / backlog
- Wire the level tabs (A1.2, A2…) when content exists (`levels.json` → `ready`).
- Split content per level into lazy chunks once there are several levels.
- Turn more of the teacher's exercise sheets into interactive exercises.
- Optional: accounts and sync — plan in `docs/backend-plan.md`; only if the owner asks.

## How to test
`npm run check` (typecheck + lint + unit tests + privacy gate), then `npm run e2e` (Playwright, 390/1280 × EN/AR; set `E2E_PORT` if 4180 is busy) and `npm run e2e:pwa` (offline / service worker). MCP: `npm run mcp:test`. Manually: `npm run dev` → http://localhost:5173 (the owner's dev server usually runs there; start a second one with `--port 4190 --bypass-lock`). Public build: `npm run build && npm run preview`. Check English and Arabic (RTL), and a phone width of 390px.
