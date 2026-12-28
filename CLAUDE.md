# DeutschPfad — guide for Claude Code

Free German course (A1 onward) for self-learners and the owner's classmates. Interface + explanations in **English + Arabic (RTL)**. The owner (Nawfel) is a beginner and a Flutter developer; he works feature-first.

## Working rule (always)
1. **Before touching a feature, read its `CLAUDE.md`** (index below) and open only the files it points to.
2. **After changing a feature, update its `CLAUDE.md` in the same commit** (Files, State, Rules, Last updated).
3. `npm run check` before calling anything done (it includes `check:docs`: every feature folder needs a CLAUDE.md).
4. Detailed history, decisions and research live in `docs/project-guide.md` (the former long root guide) and `docs/ROADMAP.md` (steps + decisions log). Architecture + allowed dependencies: `docs/architecture.md`.

## Branch + workflow
- Work on `dev` only. **Never push or merge `main`** (main auto-deploys to GitHub Pages; the owner merges).
- Small commits (`feat(x): …` / `fix(x): …`), never rewrite history. `sh tools/commit-checked.sh "msg"` commits only if `npm run check` passes.
- Each phase of a brief: plan → owner says "go" → build → reviewer subagent → short report → STOP.

## Stack + commands
React 19 + TypeScript strict + Vite + Zustand + React Router (hash routes) + ts-fsrs + Vitest + Playwright. Static output (GitHub Pages under `/deutschpfad/`, base `./`).
| Command | What |
|---|---|
| `npm run dev` | dev server :5173 (the owner's; start a second with `--port 4190 --bypass-lock`) |
| `npm run check` | typecheck + lint + unit tests + privacy gate + docs check |
| `npm run e2e` | Playwright 375/1280 × EN/AR (`E2E_PORT=4183` if 4180 is busy) |
| `npm run e2e:pwa` / `npm run e2e:class` | service worker on a production build / class code on a production build under `/deutschpfad/` (don't run both at once) |
| `npm run screens` | screenshots → `docs/screens/` |
| `npm run audio` | rebuild German audio packs after German text changes |
| `npm run mcp:test` | MCP server smoke test |

## Hard rules
- **Architecture:** content (JSON) → `src/domain` (pure, tested) → `src/store` (the only mutable state, persisted + versioned) → `src/features` (views). Views call store actions, never localStorage. Browser APIs live in `src/services`.
- **Easy to use:** one obvious next step per screen (the next-step engine, `domain/nextStep.ts`); every page a hint/BackLink; on practice screens all controls in the bottom `ActionBar`; beginners hear a sentence before they must build or say it; 44 px targets; labels ≥ 13 px.
- **Both languages always:** every UI string in `src/shared/i18n/en.ts` + `ar.ts` (TS enforces matching keys); content text `{en, ar}`; check RTL.
- **German must be correct**, audio German-only (packs → TTS Worker → Claude voice (private, QA) → German browser voice → "unavailable"; never a non-German voice). Letters by German names. No digits in German text.
- **Teacher's order:** the course follows the teacher's Stunden exactly; **lesson ids are progress keys — never rename them** (reorder in `level.json`).
- **Owner decisions:** flexible pace, no daily limit/lock; **no XP**; only a gentle streak (days this week + longest run, never guilt); nothing is required to reach later lessons (skip / "I already know this").
- **Privacy:** never commit or log `private/`, class video links/keys, the class code, API keys, `.env*`, `.dev.vars`. `npm run privacy` must pass. Class materials ship only encrypted (`public/class-locked.js`); learners' AI keys stay in their browser.
- **Security:** no third-party scripts; strict CSP (`tools/seo/csp.ts`; media only `'self' blob: https:` — never `data:` audio); AI output as plain text.
- **AI is optional**; the site works fully without it. No paid backend, no keys of ours in the bundle.

## Feature index
| Folder | Purpose | Doc |
|---|---|---|
| `src/app` | router, Layout (tabs, audio stop on route change), full-screen first visit (FirstRun) | [CLAUDE.md](src/app/CLAUDE.md) |
| `src/features/home` | Today: main card from the next-step engine, plan checklist, Today done | [CLAUDE.md](src/features/home/CLAUDE.md) |
| `src/features/course` | Learn tab: Stunden in teacher's order, rings, "Where am I?" | [CLAUDE.md](src/features/course/CLAUDE.md) |
| `src/features/study` | the Continue path (`#/continue`), blocks, auto next set, completion | [CLAUDE.md](src/features/study/CLAUDE.md) |
| `src/features/next` | CompletionCard, NextInline, StundeMap (never stuck) | [CLAUDE.md](src/features/next/CLAUDE.md) |
| `src/features/lesson` | free lesson browsing: words, phrases, grammar, practice, done | [CLAUDE.md](src/features/lesson/CLAUDE.md) |
| `src/features/exercises` | exercise runner, all exercise types, ActionBar, feedback sheet | [CLAUDE.md](src/features/exercises/CLAUDE.md) |
| `src/features/practice` | Practice hub, learning ladder cards, match game | [CLAUDE.md](src/features/practice/CLAUDE.md) |
| `src/features/listen` | dialogue + story per Stunde (Listen / Listen + read) | [CLAUDE.md](src/features/listen/CLAUDE.md) |
| `src/features/audio` | usePlaylist + PlayerBar for multi-line audio | [CLAUDE.md](src/features/audio/CLAUDE.md) |
| `src/features/speaking` | Say it, pronunciation drills, voice talk, recordings | [CLAUDE.md](src/features/speaking/CLAUDE.md) |
| `src/features/skip` | "I already know this", quick check, placement test (`#/placement`), skipped badge | [CLAUDE.md](src/features/skip/CLAUDE.md) |
| `src/features/session` | Stunde page: class video, lessons, "Practise this Stunde" | [CLAUDE.md](src/features/session/CLAUDE.md) |
| `src/features/videos` | Me → Class, ClassVideo, class code unlock | [CLAUDE.md](src/features/videos/CLAUDE.md) |
| `src/features/class` | teacher's notes page per Stunde | [CLAUDE.md](src/features/class/CLAUDE.md) |
| `src/features/me` | Me tab: profile, account card, links to everything | [CLAUDE.md](src/features/me/CLAUDE.md) |
| `src/features/account` | sign up / in / out, magic link, sync status, account offer after the first block | [CLAUDE.md](src/features/account/CLAUDE.md) |
| `src/features/settings` | settings, appearance, data export/import | [CLAUDE.md](src/features/settings/CLAUDE.md) |
| `src/features/journey` | My progress: numbers, gentle streak, plan | [CLAUDE.md](src/features/journey/CLAUDE.md) |
| `src/features/plan` | optional study plan + finish date | [CLAUDE.md](src/features/plan/CLAUDE.md) |
| `src/features/words` | My words list | [CLAUDE.md](src/features/words/CLAUDE.md) |
| `src/features/search` | offline search DE/EN/AR + "Ask the teacher" | [CLAUDE.md](src/features/search/CLAUDE.md) |
| `src/features/explain` | "Explain this" (static + optional AI) | [CLAUDE.md](src/features/explain/CLAUDE.md) |
| `src/features/ai` | "Practise with your AI" prompt buttons | [CLAUDE.md](src/features/ai/CLAUDE.md) |
| `src/features/tutor` | AI tutor chat (own key / Claude copy) | [CLAUDE.md](src/features/tutor/CLAUDE.md) |
| `src/features/about` | About page | [CLAUDE.md](src/features/about/CLAUDE.md) |
| `src/features/dev` | owner-only: German audio QA + design system preview `#/dev/design` (dev/private) | [CLAUDE.md](src/features/dev/CLAUDE.md) |
| `src/domain` | pure rules: path, next step, ladder/SRS, practice, speech, German audio | [CLAUDE.md](src/domain/CLAUDE.md) |
| `src/store` | Zustand store, migrations, merge, selectors, repository | [CLAUDE.md](src/store/CLAUDE.md) |
| `src/content` | lesson JSON, levels, vocabulary, packs, listening, audio manifest | [CLAUDE.md](src/content/CLAUDE.md) |
| `src/services/audio` | German audio provider chain, the one `audio.stop()` | [CLAUDE.md](src/services/audio/CLAUDE.md) |
| `src/services/speech` | speech recognition, recorder, pronunciation assessment | [CLAUDE.md](src/services/speech/CLAUDE.md) |
| `src/services/class` | encrypted class materials: load, unlock, forget | [CLAUDE.md](src/services/class/CLAUDE.md) |
| `src/services/sync` | optional Supabase account + progress sync | [CLAUDE.md](src/services/sync/CLAUDE.md) |
| `src/services/device` | device-only data: own videos, recordings, prefs | [CLAUDE.md](src/services/device/CLAUDE.md) |
| `src/services/ai` · `tutor` · `claude` | own-key AI providers · tutor routing · Claude-hosted runtime | [ai](src/services/ai/CLAUDE.md) · [tutor](src/services/tutor/CLAUDE.md) · [claude](src/services/claude/CLAUDE.md) |
| `src/services/theme` | light / dark / system theme | [CLAUDE.md](src/services/theme/CLAUDE.md) |
| `src/styles` | design tokens (only place for colours/fonts/spacing) + global styles, AA contrast test | [CLAUDE.md](src/styles/CLAUDE.md) |
| `src/shared/ui` · `i18n` · `hooks` | shared components · EN/AR strings · hooks | [ui](src/shared/ui/CLAUDE.md) · [i18n](src/shared/i18n/CLAUDE.md) · [hooks](src/shared/hooks/CLAUDE.md) |
| `tools` | audio build, SEO/study pages, privacy gate, class lock, docs check | [CLAUDE.md](tools/CLAUDE.md) |
| `tts-worker` | Cloudflare German TTS Worker | [CLAUDE.md](tts-worker/CLAUDE.md) |
| `mcp` | MCP server for learners' own AI | [CLAUDE.md](mcp/CLAUDE.md) |
| `supabase` | DB migrations + RLS for accounts | [CLAUDE.md](supabase/CLAUDE.md) |

## Feature doc template (for new folders)
`# folder — title` · **Purpose** · **User flow / routes** · **Entry points** · **Files** · **State & data** · **Depends on / used by** · **Rules & gotchas** · **Tests** (exact commands) · **Status / TODO** · **Last updated** (date + commit). Max ~80 lines, facts only.

## Teacher's source files
`/Users/mac/Downloads/GR` (Stunde 1–9 notes, exercises, revision, the Hueber book PDF — copyrighted: reference by section/page only, never copy).
