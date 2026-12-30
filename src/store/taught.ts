import { allEntries, getLessons, type IndexedEntry } from "../content";
import { isFinished } from "../domain/lessonStatus";
import { isTaught, reachedIndex } from "../domain/taught";
import { useApp } from "./index";

/** Entries the learner may be shown next to `answer`, or drilled on without one (domain/taught.ts). */
export function taughtEntries(answer?: IndexedEntry): IndexedEntry[] {
  const { lessons, cards } = useApp.getState();
  const order = getLessons().map((l) => l.lesson.id);
  const ctx = { order, reach: reachedIndex(order, lessons), cards, finished: new Set(order.filter((id) => isFinished(lessons[id]))) };
  return allEntries().filter((e) => isTaught(e, ctx, answer));
}
