# UX audit, Phase 0 (2026-12-28)

## Summary: the 5 worst problems for a first-time user
1. **Six screens before the first German word card** (sign-in gate, 4 onboarding dialogs, topic check): 7 taps in EN, 9 in AR.
2. **The words don't match the app.** "How it works" says Home / Continue / Course; the app says Today / Start / Learn. "Grundlagen", "Stunde" and "block" are never explained.
3. **After the first block the site changes subject:** still in "der, die, das", the learner is sent to "the dialogue of Stunde 1", with three competing actions, one an unstyled browser button.
4. **Learn, Practice and Class are walls of equal rows and buttons.** Learn lists the same 10 lessons twice; Class has 12 identical full-width navy buttons.
5. **Heavy, shifting colour system:** navy header, navy hero card, navy buttons; the primary button turns gold, green, red or white depending on screen and theme.

## Method and limits
- 231 full-page screenshots in `docs/screens/phase-0/`: 390×844 (EN and AR, light and dark) and 1280×800 (EN light and dark, AR light), 33 each. New user, plus one returning user (`33`).
- `class-private.js` and all non-localhost requests were blocked, so no private material is in the images.
- The sign-in gate appears because this dev setup has accounts configured. "German audio check" on Me is dev-only and is ignored here.
- In full-page shots, fixed tab bars and action bars sit mid-image. That is a capture artifact and is not reported.
- Audio, microphone and real devices were not tested. Contrast was judged by eye, not measured.

## First-visit walk-through (390, EN, light)
Images are in `../screens/phase-0/`.

| # | Screen | Confusing moment |
|---|---|---|
| 1 | [Sign-in gate](../screens/phase-0/390-en-light-01-first-open.png) | A login form before any value. "Sign in" is preselected for a newcomer; "Continue without an account" looks secondary. English only until tapped. |
| 2 | [Welcome](../screens/phase-0/390-en-light-02-onboarding-1-welcome.png) | Asks the language again (already on the gate). |
| 3 | [Where to start](../screens/phase-0/390-en-light-03-onboarding-2-start-where.png) | "Stunde 0, 1, 2…" means nothing outside this class. List is cut off inside the sheet. |
| 4 | [Plan](../screens/phase-0/390-en-light-04-onboarding-3-plan.png) | 17 chips before lesson one. "Estimated finish: 15 December 2027" is discouraging. "Save my plan" outweighs "Skip". |
| 5 | [How it works](../screens/phase-0/390-en-light-05-onboarding-4-how.png) | Names tabs that don't exist (Home, Course). Class video matters only to classmates. "Look around first" lands on Today. |
| 6 | [Today](../screens/phase-0/390-en-light-06-today.png) | Greeting, instructions, hero card (eyebrow, title, unit, goal "0/6", empty bar, button), checklist, stats "0/39 lessons". "Grundlagen" unexplained. |
| 7 | [Topic check](../screens/phase-0/390-en-light-07-path-topic-check.png) | Offers a test to a complete beginner. |
| 8 | [First word](../screens/phase-0/390-en-light-08-meet-card.png) | Good. First thing actually learned. |
| 9 | [Listen and choose](../screens/phase-0/390-en-light-09-ladder-listen.png), [wrong](../screens/phase-0/390-en-light-10-feedback-wrong.png), [match](../screens/phase-0/390-en-light-14-match-game.png) | Clear. |
| 10 | [Block done](../screens/phase-0/390-en-light-15-block-complete.png) | "Listen now", "Back to Today", "Keep learning instead", then a long "Where am I?" list. |
| 11 | [Today after](../screens/phase-0/390-en-light-16-today-after-block.png) | Main card is now "Listen". "Review" is ticked although the learner never reviewed. |

Dialogs before learning: **4 onboarding sheets**, plus the gate and the topic check. Taps to the first German word card: **7** via "Look around first" (6 via "Start the course"); 9 in Arabic.

## Issues
Severity: B blocker, M major, m minor. No outright blocker was found.

| # | Screen | Problem | Sev | Type | Screenshot (`../screens/phase-0/`) |
|---|---|---|---|---|---|
| 1 | First run | 6 screens stacked before learning; language asked twice. | M | pop-up | 390-en-light-01…07 |
| 2 | Onboarding, Today | Home/Continue/Course versus Today/Start/Learn. Also "Practise your Stunde" versus "Practise this Stunde". | M | label | 390-en-light-05, -06, -17 |
| 3 | Everywhere | Jargon: Stunde, Lektion, Grundlagen, Idee, block, Vorschau, "Sound & grammar packs". | M | confusion | -06, -17, -23 |
| 4 | Block done | "Keep learning instead" is a raw grey browser button (`.barlink` has no button reset, `global.css:525`). All themes and languages. | M | inconsistency | 390-en-light-15, 390-ar-light-15 |
| 5 | Block done | "Back to Today" ghost is see-through: list text shows behind it; label wraps to 2 lines. | M | layout | 390-en-light-15 |
| 6 | Block done, Today | Next step jumps to Stunde 1 dialogue while the learner is in Grundlagen. | M | confusion | -15, -16 |
| 7 | Today | "Review ✓" after only learning new words. | m | confusion | -16 |
| 8 | Today | Too much before and around the button: 3-line instruction, goal line, empty bar, "0/39 lessons". Gold-on-navy eyebrow and goal compete with the gold button. | M | layout | -06 |
| 9 | Colour | Navy `#14213d` on header, hero, buttons, chips, step tabs and badges. Hero reads as a dark slab; thin secondary text on it is faint. | M | colour | -06, -17, -28 |
| 10 | Buttons | Primary is navy (lessons), gold (Today), green/red (feedback), near-white (dark). Play is gold, mic navy, slow white. | M | inconsistency | -06, -08, -10, -11; dark -08 |
| 11 | Dark | Large solid white buttons and unit badges glare; Class is a stack of white slabs. | M | colour | 390-en-dark-28, -17 |
| 12 | Dark | Cards, rows and borders are almost the same value as the background; muted text is small and dim. | m | contrast | 390-en-dark-23, -32 |
| 13 | Learn | "Where am I?" repeats the open Grundlagen list right below: 10 lessons twice. | M | layout | -17 |
| 14 | Learn | Grundlagen's 10 abstract grammar ideas (cases, separable verbs) are the beginner's first path, ahead of "Hallo". "I know this — skip" reads like a primary choice. | M | confusion | -17, -06 |
| 15 | Lesson | Header holds Back, "I already know this", a bare video icon, breadcrumb, title, 4 step tabs, a prompt, a hint and a goal. Content starts below half the screen. | M | layout | -18, -22 |
| 16 | Lesson | "Mark the earlier lessons as known?" (grey box, Yes/No) repeats on all 4 steps until answered; "No" is barely a button. | M | pop-up | -18, -20, -21, -22 |
| 17 | Lesson words | ⓘ is drawn on top of a faded ▶ in every card and crowds long words ("Guten Morgen!"). | M | layout | 390-en-light-19, 1280-ar-light-18 |
| 18 | Lesson phrases | Each card has Listen, Slow, ⓘ, then Say it on a second row: long, repetitive page. | m | layout | -20 |
| 19 | Practice | 6 tools + 3 packs + 16 topics as identical rows; no suggested start. | M | confusion | -23 |
| 20 | Practice | "Talk with your AI tutor" and "Send recordings to my teacher" offered to someone with no key, teacher or recording. | m | confusion | -23 |
| 21 | Listen | Dialogue rows show only "Sara …", which looks like loading or broken. Start buttons float over the list; dictation and quiz sit on the same page. | M | confusion | -24, -25 |
| 22 | Class | Locked state still shows 12 cards, each with "Unlock with the class code above" and a full-width navy button. | M | layout | -28 |
| 23 | Class | Chip "Lektion 14 · W-Fragen & Ja/Nein-Fragen" breaks into two columns with a stray "·". | m | layout/RTL | 390-en-light-28, 390-ar-light-28 |
| 24 | Me, hints | A blue ⓘ banner on almost every page restates the title; users learn to skip them. | m | layout | -27, -29, -31 |
| 25 | Type | Tab labels `.72rem` (about 12px), also goal, Lektion and `.btnsub` text; below the project's own 13px rule. About 40 distinct font sizes. | m | contrast/label | -06, -17 |
| 26 | Shapes | Pill chips, rounded rectangles, tinted boxes (blue, yellow, grey, green) and round buttons mix with no rule. | m | inconsistency | -18, -29 |
| 27 | AR | The play triangle is mirrored (◀) on the big play buttons (`global.css:214, 476, 529`). Media controls should not flip. | M | RTL | 390-ar-light-08, -09 |
| 28 | AR | Mixed text reorders badly: sound tip ends "Schule، / .Tasche"; a mixed German/Arabic grammar title in search is hard to read; German lesson titles sit on the left of an RTL page. | M | RTL | 390-ar-light-08, -32, 1280-ar-light-18 |
| 29 | AR | Gate stays English until "العربية" is tapped. Arabic bold headings and tiny 2nd-line text look crowded. | m | RTL | 390-ar-light-01, -23 |
| 30 | AR | Grammar table headers "GERMAN / LITERALLY" and translations stay in English. | M | RTL | 390-ar-light-21 |
| 31 | Desktop | A phone layout centred at 760px: about 40% empty, buttons stretch 700px, action bar sits far from the card, long lists stay one column. | m | layout | 1280-en-light-08, -23, -28 |
| 32 | Motion | "Next: …" auto-advances after 2 s (code; not captured). Short for a beginner reading it. | m | motion | `StudyPage.tsx` AutoNext |

## Already works well (keep)
- **MEET card:** large German word, highlighted sound with a one-line tip, meaning, example, controls in thumb reach.
- **Listen/read/choose ladder:** one task per screen, large options, simple progress bar, small visuals.
- **Feedback sheet:** clear colour + icon + word = meaning, playable, one Continue, "this word will come back".
- **Match game:** short and friendly.
- **Today's idea** of one main button, with a small checklist; "stop any time" wording.
- **Four labelled tabs** with a clear active state, in both directions.
- **Arabic mirroring** of layout, lists, progress bar and arrows is mostly right.
- **No XP, streak pressure or review pile**; calm completion stats.
- **Dark theme** exists everywhere and feedback colours hold up in it.

## Suggested order of work
1. First run: gate becomes a small "sign in" link, onboarding becomes one language choice, then the first word (issues 1, 2, 14).
2. One colour and button system; soften navy; fix the two broken controls (4, 5, 9, 10, 11).
3. Cut Today, Learn, lesson header, Practice and Class down (8, 13, 15, 16, 19, 22).
4. Arabic pass (27–30), then desktop layout (31).
