/**
 * Spaced repetition with FSRS (the algorithm used by Anki and most modern SRS apps).
 * This module hides ts-fsrs behind a tiny, JSON-friendly API so the scheduler can be
 * swapped or tuned without touching the store or the UI.
 */
import { DefaultScheduler, Rating, State } from "ts-fsrs";

export type Grade = "again" | "hard" | "good" | "easy";

/** What we persist for every card (plain JSON). */
export interface SrsCard {
  stability: number;
  stabilityFast: number;
  difficulty: number;
  state: number;
  scheduleStatus: string;
  /** epoch ms */
  due: number;
  /** epoch ms, or null if never reviewed */
  lastReview: number | null;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler>>;
type FsrsCard = Parameters<Scheduler["review"]>[0]["card"];

let scheduler: Scheduler | null = null;

/** Call once at startup (the scheduler is created asynchronously). */
export async function initSrs(): Promise<void> {
  if (!scheduler) scheduler = await DefaultScheduler({ version: "FSRS-7", desiredRetention: 0.9, enableFuzz: true, learningSteps: [], relearningSteps: ["10m"] });
}
function s(): Scheduler {
  if (!scheduler) throw new Error("initSrs() must run before scheduling");
  return scheduler;
}

const RATING: Record<Grade, typeof Rating.Again | typeof Rating.Hard | typeof Rating.Good | typeof Rating.Easy> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

function toFsrs(c: SrsCard, id: string): FsrsCard {
  const base = s().newCard({ now: new Date(c.due) });
  return {
    ...base,
    cardId: id,
    stability: c.stability,
    stabilityFast: c.stabilityFast,
    difficulty: c.difficulty,
    state: c.state,
    scheduleStatus: c.scheduleStatus,
    dueAt: new Date(c.due),
    lastReviewAt: c.lastReview == null ? null : new Date(c.lastReview),
    reps: c.reps,
    lapses: c.lapses,
    scheduledDays: c.scheduledDays,
    learningStep: c.learningStep,
  } as FsrsCard;
}

function fromFsrs(c: FsrsCard): SrsCard {
  const r = c as unknown as Record<string, unknown>;
  return {
    stability: Number(r.stability) || 0,
    stabilityFast: Number(r.stabilityFast) || 0,
    difficulty: Number(r.difficulty) || 0,
    state: Number(r.state) || 0,
    scheduleStatus: String(r.scheduleStatus ?? "new"),
    due: (r.dueAt as Date).getTime(),
    lastReview: r.lastReviewAt ? (r.lastReviewAt as Date).getTime() : null,
    reps: Number(r.reps) || 0,
    lapses: Number(r.lapses) || 0,
    scheduledDays: Number(r.scheduledDays) || 0,
    learningStep: Number(r.learningStep) || 0,
  };
}

/**
 * A never-reviewed card. Plain data on purpose: it must work before initSrs()
 * (the store builds cards while loading saved data at startup).
 */
export function newCard(now: number = Date.now()): SrsCard {
  return { stability: 0, stabilityFast: 0, difficulty: 0, state: State.New, scheduleStatus: "new", due: now, lastReview: null, reps: 0, lapses: 0, scheduledDays: 0, learningStep: 0 };
}

/**
 * Same-day learning steps are off (the learning ladder repeats words within the day), so a card
 * in FSRS "Learning" (after "again" on a new card) could never graduate. Such cards are reviewed
 * as new again — counts (reps, lapses) are kept — so the next good answer schedules them in days.
 */
function graduatable(c: SrsCard, now: number): SrsCard {
  return c.state === State.Learning ? { ...newCard(now), reps: c.reps, lapses: c.lapses } : c;
}

export function review(card: SrsCard, grade: Grade, now: number = Date.now(), id = "card"): SrsCard {
  const res = s().review({ card: toFsrs(graduatable(card, now), id) as never, grade: RATING[grade], now: new Date(now) });
  return fromFsrs(res.card);
}

export const isDue = (c: SrsCard, now: number = Date.now()) => c.due <= now;
export const isNew = (c: SrsCard) => c.state === State.New;

/**
 * How well the learner knows a card, 0..1 (recall probability today).
 * Used to pick the exercise style: recognise → recall → speak.
 */
export function strength(c: SrsCard, now: number = Date.now()): number {
  if (c.state === State.New || !c.lastReview) return 0;
  const days = Math.max(0, (now - c.lastReview) / 86_400_000);
  // FSRS power forgetting curve, close enough for UI purposes.
  return Math.pow(1 + (19 / 81) * (days / Math.max(c.stability, 0.01)), -0.5);
}

/**
 * Convert a card from the old Leitner boxes (v1 of the site) to FSRS.
 * box 0..7 mapped to interval days [0,1,2,4,7,15,30,60].
 */
export function fromLegacyBox(box: number, dueIso: string, now: number = Date.now()): SrsCard {
  const INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60];
  const days = INTERVALS[Math.min(Math.max(box, 0), INTERVALS.length - 1)];
  const due = Date.parse(dueIso + "T00:00:00") || now;
  if (box <= 0) return { ...newCard(now), due: Math.min(due, now) };
  return {
    ...newCard(now),
    stability: Math.max(days, 0.5),
    stabilityFast: Math.max(days, 0.5),
    difficulty: 5,
    state: State.Review,
    scheduleStatus: "review",
    due,
    lastReview: due - days * 86_400_000,
    reps: box,
    scheduledDays: days,
  };
}

/** When would the card come back if graded now? (epoch ms) */
export const previewDue = (card: SrsCard, grade: Grade, now: number = Date.now()) => review(card, grade, now).due;

/** Rough wait for button hints: minutes under an hour, hours under a day, else days. */
export function waitUnits(ms: number): { n: number; unit: "min" | "hour" | "day" } {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return { n: min, unit: "min" };
  const h = Math.round(min / 60);
  if (h < 24) return { n: h, unit: "hour" };
  return { n: Math.round(h / 24), unit: "day" };
}
