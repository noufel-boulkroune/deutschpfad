/** Builds and scores a lesson's practice session. Pure, unit tested. */
import type { Exercise, Lesson } from "../content/types";
import { canCheckSpeech } from "./speech";

export interface QueueItem {
  /** Stable key for mistakes: "<lessonId>#<n>" or "<lessonId>#say:<text>". */
  key: string;
  ex: Exercise;
}

/** Phrases suitable for a speaking drill: real sentences, not sound patterns. */
export function speakablePhrases(lesson: Lesson): string[] {
  return lesson.phrases
    .map((p) => p.de)
    .filter((de) => {
      const words = de.split(/\s+/).length;
      return words >= 2 && words <= 9 && canCheckSpeech(de);
    });
}

/**
 * The lesson's own exercises, then (if the device can listen) two speaking
 * drills from the lesson's phrases, so every lesson ends with speaking.
 */
export function buildQueue(lesson: Lesson, opts: { speaking: boolean; pick?: (n: number) => number } = { speaking: false }): QueueItem[] {
  const items: QueueItem[] = lesson.exercises.map((ex, i) => ({ key: `${lesson.id}#${i}`, ex }));
  const hasOwnSpeak = lesson.exercises.some((e) => e.type === "speak");
  if (opts.speaking && !hasOwnSpeak) {
    const pool = speakablePhrases(lesson);
    const pick = opts.pick ?? ((n) => Math.floor(Math.random() * n));
    const chosen: string[] = [];
    while (chosen.length < 2 && pool.length) chosen.push(pool.splice(pick(pool.length), 1)[0]);
    for (const text of chosen) {
      const entry = lesson.phrases.find((p) => p.de === text)!;
      items.push({ key: `${lesson.id}#say:${text}`, ex: { type: "speak", text, translation: { en: entry.en, ar: entry.ar } } });
    }
  } else if (!opts.speaking) {
    return items.filter((i) => i.ex.type !== "speak");
  }
  return items;
}

export interface SessionState {
  queue: QueueItem[];
  pos: number;
  /** First-attempt result per key (skips are not stored). */
  first: Record<string, boolean>;
  retried: Record<string, boolean>;
}

export const newSession = (queue: QueueItem[]): SessionState => ({ queue, pos: 0, first: {}, retried: {} });

/** Record an answer. A wrong answer comes back once at the end. */
export function answer(s: SessionState, ok: boolean, skipped = false): SessionState {
  const item = s.queue[s.pos];
  const first = { ...s.first };
  const retried = { ...s.retried };
  let queue = s.queue;
  if (skipped) {
    // "I can't speak now": drop the remaining speaking drills
    queue = queue.filter((q, i) => i <= s.pos || q.ex.type !== "speak");
    return { ...s, queue, first, retried };
  }
  if (!(item.key in first)) first[item.key] = ok;
  if (!ok && !retried[item.key]) { retried[item.key] = true; queue = [...queue, item]; }
  return { ...s, queue, first, retried };
}

export const advance = (s: SessionState): SessionState => ({ ...s, pos: s.pos + 1 });
export const isFinished = (s: SessionState) => s.pos >= s.queue.length;

/** Score 0–100 over first attempts. */
export function score(s: SessionState): number {
  const vals = Object.values(s.first);
  return vals.length ? Math.round((vals.filter(Boolean).length / vals.length) * 100) : 100;
}
