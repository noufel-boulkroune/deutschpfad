/**
 * The guided path behind the one big "Continue" button (owner's decision 2026-12-24).
 *
 * Learning happens in small blocks of about 5 minutes. After each block the learner picks
 * "Continue" or "Finish": no fixed duration, no daily limit, no lock.
 *
 * Order, following the teacher's topic order (level.json):
 *   for each lesson (topic):
 *     check     "Can I do this?" — offered once; passing it skips the topic
 *     learn     new words in small batches (see → hear → recognise; recall only on later days)
 *     phrases   3 sentences at a time: listen → repeat
 *     grammar   the short rule with its table
 *     practice  the lesson's exercises, about 6 at a time (speaking at the end)
 *   extra packs (W vs V, ihr/er/du, introduce yourself) right after the lesson they belong to,
 *   then the extra word topics (vocabulary.json) once the course is done.
 * Skipped lessons ("I already know this") count as finished: nothing of them is taught, their
 * pack isn't offered, and they add no remaining blocks.
 *
 * Reviews are mixed in: never two review blocks in a row while there is something new, and
 * at most REVIEW_MAX words per block, so a long break never turns into a pile.
 * Pure, unit tested.
 */

export interface PathLesson {
  id: string;
  /** Card ids of the lesson's words ("w:…"), in lesson order. */
  words: string[];
  /** Card ids of the lesson's phrases ("p:…"), in lesson order. */
  phrases: string[];
  hasGrammar: boolean;
  practiceParts: number;
}

/** An extra practice pack, offered once the lesson `after` is done. */
export interface PathPack { id: string; after: string }
export interface PathTopic { id: string; words: string[] }

export interface PathProgress {
  done?: boolean;
  /** "I already know this": finished, nothing taught, its pack not offered (domain/lessonStatus.ts). */
  skipped?: number;
  /** Passed a check ("Can I do this?" or the quick check): finished, its words aren't taught again. */
  known?: boolean;
  blocks?: string[];
  check?: unknown;
}

export type Block =
  | { kind: "review"; ids: string[] }
  | { kind: "check"; lessonId: string }
  | { kind: "learn"; lessonId?: string; topicId?: string; ids: string[] }
  | { kind: "phrases"; lessonId: string; part: number; ids: string[] }
  | { kind: "grammar"; lessonId: string }
  | { kind: "practice"; lessonId: string; part: number; parts: number }
  | { kind: "pack"; packId: string }
  /** Nothing new and nothing due: practise known words (not graded, so no schedule changes). */
  | { kind: "free"; ids: string[] };

export type BlockKind = Block["kind"];

export interface PathState {
  lessons: PathLesson[];
  packs: PathPack[];
  topics: PathTopic[];
  progress: Record<string, PathProgress | undefined>;
  packsDone: Record<string, { done?: boolean } | undefined>;
  /** Saved cards that still exist in the content (stage 0 = not met yet). */
  cards: Record<string, { stage: number } | undefined>;
  /** Words to repeat now, most urgent first (see reviewOrder). */
  due: string[];
  /** Met words for free practice, weakest first. */
  known?: string[];
  /** New words per learning block. */
  batch: number;
  /** The block just finished in this sitting (null at the start). */
  last?: BlockKind | null;
}

export const REVIEW_MAX = 8;
/** With this many words waiting, review comes first. */
export const REVIEW_MIN = 3;
export const PHRASES_PER_PART = 3;
export const FREE_MAX = 8;

export const phraseParts = (l: Pick<PathLesson, "phrases">) => Math.ceil(l.phrases.length / PHRASES_PER_PART);
const has = (p: PathProgress | undefined, block: string) => !!p?.blocks?.includes(block);

function unmet(s: PathState, ids: readonly string[]): string[] {
  return ids.filter((id) => (s.cards[id]?.stage ?? 0) === 0);
}

/** The next step inside one lesson that isn't done yet, or null when all its blocks are done. */
export function nextInLesson(s: PathState, l: PathLesson): Block | null {
  const p = s.progress[l.id];
  if (!p?.check) return { kind: "check", lessonId: l.id };
  const words = unmet(s, l.words);
  if (words.length) return { kind: "learn", lessonId: l.id, ids: words.slice(0, Math.max(1, s.batch)) };
  for (let part = 0; part < phraseParts(l); part++) {
    if (!has(p, `phrases:${part}`)) return { kind: "phrases", lessonId: l.id, part, ids: l.phrases.slice(part * PHRASES_PER_PART, (part + 1) * PHRASES_PER_PART) };
  }
  if (l.hasGrammar && !has(p, "grammar")) return { kind: "grammar", lessonId: l.id };
  for (let part = 0; part < l.practiceParts; part++) {
    if (!has(p, `practice:${part}`)) return { kind: "practice", lessonId: l.id, part, parts: l.practiceParts };
  }
  return null;
}

/** A pack whose lesson was skipped isn't offered (the learner said they know that part). */
const packSkipped = (s: PathState, k: PathPack) => { const p = s.progress[k.after]; return !!p?.skipped && !p.done; };

/** The next new material on the path, or null when everything is learned. */
export function nextContent(s: PathState): Block | null {
  for (const l of s.lessons) {
    const p = s.progress[l.id];
    if (p?.skipped && !p.done) continue;
    if (!p?.done) {
      const b = nextInLesson(s, l);
      if (b) return b;
      continue; // all blocks done but not marked done yet (shouldn't happen): move on
    }
    // A lesson finished by browsing queues its words: learn the ones not met yet.
    const left = p.known ? [] : unmet(s, [...l.words, ...l.phrases]);
    if (left.length) return { kind: "learn", lessonId: l.id, ids: left.slice(0, Math.max(1, s.batch)) };
    const pack = s.packs.find((k) => k.after === l.id && !s.packsDone[k.id]?.done);
    if (pack) return { kind: "pack", packId: pack.id };
  }
  for (const t of s.topics) {
    const left = unmet(s, t.words);
    if (left.length) return { kind: "learn", topicId: t.id, ids: left.slice(0, Math.max(1, s.batch)) };
  }
  return null;
}

/** What "Continue" does now. */
export function nextBlock(s: PathState): Block {
  const content = nextContent(s);
  const review: Block | null = s.due.length ? { kind: "review", ids: s.due.slice(0, REVIEW_MAX) } : null;
  if (review && s.last !== "review") {
    // Old words before new ones; a handful waiting always comes first.
    if (s.due.length >= REVIEW_MIN || !content || content.kind === "learn") return review;
  }
  if (content) return content;
  if (review) return review;
  return { kind: "free", ids: (s.known ?? []).slice(0, FREE_MAX) };
}

/** Learning blocks left in the course (extra topics not counted). Used for the estimate. */
export function remainingBlocks(s: PathState): number {
  let n = 0;
  const batches = (k: number) => Math.ceil(k / Math.max(1, s.batch));
  for (const l of s.lessons) {
    const p = s.progress[l.id];
    if (p?.skipped && !p.done) continue;
    if (p?.done) { n += p.known ? 0 : batches(unmet(s, [...l.words, ...l.phrases]).length); continue; }
    n += batches(unmet(s, l.words).length);
    for (let part = 0; part < phraseParts(l); part++) if (!has(p, `phrases:${part}`)) n++;
    if (l.hasGrammar && !has(p, "grammar")) n++;
    for (let part = 0; part < l.practiceParts; part++) if (!has(p, `practice:${part}`)) n++;
  }
  n += s.packs.filter((k) => !s.packsDone[k.id]?.done && !packSkipped(s, k)).length;
  return n;
}

/** Share of the course done, 0..1 (by blocks). */
export function courseShare(s: PathState): number {
  const total = remainingBlocks({ ...s, progress: {}, packsDone: {}, cards: {} });
  return total ? Math.max(0, Math.min(1, 1 - remainingBlocks(s) / total)) : 1;
}

/**
 * Review order: weakest and most overdue first, so a long break starts with what matters
 * and never shows a big number. `strength` is the recall probability (0..1).
 */
export function reviewOrder(ids: readonly string[], info: (id: string) => { strength: number; due: number; stage: number }): string[] {
  return ids
    .map((id) => ({ id, ...info(id) }))
    .sort((a, b) => a.stage - b.stage || a.strength - b.strength || a.due - b.due)
    .map((x) => x.id);
}

/** Every guided block id of a lesson ("phrases:0" …, "grammar", "practice:0" …). */
export function lessonBlockIds(l: PathLesson): string[] {
  return [
    ...Array.from({ length: phraseParts(l) }, (_, i) => `phrases:${i}`),
    ...(l.hasGrammar ? ["grammar"] : []),
    ...Array.from({ length: l.practiceParts }, (_, i) => `practice:${i}`),
  ];
}

/** Would finishing `block` complete the lesson's guided path? */
export const completesLesson = (l: PathLesson, done: readonly string[] | undefined, block: string) =>
  lessonBlockIds(l).every((b) => b === block || !!done?.includes(b));

/**
 * "Step x of y" for Today's main card. Learning the words counts as one step, then every guided block
 * (phrases parts, grammar, practice parts). x = the step the learner is on (1-based, never past y).
 */
export function lessonStep(l: PathLesson, p: PathProgress | undefined, isMet: (cardId: string) => boolean): { step: number; of: number; started: boolean } {
  const blocks = lessonBlockIds(l);
  const wordsMet = l.words.filter(isMet).length;
  const hasWords = l.words.length > 0 ? 1 : 0;
  const of = Math.max(1, blocks.length + hasWords);
  const done = blocks.filter((b) => p?.blocks?.includes(b)).length + (hasWords && wordsMet === l.words.length ? 1 : 0);
  return { step: Math.min(of, done + 1), of, started: done > 0 || wordsMet > 0 || !!p?.check };
}

/**
 * How far one lesson is, for rings and bars: `done` of `of` parts (same parts as `lessonStep`) and a
 * percentage that also moves while the words are being learned. A finished lesson is always full.
 */
export function lessonParts(l: PathLesson, p: PathProgress | undefined, isMet: (cardId: string) => boolean): { done: number; of: number; percent: number } {
  const blocks = lessonBlockIds(l);
  const hasWords = l.words.length ? 1 : 0;
  const of = Math.max(1, blocks.length + hasWords);
  if (p?.done) return { done: of, of, percent: 100 };
  const words = hasWords ? l.words.filter(isMet).length / l.words.length : 0;
  const ready = blocks.filter((b) => p?.blocks?.includes(b)).length;
  const done = ready + (words === 1 ? 1 : 0);
  return { done, of, percent: Math.min(99, Math.round(((ready + words) / of) * 100)) };
}
