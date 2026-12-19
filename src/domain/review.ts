/** Review-session rules: which cards, in which style. Pure, unit tested. */
import type { SrsCard } from "./srs";
import { strength } from "./srs";

export type ReviewStyle = "listen" | "recall";

/**
 * New / shaky cards: hear the German, pick the meaning (recognition).
 * Known cards: see the meaning, say the German (active recall + speaking).
 */
export function styleFor(card: SrsCard, now = Date.now()): ReviewStyle {
  return card.reps < 2 || strength(card, now) < 0.5 ? "listen" : "recall";
}

/** Pick `n` distractor meanings from a pool, never the answer itself. */
export function distractors<T>(answer: T, pool: T[], n: number, same: (a: T, b: T) => boolean, rnd: () => number = Math.random): T[] {
  const rest = pool.filter((p) => !same(p, answer));
  const out: T[] = [];
  while (out.length < n && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
  return out;
}
