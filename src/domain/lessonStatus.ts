/**
 * Lesson status, incl. "skipped" ("I already know this", owner's decision 2026-12-26).
 *
 * A skipped lesson counts as finished for Continue, the next lesson, progress bars and the
 * journey, but it is shown differently from a lesson really done (the "Skipped" badge) and can
 * be undone any time. Nothing is ever required to reach later lessons. Pure, unit tested.
 */

/** The parts of saved lesson progress the status needs. */
export interface StatusProgress {
  step?: number;
  done?: boolean;
  /** When the learner skipped the lesson (ms). Absent = not skipped. */
  skipped?: number;
  blocks?: readonly string[];
  check?: unknown;
}

/** A block the learner worked through. Only opening a page (`seen:…`) is not starting a lesson. */
export const workedBlocks = (blocks: readonly string[] | undefined) => !!blocks?.some((b) => !b.startsWith("seen:"));

export type LessonStatus = "todo" | "doing" | "done" | "skipped";

/** Done wins over skipped (a skipped lesson studied later is simply done). */
export function lessonStatus(p: StatusProgress | undefined): LessonStatus {
  if (!p) return "todo";
  if (p.done) return "done";
  if (p.skipped) return "skipped";
  if ((p.step ?? 0) > 0 || workedBlocks(p.blocks) || p.check) return "doing";
  return "todo";
}

/** Done or skipped: the path and every progress count treat both as finished. */
export const isFinished = (p: StatusProgress | undefined) => !!p?.done || !!p?.skipped;

/** Lessons before `id` (in course order) the learner hasn't touched: offered once as "known" when opening a later lesson. */
export function untouchedBefore(order: readonly string[], progress: Record<string, StatusProgress | undefined>, id: string): string[] {
  const i = order.indexOf(id);
  if (i <= 0) return [];
  return order.slice(0, i).filter((x) => lessonStatus(progress[x]) === "todo");
}

/** Onboarding "Where do you want to start?": every lesson of the units before the chosen one. */
export function lessonsBefore(units: readonly { id: string; lessons: readonly { id: string }[] }[], unitId: string): string[] {
  const i = units.findIndex((u) => u.id === unitId);
  return i <= 0 ? [] : units.slice(0, i).flatMap((u) => u.lessons.map((l) => l.id));
}

/** Finished / skipped counts over the course's lessons (Home and Course show the same numbers). */
export function lessonCounts(order: readonly string[], progress: Record<string, StatusProgress | undefined>): { finished: number; skipped: number; total: number } {
  let finished = 0, skipped = 0;
  for (const id of order) {
    const st = lessonStatus(progress[id]);
    if (st === "done" || st === "skipped") finished++;
    if (st === "skipped") skipped++;
  }
  return { finished, skipped, total: order.length };
}

/**
 * May the learner be asked questions on this lesson? (owner 2026-12-30: teach first, then practise)
 * Yes when it is finished or skipped, its words are all met, or its teaching pages were opened.
 */
export function practiceReady(p: StatusProgress | undefined, teaching: readonly string[], allMet: boolean): boolean {
  return isFinished(p) || allMet || teaching.every((s) => p?.blocks?.includes(`seen:${s}`));
}
