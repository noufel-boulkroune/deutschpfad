/**
 * "I already know this" — pure state changes behind the store's skip actions (unit tested).
 * Skipping never touches other progress; undoing a skip only removes the skip mark.
 */
import { answer, type WordCard } from "../domain/ladder";
import { newCard } from "../domain/srs";
import type { LessonProgress } from "./types";

type Lessons = Record<string, LessonProgress>;
const blank = (): LessonProgress => ({ step: 0, done: false, best: 0 });

/** Mark lessons as skipped. Lessons already done stay done (and aren't marked). */
export function skipLessons(lessons: Lessons, ids: readonly string[], t: number): Lessons {
  const out = { ...lessons };
  for (const id of ids) {
    const cur = out[id] ?? blank();
    if (cur.done || cur.skipped) continue;
    out[id] = { ...cur, skipped: t, updatedAt: t };
  }
  return out;
}

/** Back to "not started" (or to where the learner was before skipping). `ids` omitted = every skipped lesson. */
export function unskipLessons(lessons: Lessons, ids: readonly string[] | null, t: number): Lessons {
  const out = { ...lessons };
  for (const id of ids ?? Object.keys(out)) {
    const cur = out[id];
    if (!cur?.skipped) continue;
    const rest = { ...cur, updatedAt: t };
    delete rest.skipped;
    out[id] = rest;
  }
  return out;
}

/**
 * Undo also takes back the review cards that skip added ("Add these words to my review"), as long
 * as they are untouched since: same time stamp as the skip. So the lesson's words are taught again.
 */
export function dropSkipCards(cards: Record<string, WordCard>, items: readonly string[], skippedAt: number | undefined): Record<string, WordCard> {
  if (!skippedAt) return cards;
  const out = { ...cards };
  for (const id of items) if (out[id]?.updatedAt === skippedAt) delete out[id];
  return out;
}

/** The quick check was passed: the lessons are done with that score (a skip mark goes). */
export function passLessons(lessons: Lessons, ids: readonly string[], score: number, t: number): Lessons {
  const out = { ...lessons };
  for (const id of ids) {
    const cur = { ...(out[id] ?? blank()) };
    delete cur.skipped;
    out[id] = { ...cur, done: true, known: true, best: Math.max(cur.best, score), completedAt: cur.completedAt ?? t, updatedAt: t };
  }
  return out;
}

/** "Don't ask again" for the "Mark the earlier lessons as known?" offer on this lesson. */
export function markSkipAsked(lessons: Lessons, id: string, t: number): Lessons {
  return { ...lessons, [id]: { ...(lessons[id] ?? blank()), skipAsked: true, updatedAt: t } };
}

/**
 * "Add these words to my review": already-known cards. Beginner ladder stage 3 ("choose the
 * German") with one "easy" review, so the first interval is long and they come back rarely.
 * Cards already at stage 3 or higher keep their schedule.
 */
export function addKnownCards(cards: Record<string, WordCard>, ids: readonly string[], t: number, today: string): Record<string, WordCard> {
  const out = { ...cards };
  for (const id of ids) {
    const c = out[id];
    if (c && c.stage >= 3) continue;
    const base: WordCard = { ...(c ?? newCard(t)), stage: 3, metOn: c?.metOn ?? today };
    out[id] = { ...answer(base, "easy", { id, now: t }), stage: 3, updatedAt: t };
  }
  return out;
}
