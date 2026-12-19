/**
 * Picks the next card in a practice session. Pure function, unit tested.
 *
 * Daily mode:   due reviews (oldest first) with a new word mixed in every few
 *               cards, until reviews are done and today's new words are used up.
 * Endless mode: keeps cycling through known words, weakest first. Never ends.
 *
 * A card shown in the last few turns is never picked again (no "same word again").
 */
import { strength, type SrsCard } from "./srs";

/** new = meet a word; check = first quiz on a word met a few cards ago. */
export type ItemKind = "review" | "new" | "check" | "practice";
export interface SessionItem { id: string; kind: ItemKind }

/** A card with an optional ladder stage (stage ≥ 1 = met). Without a stage, "met" = reviewed at least once. */
type SessionCard = SrsCard & { stage?: number };
const isMet = (c: SessionCard) => (c.stage ?? (c.reps > 0 ? 1 : 0)) >= 1;

export interface SessionInput {
  cards: Record<string, SessionCard>;
  /** Ordered ids of words not learned yet (see selectors.newCandidates). */
  newCandidates: string[];
  /** New words still allowed today (Infinity = unlimited). */
  newLeft: number;
  /** Items already shown this session, oldest first. */
  history: SessionItem[];
  mode: "daily" | "endless";
  /** Words met this session but not quizzed yet. Quizzed after SPACING other cards. */
  pending?: string[];
  now?: number;
  rnd?: () => number;
}

/** How many recent cards are kept out of the next pick. */
export const NO_REPEAT = 6;
/** In daily mode, one new word after this many reviews (when both are available). */
export const REVIEWS_PER_NEW = 2;
/** A word you just met is quizzed after this many other cards. */
export const SPACING = 3;

export function pickNext(i: SessionInput): SessionItem | null {
  const now = i.now ?? Date.now();
  const recent = new Set(i.history.slice(-NO_REPEAT).map((h) => h.id));
  const last = i.history[i.history.length - 1]?.id;

  if (i.mode === "endless") return pickPractice(i.cards, recent, last, now, i.rnd ?? Math.random);

  // A word met SPACING cards ago is quizzed now.
  const pending = i.pending ?? [];
  const metAt = (id: string) => i.history.map((h) => h.id).lastIndexOf(id);
  const ready = pending.find((id) => i.history.length - 1 - metAt(id) >= SPACING);
  if (ready) return { id: ready, kind: "check" };

  const dueAll = Object.entries(i.cards)
    .filter(([, c]) => isMet(c) && c.due <= now)
    .sort(([, a], [, b]) => a.due - b.due)
    .map(([id]) => id);
  const due = dueAll.filter((id) => !recent.has(id));
  // Words met but not yet quizzed count toward today's limit.
  // Don't pile up words you haven't been quizzed on yet.
  const newLeft = pending.length >= SPACING ? 0 : i.newLeft - pending.length;
  const fresh = newLeft > 0 ? i.newCandidates.filter((id) => !recent.has(id) && !pending.includes(id)) : [];

  // Mix: after REVIEWS_PER_NEW reviews in a row, introduce a new word.
  const tail = i.history.slice(-REVIEWS_PER_NEW);
  const reviewsInARow = tail.length === REVIEWS_PER_NEW && tail.every((h) => h.kind === "review");
  if (fresh.length && (!due.length || reviewsInARow)) return { id: fresh[0], kind: "new" };
  if (due.length) return { id: due[0], kind: "review" };
  if (fresh.length) return { id: fresh[0], kind: "new" };
  // Only recently-seen cards are due (e.g. one card you just forgot): show it, but never twice in a row.
  const fallback = dueAll.find((id) => id !== last);
  if (fallback) return { id: fallback, kind: "review" };
  // Nothing else left: quiz the oldest met word now (never the card just shown).
  const oldest = pending.find((id) => id !== last);
  if (oldest) return { id: oldest, kind: "check" };
  return pending.length ? { id: pending[0], kind: "check" } : null;
}

function pickPractice(cards: Record<string, SessionCard>, recent: Set<string>, last: string | undefined, now: number, rnd: () => number): SessionItem | null {
  const known = Object.entries(cards).filter(([, c]) => isMet(c));
  let pool = known.filter(([id]) => !recent.has(id));
  if (!pool.length) pool = known.filter(([id]) => id !== last);
  if (!pool.length) return null;
  // Weaker cards come up more often.
  const weights = pool.map(([, c]) => 0.2 + (1 - strength(c, now)) + Math.min(c.lapses, 5) * 0.3);
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let k = 0; k < pool.length; k++) {
    r -= weights[k];
    if (r <= 0) return { id: pool[k][0], kind: "practice" };
  }
  return { id: pool[pool.length - 1][0], kind: "practice" };
}
