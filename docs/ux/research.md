# UX research — summary (2026-12-28)

Two research tracks with sources: **[research-learning.md](research-learning.md)** (Duolingo, Busuu, Babbel, Memrise, Brilliant, Khan Academy, Anki) and **[research-ui.md](research-ui.md)** (Apple HIG, Material 3, Linear, Stripe, Notion, WCAG 2.2, fonts). The audit of our current site is **[audit.md](audit.md)**. This page is the short version: what we copy, and what we refuse.

## What the best learning products do — and what we copy
| Topic | Best practice | DeutschPfad |
|---|---|---|
| First run | Value in under a minute; 2–4 short questions; account only after the first lesson; "continue without" equally visible | Full-screen, one question per screen (language, level, optional placement), then the first word. Account card after the first finished lesson |
| Placement | Short adaptive check; you can always go back; placement never locks anything | 5-minute check → passed Stunden marked "skipped" (undoable), lands on the next Stunde |
| Path | Units with can-do titles, one clear current node, "jump here" test-out, never a hard lock | Path per level: Stunden as sections with a can-do line, lessons as nodes; "I know this — take the test" per Stunde |
| Lesson player | Full-screen focus, ✕ + thin progress bar, one task per screen, big targets, sticky Check → Continue, keyboard shortcuts on web | Same (Phase 4). Keep our learn-first ladder (meet → hear → recognise → build → recall) |
| Feedback | Banner slides up: green "Richtig!" / red with the correct answer, a one-line reason, audio of the right answer, "explain more" | Same; wrong items come back later in the session ("Try again") |
| End of session | Short, calm: what you can now say, accuracy, time, mistakes to review, ONE next step | `CompletionCard` restyled; the next-step engine decides the button |
| Review | Small capped review mixed in, weakest first, no growing backlog numbers | Keep ≤ 8 per block; a count badge only on the Practice "Review" card, never red, never on Today |
| Motivation | Humane: a gentle streak, a small optional daily goal, celebration of what you can do — not loss aversion | Gentle streak (days this week + longest run), optional minutes goal *if the owner agrees* |
| Skipping | Test-out and "I know this" everywhere, honest "skipped" state, undo | Keep the existing skip system; add "I don't know yet" |
| Speaking/listening | Hear first, slow audio, "can't speak now" without penalty | Keep; Listen / Listen + read player |

## Clean product UI — the rules we take
- **Restraint:** neutrals do the layout; one brand colour means "act / current"; yellow only as a small highlight fill (never text on light, never white text on yellow); semantic colours only with icon + words.
- **Type:** body 17 px / 1.5 (Arabic 1.7); German on learning cards 28–34 px, translation smaller; nothing under 13 px; reading column ≤ 65ch.
- **Space and shape:** 4-pt steps (mostly 8/16/24), targets ≥ 44 px (primary 52), radius 8 / 12 / 16 / 24.
- **Navigation:** 4 labelled tabs (bottom on mobile, rail/top on desktop), hidden only inside a focused lesson.
- **Components:** sheets for context (feedback, explain), dialogs only for destructive choices, toasts for low-stakes confirmations, every empty state offers a next step.
- **Motion:** 100–300 ms, explains a change, respects `prefers-reduced-motion`.
- **RTL:** logical CSS properties; German always LTR and isolated; media/audio controls never mirror; checkmarks and progress follow the reading direction.
- **Palette:** the brief's candidate mostly passes AA; fixes needed (ratios in research-ui.md): success `#2E9E5B` → `#1F7A45`, error `#D64545` → `#B93434`, info `#3A6EA5` → `#35648F`, green on tinted surfaces → `#25664A`; yellow text needs `#855F00`; dark theme needs lighter brand/semantic values (`#6CC79E`, `#6FD08F`, `#FF8F8A`, `#8DBBE8`) on charcoal `#16181D` / `#1E2128`.
- **Fonts:** **Atkinson Hyperlegible Next** (Latin, excellent ä ö ü ß, made for legibility) + **IBM Plex Sans Arabic** (400/600), both OFL, self-hosted and subset ≈ 115 KB. (Dyslexia benefits of any font have weak evidence: chosen for clear letterforms, not claims.)

## What we refuse (dark patterns)
Hearts/lives/energy · guilt or sad-mascot copy · a daily streak on Today or broken-streak messages · XP, gems, leagues, timed boosts (unless the owner overrides for XP) · growing backlog counts and red badges · reward-screen chains before the next step · forced sign-up or notification prompts on first run · hard-locked lessons, irreversible placement, "skipped" shown as mastered · paywalls on review or explanations.
