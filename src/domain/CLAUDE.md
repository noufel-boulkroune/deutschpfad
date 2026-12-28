# src/domain — pure learning rules

**Purpose:** All course logic (what to do next, ladder, SRS, practice, speech checking, German audio rules, prompts) as pure functions over plain data. Unit tested.

**User flow / routes:** none — pure logic.

**Entry points:**
- `path.nextBlock(PathState)` → the next `Block` behind "Continue"; `remainingBlocks`, `courseShare`, `lessonStep`.
- `nextStep.nextStep(input)` → `auto` | `unitDone` | `plan` | `todayDone`; `unitSteps` = "Where am I?" for a Stunde.
- `ladder.answer(card, grade)` / `meet` → updated `WordCard`; `srs.review` (FSRS).
- `speech.compareSpeech(target, alternatives)` → word-by-word `SpeechResult`.

## Files (tests are `<name>.test.ts` beside the module)

**Path & next step**
- `path.ts` — Continue engine: check → learn → phrases → grammar → practice, packs, extra topics, mixed reviews
- `nextStep.ts` — one "what next and why" for finish screens and Today; Stunde steps
- `lessonStatus.ts` — todo / doing / done / skipped, lesson counts, untouched earlier lessons
- `check.ts` — "Can I do this?" and the quick check before skipping (pass ≥ 80 %)
- `plan.ts` — optional study plan, finish date, new-words suggestion, days away
- `journey.ts` — local day keys, `addDays`, lesson step order

**Learning ladder & SRS**
- `ladder.ts` — stages 0 MEET … 5 RECALL, exercise per stage, stage up/down
- `wordSession.ts` — one-topic word batches (3–5), rounds, retries, match game
- `srs.ts` — ts-fsrs wrapper (`initSrs`, `review`, `strength`, legacy boxes)
- `cards.ts` — card ids `w:<German>` / `p:<German>`
- `review.ts` — quiz distractors

**Practice & exercises**
- `practice.ts` — lesson queue, parts of 6, session state and score
- `exercisePool.ts` — generated pool (sets of 24), mixed Stunde review, weekly test
- `unitPractice.ts` — "Practise this Stunde" queue
- `answers.ts` — typed/built answer checking
- `dictation.ts` — gentle per-word dictation grading, umlaut keys
- `conjugation.ts` — present tense (regular pattern + listed irregulars)
- `skills.ts` — item and skill log, item weights, weak sounds

**Speech & pronunciation**
- `speech.ts` — transcript vs target (umlauts not folded)
- `listening.ts` — microphone rules: `LISTEN_PROFILES` (reading / recall), restarts, transcript merge
- `pronunciation.ts` — pronunciation loop, weak-sound drills, strict pass
- `assessment.ts` — Azure de-DE result → `SpeechResult`; labelled mock
- `soundTips.ts` — tips from sound swaps the recogniser shows
- `sounds.ts` — tricky-sound spans, build tiles, look-alike distractors
- `recordingShare.ts` — file names/message for "send to my teacher"

**German audio rules**
- `germanSpeech.ts` — voice whitelist, SSML `de-DE`, TTS text check, cache material (also used by `tts-worker`, `mcp`, audio builder)
- `german.ts` — letter names, syllable spelling, `numberToGerman`, `isGermanText`
- `audioQa.ts` — word list for `#/dev/audio-check`

**Listening & progress**
- `progress.ts` — today's plan (Learn → Listen → Speak → Review), gentle streak, word timings
- `playlist.ts` — player bar state and speeds (1 / 0.75)
- `shadowing.ts` — pause length for listen → repeat

**AI prompts & explain**
- `aiPrompt.ts` — "Practise with your AI" prompt (≤ 1400 chars) and provider links
- `explain.ts` — "Explain this" and writing-correction prompts, grounded in the lesson
- `conversation.ts` — voice conversation prompt and reply parsing
- `aiModels.ts` — own-key providers, key patterns, model choice (also read by the CSP)

**Misc**
- `intro.ts` — "Introduce yourself" sentences from choices
- `examples.ts` — example sentence for the MEET card
- `search.ts` — offline DE/EN/AR search and ranking
- `slug.ts` — study-page slugs
- `videoLink.ts` — https video links: direct / embed / open; `EMBED_ORIGINS` (CSP)

**State & data:** none held here; callers pass data and `now` / `rnd` where they matter.

**Depends on / used by:** depends on `ts-fsrs` and type-only imports from `content/types`. Used by `store`, `features`, `services`, `content`, `tools`, `mcp`, `tts-worker`, `vite.config.ts` (via `tools/seo/csp.ts`).

**Rules & gotchas:**
- No React, store, services or browser APIs. Tests may import `../content`.
- Learning method (root CLAUDE.md): never recall before stage 5 or on the day a word was met; only stage ≥ 3 answers are FSRS reviews.
- Skipped lessons count as finished; nothing is required to reach later lessons.
- Speech feedback is strict: "great" only when every word is right.
- Never a non-German voice; never send bare letters to TTS.
- No streak warnings, XP or daily limits.

**Tests:** `npx vitest run src/domain` (from the project root)

**Status / TODO:** Azure scoring is a labelled demo until a key exists (ROADMAP U7.2).

**Last updated:** 2026-12-28 · commit 4cb728f
