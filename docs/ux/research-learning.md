# Learning-app UX research (for DeutschPfad)

Researched 2026-12-28. Apps change often (and A/B test), so treat screen details as snapshots.
Evidence marks: **[O]** official page or company blog, read · **[3P]** third party · **[S]** seen only in a search summary (page blocked or not opened), re-check before relying on it · **[J]** my judgement, not a finding.
Not covered well: exact feedback-banner wording, Brilliant's lesson UI, Babbel/Busuu lesson layout.

## 1. First run and placement

**What they do**
- Duolingo web [3P] [teardown](https://useronboarding.academy/onboarding-teardowns/duolingo): 13 steps before the first exercise, six of them questions (course, referral, why, how much you know, daily goal 5/10/15/20 min, "Start from scratch" vs "Find my level"). Lesson = 12 exercises. Account first asked at step 23, after lesson and reward screens, with a **"Later"** button.
- Duolingo placement is optional, roughly 5–10 min [S/3P] [guide](https://practicetestgeeks.com/duolingo/duolingo-duolingo-placement); it cannot be undone, but skipped lessons stay reviewable [O] [Duolingo 101](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo).
- Busuu: ~5-minute adaptive test, suggests a level, does not mark lessons completed (may mark older words/grammar "mastered"), can be retaken from the profile [S] [help](https://help.busuu.com/hc/en-us/articles/16526383831569-What-is-a-Placement-Test).
- Babbel: a short quiz offered on the dashboard after account creation; suggests the first lesson [S] [help](https://support.babbel.com/hc/articles/20202703767442).
- Brilliant: diagnostics pick a starting level [S] [brilliant.org](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/).

**Copy for DeutschPfad**
- At most 2 questions before the first word: interface language (EN / العربية), then "Where do you want to start?" (beginning / a Stunde). Everything else later, in context [J].
- First lesson before any account wall. The current start screen already has "Continue without an account"; keep it as prominent as sign-in (owner's decision stands) [J].
- Placement = suggestion, never a gate, always reversible (we already have "Reset skipped lessons").

**Avoid** referral-source and motivation-pitch screens; notification primers on first run; irreversible placement.

## 2. The path / map

**What they do**
- Duolingo: one linear path of circles; units with plain goal headers ("get directions", not "City 3"); a guidebook per unit; completed nodes are gold and re-openable; floating arrow returns to the current node; review mixed into the path [O] [new home screen](https://blog.duolingo.com/new-duolingo-home-screen-design/).
- Skip ahead: tap **"Jump here"** on a later section; passing a test unlocks it [O, German] [blog](https://blog.duolingo.com/der-neue-duolingo-lernpfad-ist-da/).
- Removing free choice drew a petition [3P] [change.org](https://www.change.org/p/no-you-are-not-an-apple-reinstate-the-non-linear-learning-path-on-duolingo).
- Khan: skills have levels Attempted → Familiar → Proficient → Mastered, which can go up or down [S] [help](https://support.khanacademy.org/hc/en-us/articles/5548760867853); levels cut a course into smaller celebrated milestones [O] [Khan blog](https://blog.khanacademy.org/?p=17224).

**Copy for DeutschPfad**
- Unit headers say the can-do goal ("Introduce yourself"), with "Stunde 3" as the secondary label (class order unchanged).
- Exactly one "current" marker; auto-scroll to it, and a "Back to where I am" button when it is off screen.
- Keep everything unlocked. States: to do · current · done ✓ · skipped (dashed). No padlocks.

**Avoid** locks, forced order, and reshuffling the path under a learner after an update.

## 3. Lesson player

**What they do**
- One exercise per screen, then a verdict band, then Continue; a mid-lesson cheer ("Amazing! 5 in a row!") [3P] [teardown](https://useronboarding.academy/onboarding-teardowns/duolingo).
- Listening: large speaker button plus a smaller **turtle** (slow) button; early listening items also show the text; "Can't listen now" skips audio items [O] [listening](https://blog.duolingo.com/covering-all-the-bases-duolingos-approach-to-listening-skills/), [S] [hearing aids](https://blog.duolingo.com/learning-with-hearing-aids/).
- Web keys: Enter = check / continue, 1–3 = pick an option [3P] [shortcuts](https://tutorialtactic.com/blog/duolingo-shortcuts/).
- Anki: Space/Enter = show answer, then Good; 1–4 = Again/Hard/Good/Easy [O] [studying](https://docs.ankiweb.net/studying.html).

**Copy for DeutschPfad**
- Fixed frame: ✕ (start side) + thin progress bar · one short instruction · content · bottom ActionBar with one primary button, **Check → Continue** in the same place.
- Speaker + turtle pair on every German item; same icons everywhere.
- Keys: 1–4 options, Enter check/continue, Space replay, R slow, Esc exit; ignore them while typing [J].
- ✕ never loses answered items; confirm only if something would be lost [J].

**Avoid** two primary buttons, controls split top/bottom, timers, auto-advance after an answer.

## 4. Feedback after an answer

**What they do**
- Coloured bottom band: praise ("Excellent!") with "Report" links [3P] [teardown](https://useronboarding.academy/onboarding-teardowns/duolingo); wrong answers show "Correct solution:" [3P] [review](https://blakecrosley.com/guides/design/duolingo).
- Missed items return at the end of the lesson marked "Previous mistake" [3P] [review](https://copycatcafe.com/blog/duolingo-review).
- "Why" on demand: Explain My Answer is optional, personalised to the error, now free [O] [blog](https://blog.duolingo.com/explain-my-answer-now-free).
- Brilliant: a wrong answer is a chance to revise; its tutor guides step by step before revealing [S] [brilliant.org](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/).
- Hearts: beginners were about twice as likely to run out mid-lesson, so Duolingo replaced them [O] [energy](https://blog.duolingo.com/duolingo-energy/). The replacement, energy, drains on **every** exercise [3P] [Android Authority](https://www.androidauthority.com/quitting-duolingo-energy-system-3599842/). Mistake review costs no energy [O].

**Copy for DeutschPfad**
- Right: short ("Richtig! ✓" + translation). Wrong: calm "Not yet", the correct German large, audio button, one-line reason (our `explain`), then "Explain this" for more.
- Mark the differing letters/word; say which rule or sound (W/V, ei/ie, er/ihr) [J].
- Wrong items come back once or twice later in the same session, labelled "Try again"; MEET card first (current ladder rule).
- Colour + icon + text, never colour alone.

**Avoid** hearts, lives, energy, sad mascots, "Wrong!" shouting, forcing a long explanation.

## 5. End of session

**What they do**
- Duolingo: "Lesson Complete!" with XP and accuracy, then score, streak, streak-goal commitment (7/14/30/50 days), quests, gems, then the account ask: about six screens in a row on day one [3P] [teardown](https://useronboarding.academy/onboarding-teardowns/duolingo).
- It A/B tests end copy and celebration animation; streak animations raised day-7 retention for new learners by 1.7% [O] [habit post](https://blog.duolingo.com/how-duolingo-streak-builds-habit).
- Anki: plain "Congratulations! You have finished this deck for now." [S] [forum](https://groups.google.com/g/anki-android/c/6RBrVWVE7Fs).

**Copy for DeutschPfad**
- **One** screen: what you can now say (3 German phrases, tappable audio), "8 of 10 right first time", words to see again; one primary "Continue", quiet "Finish".
- Short motion (< 1 s), honours `prefers-reduced-motion`, bigger only when a Stunde is finished [J].
- "Practise with your AI" stays secondary.

**Avoid** chains of reward screens, XP, gems, chests, speed stats, paywall-style upsells.

## 6. Review / spaced repetition

**What they do**
- Anki: deck shows New / Learning / To Review counts [O] [studying](https://docs.ankiweb.net/studying.html). With a backlog: stop new cards; "Relative overdueness" / ascending retrievability orders it; default target retention 90% [O] [deck options](https://docs.ankiweb.net/deck-options.html). Manual shows a user's split into "just due" and "overdue" so the pile is eaten at your own pace [O] [filtered decks](https://docs.ankiweb.net/filtered-decks.html).
- Memrise: Review, Speed Review, Difficult Words modes [O] [blog](https://www.memrise.com/blog/changes-to-the-memrise-app); difficult words in sets of 20 [S] [FluentU](https://www.fluentu.com/blog/memrise-review/); free plan up to 50 word reviews a day [O].
- Busuu: words labelled Weak / Medium / Strong, filterable; mixed review favours weak [S] [help](https://help.busuu.com/hc/en-gb/articles/16941990776593-How-can-I-review-my-vocabulary).
- Babbel: lesson words go to a Review manager; modes: flashcards, listen, speak, write [S] [help](https://support.babbel.com/hc/en-us/articles/360037496932-Memorizing-vocabulary), [how it works](https://www.babbel.com/how-babbel-works).
- Duolingo: practice built into the path, targets due items and mistakes [O] [101](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo).

**Copy for DeutschPfad**
- Keep: ≤ 8 per block, weakest first, no due counters. After a break: "Welcome back. Let's warm up with 8 words", and suggest no new words that block [J].
- My words: three plain strength labels (New · Growing · Strong) and "Practise the weak ones" [J, after Busuu].
- Mix review into Continue so learners never manage a queue.

**Avoid** red badges, "247 due", asking beginners to self-grade with four buttons.

## 7. Motivation without guilt

**What they do**
- Duolingo: splitting streak from daily goal gave +3.3% day-14 retention, +1% daily actives; the highest goal made streaks least likely [O] [post](https://blog.duolingo.com/improving-the-streak). Streak Freeze (max 2); company says streaks lean on loss aversion [O] [habit post](https://blog.duolingo.com/how-duolingo-streak-builds-habit).
- Brilliant: day = 3 problems or a concept; up to 2 Streak Charges, earned, never expire, applied automatically; long streaks may get a free save [O] [streak](https://brilliant.org/help/features/what-is-a-streak), [charge](https://brilliant.org/help/using-brilliant/what-is-a-streak-charge).
- Khan: **weekly** streak, one skill to Proficient per week (rewards learning, not attendance) [O] [blog](https://blog.khanacademy.org/?p=17224). It still resets if a week is missed [S].
- Criticism: streaks and "These reminders don't seem to be working" work through loss aversion and guilt [S] [ACM paper](https://dl.acm.org/doi/10.1145/3772063.3841650); crying-owl reminders called manipulative [3P, opinion] [Cursor TU/e](https://cursor.tue.nl/en/opinion/alain-starke/guilt-tripped-by-an-owl). XP boosts push rushing [3P] [Android Authority](https://androidauthority.com/duolingo-xp-boost-ux-trap-3674572).

**Copy for DeutschPfad**
- Already right: gentle streak only on the progress page ("3 days this week · longest run 6"), never "broken".
- Celebrate abilities ("You can order a coffee"), not attendance [J].
- Optional plan with estimated finish date (Busuu has the same [S] [study plan](https://blog.busuu.com/new-feature-study-plan-achieve-language-learning-goals/)); recalculate silently when days are missed.
- Reminders, if ever: opt-in calendar file chosen by the learner, neutral text.

**Avoid** flames on Home, freezes to buy, leaderboards, countdowns, guilt copy.

## 8. Skipping what you know

**What they do**
- Duolingo: optional placement; "Jump here" test-out; skipped lessons stay reviewable (section 1–2).
- Busuu: placement moves you, without faking completion [S].
- Khan: Course Challenge samples the whole course [S] [help](https://support.khanacademy.org/hc/en-us/articles/115002552631). Community posts ask for "skip / I don't know" in tests [3P] [forum](https://support.khanacademy.org/hc/hy/community/posts/360076063931/comments/360014006352).
- Anki: the learner's own rating (Easy) does it [O].

**Copy for DeutschPfad**
- Current design (skip sheet, 5-question quick check, "Skipped" ≠ "Done", undo) is stronger than most: keep it.
- Add "I don't know yet" in the quick check, so nobody must guess [J].
- Show the result as "4 of 5: you know this" or "Worth a look: 2 things", never "Failed".

**Avoid** marking skipped as mastered, irreversible choices, tests that punish trying.

## 9. Speaking and listening

**What they do**
- Duolingo: speaking from lesson one (repeat, translate aloud, short dialogues), mic as an optional input in writing tasks, speaking-only practice sets, sound drills and minimal pairs [O] [speaking](https://blog.duolingo.com/covering-all-the-bases-duolingos-approach-to-speaking-skills/).
- "Can't speak now" skips speaking for a while (about 15 min) [S, fan wiki] [TV Tropes](https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/Duolingo); an undo for accidental skips was being rolled out in 2026 [S] [Android Authority](https://androidauthority.com/duolingo-undo-skip-speaking-button-3696590).
- Babbel: mic can be switched off inside a lesson and back on [S] [help](https://support.babbel.com/hc/en-us/articles/19211305815570).

**Copy for DeutschPfad**
- Order: hear → hear slowly → repeat → say from memory (already the ladder).
- "I can't speak now" / "I can't listen now" as quiet links: skips that kind for the session, no penalty, shows text instead, undoable.
- Mic states in words: "Tap to speak" · "Listening…" · "Checking…"; show heard text with the missed word marked; play mine vs. native.
- After 2–3 misses offer "Continue" and queue it for later [J].

**Avoid** blocking progress on the recogniser; surprise mic permission (ask on first tap).

## 10. Accessibility and Arabic (RTL)

- Wrap every German run in `lang="de" dir="ltr"` (or `<bdi>` for unknown direction) so punctuation and order stay right [O] [W3C bidi](https://www.w3.org/International/articles/inline-bidi-markup/).
- Progress bars fill in reading direction (right → left in Arabic); clocks and circular arrows are not mirrored [S] [Material](https://m2.material.io/design/usability/bidirectionality.html).
- Media icons: sources disagree ([Material](https://m2.material.io/design/usability/bidirectionality.html) says don't mirror playback; [Wikimedia Codex](https://doc.wikimedia.org/codex/latest/style-guide/bidirectionality.html) says mirror) [S]. Recommendation: leave ▶ and the turtle unmirrored; mirror Back/Next arrows [J].
- German word-order tiles and letter tiles lay out left to right even in the Arabic UI [J].
- ✕ and Back sit at the logical start (CSS logical properties); feedback announced with `aria-live`; 44 px targets; captions/text always available for audio [J].

## Top 15 patterns to adopt (ranked by value ÷ effort) [J]

Several already exist; "keep" means protect it.

1. One obvious primary button; Check → Continue in one fixed place (keep).
2. Wrong answer: correct German + audio + one-line reason; "Explain this" on demand.
3. Missed items return later in the same session, labelled "Try again".
4. Speaker + turtle on every German item (keep).
5. "Can't speak / listen now", penalty-free and undoable.
6. One end screen: what you can now say, accuracy, next step.
7. Value before account; "continue without" equally visible.
8. Path headers as can-do goals; one current marker + "Back to where I am".
9. Small capped review inside Continue, weakest first, no counters (keep).
10. Warm, shorter "welcome back" block with no new words after a break.
11. Skip with quick check, honest "Skipped" state, undo (keep); add "I don't know yet".
12. Exit ✕ + thin progress bar that never loses work.
13. Web keyboard shortcuts (1–4, Enter, Space).
14. Plain strength labels in My words + "Practise weak ones".
15. Correct `lang`/`dir` isolation and RTL mirroring rules, tested in both languages.

## Dark patterns we refuse

- Hearts, lives, energy or anything that rations learning.
- Guilt or shame copy, sad-mascot reminders, "you're about to lose…".
- Daily streak on Home, broken-streak messages, paid or earned "repairs".
- XP, gems, chests, leagues, timed boosts that reward rushing.
- Growing backlog numbers and red badges.
- Reward-screen chains that delay the next step or the exit.
- Forced sign-up, or notification prompts on first run.
- Locked lessons, irreversible placement, skipped shown as mastered.
- Hiding review or explanations behind payment.
