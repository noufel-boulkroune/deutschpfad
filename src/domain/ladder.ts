/**
 * The learning ladder (owner's decision 2026-12-18, CLAUDE.md "Learning method"):
 * beginners SEE + HEAR a word first, recognise it several times, and recall it last.
 *
 *   0 MEET          no test: see, hear (normal + slow), meaning, visual, tip
 *   1 LISTEN        hear the German (no text) → pick the meaning
 *   2 READ          see the German → pick the meaning
 *   3 CHOOSE GERMAN see the meaning (+ visual) → pick the German
 *   4 BUILD         meaning → build the German from tiles
 *   5 RECALL        meaning → say/type the German (never on the day the word was met)
 *
 * Up one stage after a success, down one after a mistake (never below 1 once met:
 * stage 0 means "not met yet"). Only answers from stage 3 up are spaced-repetition
 * reviews; stages 1–2 repeat within the session/day. Pure, unit tested.
 */
import { newCard, review, type Grade, type SrsCard } from "./srs";

export type Stage = 0 | 1 | 2 | 3 | 4 | 5;
export const MAX_STAGE: Stage = 5;
/** Answers from this stage on are FSRS reviews. */
export const SRS_FROM: Stage = 3;

export type LadderExercise = "meet" | "listen" | "read" | "chooseDe" | "build" | "recall";
export type LearningStyle = "beginner" | "advanced";
export type LearningStyleSetting = "auto" | LearningStyle;

/** A review card plus its place on the ladder. */
export interface WordCard extends SrsCard {
  stage: Stage;
  /** Day key (YYYY-MM-DD) the word was first met; absent for cards from before the ladder. */
  metOn?: string;
}

const clamp = (n: number): Stage => Math.max(0, Math.min(MAX_STAGE, n)) as Stage;

/** Success → up one; mistake → down one, but a met word never goes back to "not met". */
export function nextStage(stage: Stage, ok: boolean): Stage {
  if (ok) return clamp(stage + 1);
  return stage === 0 ? 0 : clamp(Math.max(1, stage - 1));
}

const LADDER: LadderExercise[] = ["meet", "listen", "read", "chooseDe", "build", "recall"];

/**
 * Which exercise a card gets. Beginner: the ladder; recall only at stage 5 and never on the
 * day the word was met (then it builds instead). Advanced: meet once, then recall.
 */
export function exerciseFor(stage: Stage, opts: { metToday: boolean; style: LearningStyle }): LadderExercise {
  if (stage === 0) return "meet";
  if (opts.style === "advanced") return "recall";
  if (stage === 5 && opts.metToday) return "build";
  return LADDER[stage];
}

export const countsForSrs = (stage: Stage) => stage >= SRS_FROM;

/** Beginner for A1.1, A1.2 and A2; advanced from B1 — unless the learner chose. */
export function effectiveStyle(setting: LearningStyleSetting | undefined, levelId: string): LearningStyle {
  if (setting === "beginner" || setting === "advanced") return setting;
  return /^(A1|A2)/i.test(levelId) ? "beginner" : "advanced";
}

/**
 * Stage for a card saved before the ladder existed. There is no grade log, so "≥ 2 good reviews"
 * is estimated as reviews − lapses. Never-reviewed cards haven't been met in Daily words → MEET.
 */
export function stageFromHistory(c: Pick<SrsCard, "reps" | "lapses">): Stage {
  if (c.reps === 0) return 0;
  return c.reps - c.lapses >= 2 ? 3 : 1;
}

export const stageOf = (c: Partial<WordCard> & Pick<SrsCard, "reps" | "lapses">): Stage => c.stage ?? stageFromHistory(c);

/** The learner met the word (MEET card). Creates it if needed. Re-meeting after a mistake keeps the stage. */
export function meet(card: WordCard | undefined, today: string, now = Date.now()): WordCard {
  const c: WordCard = card ?? { ...newCard(now), stage: 0 };
  // metOn = the day of the FIRST meeting only (a re-meet after a mistake doesn't make it "new today")
  const first = (c.stage ?? 0) === 0;
  return { ...c, stage: first ? 1 : c.stage, ...(c.metOn || first ? { metOn: c.metOn ?? today } : {}) };
}

/**
 * One answer on the ladder. `again` is a mistake; anything else a success.
 * From stage 3 up it is also an FSRS review (the scheduler decides the next due date).
 */
export function answer(card: WordCard, grade: Grade, opts: { now?: number; id?: string } = {}): WordCard {
  const ok = grade !== "again";
  const base = card.stage === 0 ? { ...card, stage: 1 as Stage } : card;
  const now = opts.now ?? Date.now();
  const scheduled: SrsCard = countsForSrs(base.stage) ? review(base, grade, now, opts.id) : base;
  const stage = nextStage(base.stage, ok);
  // Below the spaced-repetition stages a word repeats today, whatever FSRS said.
  const due = stage < SRS_FROM ? Math.min(scheduled.due, now) : scheduled.due;
  return { ...scheduled, due, stage, ...(base.metOn ? { metOn: base.metOn } : {}) };
}

/** Met, and due (stage 1–2 cards are always due until they reach the FSRS stages). */
export const isDueWord = (c: Pick<WordCard, "due" | "reps" | "lapses"> & { stage?: Stage }, now = Date.now()) => stageOf(c) >= 1 && c.due <= now;
