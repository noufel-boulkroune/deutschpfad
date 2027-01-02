import { getLesson, getPack, lessonCardIds } from "../content";
import { isFinished, practiceReady } from "../domain/lessonStatus";
import { stepsOf } from "../domain/journey";
import type { useApp } from "./index";

type S = Pick<ReturnType<typeof useApp.getState>, "lessons" | "cards" | "packs">;

export const teachingPages = (lessonId: string) => stepsOf(getLesson(lessonId)!.lesson).filter((s) => s === "words" || s === "phrases");

export function lessonReady(s: S, lessonId: string): boolean {
  const placed = getLesson(lessonId);
  if (!placed) return false;
  const ids = lessonCardIds(placed.lesson).all;
  return practiceReady(s.lessons[lessonId], teachingPages(lessonId), ids.length > 0 && ids.every((id) => (s.cards[id]?.stage ?? 0) >= 1));
}

/** An extra pack opens once the lesson it belongs to is finished (or skipped). */
export function packOpen(s: S, packId: string): boolean {
  const pack = getPack(packId);
  return !!pack && (!!s.packs[packId]?.done || isFinished(s.lessons[pack.after]));
}
