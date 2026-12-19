/**
 * Daily words session for the "Beginner — learn first, test later" style. Pure, unit tested.
 *
 * - New words come in batches of 3–5 from ONE topic/lesson (never mixed on first exposure).
 * - Order: due reviews first (each at its card's current stage), then the batch:
 *   MEET all → LISTEN round → READ round → CHOOSE-GERMAN round → match game.
 * - A step's exercise is decided when it is shown, from the card's CURRENT stage
 *   (ladder.exerciseFor), so a word that slipped gets an easier exercise.
 * - A mistake: the MEET card for that word comes next, and the word is retried a few cards later.
 * - A correct answer on a word that is still due (stages 1–3, before its first real review)
 *   queues its next exercise a few cards later.
 */
export type Step =
  | { kind: "card"; id: string; meet?: boolean }
  | { kind: "match"; ids: string[] };

export interface WordSession {
  queue: Step[];
  /** Extra steps added per word (retries / next stage), capped so a session always ends. */
  extra: Record<string, number>;
  /** Steps done so far. */
  done: number;
  /** Words that kept slipping (no retries left): they rest until tomorrow so the session can end. */
  rest: string[];
}

export const BATCH_MIN = 3;
export const BATCH_MAX = 5;
/** A retried / next exercise comes this many cards later. */
export const GAP = 3;
/** At most this many extra steps per word in one session. */
export const MAX_EXTRA = 4;
/** Rounds after MEET (each shows the exercise for the card's current stage). */
export const ROUNDS = 3;

/**
 * Up to 5 new words, all from the first candidate's group, never more than today's allowance.
 * Smaller only when that group or the allowance has fewer.
 */
export function buildBatch(candidates: readonly { id: string; group: string }[], newLeft: number, max = BATCH_MAX): string[] {
  if (newLeft <= 0 || !candidates.length) return [];
  const group = candidates[0].group;
  return candidates.filter((c) => c.group === group).slice(0, Math.min(max, newLeft)).map((c) => c.id);
}

function shuffled<T>(a: readonly T[], rnd: () => number): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** A round in random order whose first word isn't the word just shown. */
function round(ids: readonly string[], last: string | undefined, rnd: () => number): string[] {
  const r = shuffled(ids, rnd);
  if (r.length > 1 && r[0] === last) [r[0], r[1]] = [r[1], r[0]];
  return r;
}

export function planSession(input: { due: readonly string[]; batch: readonly string[]; rnd?: () => number }): WordSession {
  const rnd = input.rnd ?? Math.random;
  const queue: Step[] = input.due.map((id) => ({ kind: "card", id }));
  if (input.batch.length) {
    queue.push(...input.batch.map((id): Step => ({ kind: "card", id, meet: true })));
    let last = input.batch[input.batch.length - 1];
    for (let r = 0; r < ROUNDS; r++) {
      const ids = round(input.batch, last, rnd);
      queue.push(...ids.map((id): Step => ({ kind: "card", id })));
      last = ids[ids.length - 1];
    }
    if (input.batch.length >= 2) queue.push({ kind: "match", ids: [...input.batch] });
  }
  return { queue, extra: {}, done: 0, rest: [] };
}

export const current = (s: WordSession): Step | null => s.queue[0] ?? null;

const laterHas = (q: Step[], id: string) => q.some((st) => st.kind === "card" && st.id === id);

/** Put a step `gap` places ahead — never right next to the same word, and always before the match game (it ends the batch). */
function insertAt(q: Step[], step: Step & { kind: "card" }, gap: number): Step[] {
  const out = q.slice();
  const matchAt = out.findIndex((s) => s.kind === "match");
  const limit = matchAt >= 0 ? matchAt : out.length;
  let at = Math.min(gap, limit);
  const sameAround = (k: number) => [out[k - 1], out[k]].some((s) => s?.kind === "card" && s.id === step.id);
  while (at < limit && sameAround(at)) at++;
  out.splice(at, 0, step);
  return out;
}

/**
 * The current step was answered. `ok` = right (MEET and the match game are always ok);
 * `stillDue` = the card is still due after the answer (stage 1–3 before its first real review).
 */
export function answerStep(s: WordSession, res: { ok: boolean; stillDue: boolean }): WordSession {
  const [step, ...rest] = s.queue;
  if (!step) return s;
  if (step.kind === "match") return { ...s, queue: rest, done: s.done + 1 };
  const id = step.id;
  const used = s.extra[id] ?? 0;
  let queue = rest;
  let extra = s.extra;
  if (!res.ok) {
    // Hear and see it again right now, then try again a little later.
    queue = [{ kind: "card", id, meet: true }, ...queue];
    if (used < MAX_EXTRA) {
      queue = [queue[0], ...insertAt(queue.slice(1), { kind: "card", id }, GAP - 1)];
      extra = { ...extra, [id]: used + 1 };
    } else if (!s.rest.includes(id)) {
      return { queue, extra, done: s.done + 1, rest: [...s.rest, id] };
    }
  } else if (res.stillDue && !laterHas(queue, id) && used < MAX_EXTRA) {
    queue = insertAt(queue, { kind: "card", id }, GAP);
    extra = { ...extra, [id]: used + 1 };
  }
  return { queue, extra, done: s.done + 1, rest: s.rest };
}
