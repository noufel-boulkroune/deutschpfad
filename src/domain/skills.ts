/**
 * Adaptive practice (U3.4): a log of what the learner gets wrong — per item, per sound and per
 * grammar point — and how often an item should come back. Pure, unit tested.
 *
 * - Items: wrong → comes back sooner (weight grows with mistakes, highest right after one);
 *   right several times in a row → mastered, drawn much less often.
 * - Skills: tags like "sound:w", "grammar:akkusativ", "type:dictation" with right/wrong counts.
 *   `weakSkills(…, "sound:")` feeds the U4 weak-sound drills.
 */
import type { Exercise } from "../content/types";
import { isGermanText } from "./german";
import { soundSpans, type SoundId } from "./sounds";

/** Per exercise item ("<lessonId>#…" key). `count` = mistakes (kept from older versions). */
export interface ItemStat { count: number; last: number; right?: number; streak?: number }
export interface SkillStat { wrong: number; right: number; last: number }

export function recordItem(m: ItemStat | undefined, ok: boolean, now: number): ItemStat {
  const cur = m ?? { count: 0, last: now };
  return ok
    ? { ...cur, right: (cur.right ?? 0) + 1, streak: (cur.streak ?? 0) + 1, last: now }
    : { ...cur, count: cur.count + 1, streak: 0, last: now };
}

/** Right this many times in a row (with no mistake since) = mastered. */
export const MASTERED_STREAK = 3;

/** How likely an item is drawn into practice (1 = normal). */
export function itemWeight(m: ItemStat | undefined): number {
  if (!m) return 1;
  const streak = m.streak ?? 0;
  if (m.count > 0 && streak === 0) return Math.min(8, 3 + m.count); // just got it wrong: soon, again
  if (streak >= MASTERED_STREAK) return 0.25; // mastered: rarely
  if (m.count > 0) return 1.5; // was wrong before, now getting it right
  return 1;
}

/** The grammar point each lesson practises (for "grammar:" tags). */
const LESSON_GRAMMAR: Record<string, string> = {
  "a11-04": "du-sie", "a11-g05": "du-sie", "a11-07": "praesens", "a11-g06": "praesens", "a11-11": "artikel", "a11-g01": "artikel",
  "a11-12": "possessiv", "a11-15": "negation", "a11-g08": "negation", "a11-17": "plural", "a11-19": "fragen", "a11-g04": "fragen",
  "a11-g03": "verbposition", "a11-23": "trennbar", "a11-g09": "trennbar", "a11-24": "modal", "a11-25": "akkusativ", "a11-g07": "akkusativ",
  "a11-26": "imperativ", "a11-28": "konjunktion", "a11-20": "komposita", "a11-21": "uhrzeit", "a11-22": "datum",
};
const TYPE_GRAMMAR: Partial<Record<Exercise["type"], string>> = { sort: "artikel", mistake: "artikel", conjugate: "praesens" };

/** Exercise types whose answer depends on hearing / saying the sounds. */
const SOUND_TASKS = new Set<Exercise["type"]>(["listen", "pairs", "speak"]);

const loc = (x: unknown) => (typeof x === "string" ? x : "");

/** The German the learner had to hear, read or produce (for sound tags). */
export function germanOf(ex: Exercise): string[] {
  switch (ex.type) {
    case "listen": return [ex.audio];
    case "fill": return [ex.accept[0]];
    case "order": return [ex.words.join(" ")];
    case "dictation": return [ex.text];
    case "pairs": case "picture": return [ex.options[ex.answer]];
    case "mistake": return [ex.correct];
    case "speak": return [ex.text];
    case "match": return ex.pairs.map((p) => p.de);
    case "sort": return ex.nouns;
    case "choice": { const a = loc(ex.options[ex.answer]); return a && isGermanText(a) ? [a] : []; }
    default: return [];
  }
}

/** Tags of one exercise: the type, its grammar point, and the tricky sounds in its German. */
export function exerciseTags(ex: Exercise, lessonId?: string): string[] {
  const tags = new Set<string>([`type:${ex.type}`]);
  const g = (lessonId && LESSON_GRAMMAR[lessonId]) || TYPE_GRAMMAR[ex.type];
  if (g) tags.add(`grammar:${g}`);
  // Sounds only where hearing or saying them was the task: a wrong article or meaning isn't a sound mistake.
  if (SOUND_TASKS.has(ex.type)) for (const de of germanOf(ex)) for (const s of soundSpans(de)) if (s.sound) tags.add(`sound:${s.sound}`);
  return [...tags];
}

export function recordSkills(skills: Record<string, SkillStat>, tags: readonly string[], ok: boolean, now: number): Record<string, SkillStat> {
  const out = { ...skills };
  for (const t of tags) {
    const cur = out[t] ?? { wrong: 0, right: 0, last: now };
    out[t] = { ...cur, [ok ? "right" : "wrong"]: cur[ok ? "right" : "wrong"] + 1, last: now };
  }
  return out;
}

/** Weakest skills with a given prefix ("sound:", "grammar:"): enough answers, highest error rate first. */
export function weakSkills(skills: Record<string, SkillStat>, prefix: string, opts: { min?: number; limit?: number } = {}): { tag: string; id: string; rate: number; wrong: number; right: number }[] {
  const min = opts.min ?? 3;
  return Object.entries(skills)
    .filter(([t, s]) => t.startsWith(prefix) && s.wrong + s.right >= min && s.wrong > 0)
    .map(([tag, s]) => ({ tag, id: tag.slice(prefix.length), rate: s.wrong / (s.wrong + s.right), wrong: s.wrong, right: s.right }))
    .sort((a, b) => b.rate - a.rate || b.wrong - a.wrong)
    .slice(0, opts.limit ?? 5);
}

/** Skills the learner masters (≥ 6 answers, ≤ 10 % wrong), best first — "sounds you say well". */
export function bestSkills(skills: Record<string, SkillStat>, prefix: string, limit = 3): string[] {
  return Object.entries(skills)
    .filter(([t, s]) => t.startsWith(prefix) && s.wrong + s.right >= 6 && s.wrong / (s.wrong + s.right) <= 0.1)
    .sort((a, b) => b[1].right - a[1].right)
    .slice(0, limit)
    .map(([t]) => t.slice(prefix.length));
}

/** The learner's weakest sounds (U4 drills). */
export const weakSounds = (skills: Record<string, SkillStat>, limit = 3) => weakSkills(skills, "sound:", { limit }).map((w) => w.id as SoundId);
