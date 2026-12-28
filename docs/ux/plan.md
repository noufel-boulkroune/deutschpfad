# DeutschPfad — UX plan (Phase 0 result, 2026-12-28)

Goal: **anyone opens the site and just studies.** Based on [audit.md](audit.md) (32 issues, the 5 worst: six screens before the first word, words that don't match the app, the path changing subject after one block, walls of equal rows, a heavy shifting navy colour system) and [research.md](research.md).

## Principles
1. **First German word within 60 seconds** of arriving; nothing blocks studying (account, plan, tips all come later and are optional).
2. **One obvious next step on every screen** (the existing next-step engine); one primary button, in the same place.
3. **The path never changes subject unexpectedly:** Today follows *where you are* (the current lesson/Stunde), not a separate checklist that jumps elsewhere.
4. **Plain words, one name per thing**, explained once (Stunde = "class session", Lesson, Practice, Review).
5. **Calm look:** warm paper, near-black ink, one green, yellow as a small highlight; same components everywhere; equally good in Arabic, dark and desktop.
6. **Skip what you know, honestly** (placement + "I know this", always undoable). No guilt, no XP economy, no locks.

## Information architecture
```
Header: logo · search · language (EN/عربي)            Tabs (labelled): Today · Learn · Practice · Me
Today      hero card "Continue: <lesson> · step x of y" → ONE button
           today's plan checklist (never repeats the hero) · goal ring (if adopted) · gentle streak
           states: first day · normal · welcome back (3-min review first) · today done ✓ (+ one more)
Learn      level switcher (A1.1 · A1.2 "coming, test out") → path: Stunden as sections, lessons as nodes
           Stunde page: progress ring, lessons, dialogue + story, practice, review,
                        class video row (unlocked) or "Unlock with class code", "I know this — take the test"
Practice   Review due (count) · My mistakes · Daily words · Listening · Speaking · Stunde test · Weekly test
           each card: minutes + why it matters; calm empty states
Me         profile · account card (sign in/sync | saved on this device + export/import)
           Progress (charts, streak) · My words · Class (unlock status, videos, notes, forget code, links)
           Settings (language, theme, audio speed, words per block, sounds, goal) · AI tutor · Resources · About
Focus mode (no tabs): lesson player · path blocks · placement · quick check · tests — ✕ to exit
```
Routes stay hash-based; old routes keep redirecting. Lesson ids never change.

## User flows
**A. First visit (total beginner)** — Welcome ("Learn German step by step, free. English + Arabic.") → language → "How much German do you know?" (Nothing / A few words / I finished A1.1 …) → [Nothing] → first lesson starts (Hallo / alphabet, Stunde 1 order) → first word card ≤ 60 s → lesson end card (what you can say now + next step) → small skippable card "Save your progress on all your devices" (only if accounts are on) → Today.
**B. Skip-ahead learner** — Welcome → language → "I finished Stunden 0–3" or "A few words" → optional 5-min placement (2 items per Stunde, no speaking) → passed Stunden marked "skipped" (undoable, honest badge) → lands on the first unpassed lesson (e.g. Stunde 4).
**C. Daily return** — Today: hero "Continue: <lesson> · step 2 of 4" → one block (~5 min) → end card → next step from the engine (same lesson first; Listen/Speak/Review of *the current Stunde* when the lesson part is done) → "Today done ✓" + optional one more.
**D. Back after a week** — Today: "Welcome back. A quick 3-minute review first?" (≤ 8 weakest words, no new words) → then the hero continues where they stopped. No guilt, no backlog numbers.
**E. Classmate on a new phone** — Me → Class (or the Stunde page row) → enter the class code once → videos + notes; signed in → the code syncs and unlocks other devices automatically; a video that can't play inside → "Open video".

## Screen list (by phase)
| Phase | Screens / components |
|---|---|
| 1 Design system | tokens (light/dark, AA-checked in tests), fonts, Button, Card, ListRow, Tabs, BottomNav, TopBar, Sheet, Toast, ProgressBar/Ring, Chip, EmptyState, Skeleton, AudioButton, PlayerBar, FeedbackBanner, StepDots; `#/dev/design` |
| 2 First visit | Welcome, Language, Level, Placement, (Goal), first-lesson hand-off, post-lesson account card, ≤ 3 one-time tooltips; returning visitors skip straight to Today |
| 3 Nav + Today | header, tabs (bottom/rail), Today states (first day, normal, welcome back, done) |
| 4 Lesson player | focus shell (✕ + progress), task screens for every exercise type, FeedbackBanner, keyboard, end of session |
| 5 Learn | path map, Stunde page, Stunde done, upcoming level page with "test out" |
| 6 Practice | hub cards with time + why, empty states |
| 7 Me | profile, account card, progress charts, words, class, settings, about/privacy |
| 8 Polish | motion, a11y (focus, 200 % zoom, RTL), Lighthouse ≥ 90, self-hosted subset fonts, copy pass |
| 9 Test | persona walk-throughs (beginner, A1.1-knower, returning, classmate on new phone), 2 reviewers, before/after page |

## Fixes to fold in (from the audit)
Language asked twice · onboarding names tabs that don't exist · "Keep learning instead" unstyled button · see-through "Back to Today" · "Review ✓" when nothing was reviewed · Learn lists 10 lessons twice · lesson header too tall, "Mark earlier lessons as known?" repeating on every step · ⓘ drawn over ▶ on word cards · Practice offers AI tutor / teacher recordings to people without them · locked Class page shows 12 identical cards · hint banners on every page (keep at most one, only where needed) · labels < 13 px · mirrored play icons in Arabic · English grammar headers in Arabic · German titles misplaced in RTL · desktop = stretched phone layout · `PronLoop` audio not stopped by `audio.stop()`.

## Decisions for the owner (needed before the phase that uses them)
**Answered 2026-12-28 (owner): all six as recommended** — 1 beginners start at Stunde 0/1, Grundlagen becomes optional "Big ideas"; 2 optional daily goal (5/10/15/20, calm ring, can be off); 3 no XP on the end screen; 4 Atkinson Hyperlegible Next + IBM Plex Sans Arabic; 5 green #2E7D5B + logo yellow; 6 account offered only after the first lesson.

1. **Where does a total beginner start?** Today the path starts with *Grundlagen* (10 abstract grammar ideas) before "Hallo". The audit flags this as confusing. **Recommended:** start beginners at Stunde 0/1 (alphabet → Hallo) and make Grundlagen an optional "Big ideas" section in Learn, with each idea shown as a one-screen tip when it first matters. (Changes the 2026-12-26 decision "Grundlagen before Stunde 0"; lesson ids unchanged.) — Phase 2
2. **Daily goal in minutes** (brief Phase 2–3) vs. the 2026-12-24 decision "no daily goal". **Recommended:** optional goal (5/10/15/20, default off/10), shown as a calm ring, never a guilt message, can be turned off. — Phase 2
3. **XP on the end screen** (brief Phase 4) vs. "no XP" (2026-12-27). **Recommended:** no XP; show "what you can now say", accuracy, time, words learned. — Phase 4
4. **Fonts:** Atkinson Hyperlegible Next + IBM Plex Sans Arabic (recommended), or Lexend / Inter + Noto Sans Arabic. — Phase 1
5. **Brand colour:** green `#2E7D5B` with the logo yellow as accent (recommended, AA-checked), or another hue. — Phase 1
6. **Account start screen:** the brief asks for the account only after the first lesson; this replaces the 2026-12-26 "start screen = sign in" decision. (Assumed yes.) — Phase 2

## Out of scope / unchanged
Course order and lesson ids; German content; audio chain; skip rules; sync model; privacy rules (class materials stay encrypted, code never committed).
