/**
 * Extra practice files (`levels/<level>/extra/*.json`: dialogues, writing tasks, minimal pairs)
 * attached to their lessons as `lesson.extra`. Shared by the app, the audio builder and the Node
 * content loader, so every place sees the same extras (and every extra text gets audio).
 */
import type { Exercise, ExtraFile, Lesson } from "./types";

export function extrasByLesson(files: readonly ExtraFile[]): Map<string, Exercise[]> {
  const map = new Map<string, Exercise[]>();
  for (const f of files) for (const it of f.items ?? []) map.set(it.lessonId, [...(map.get(it.lessonId) ?? []), it.exercise]);
  return map;
}

/** The lesson with its extras (a new object; the JSON stays as it is). */
export function withExtras<L extends Lesson>(lesson: L, map: Map<string, Exercise[]>): L {
  const extra = map.get(lesson.id);
  return extra?.length ? { ...lesson, extra } : lesson;
}
