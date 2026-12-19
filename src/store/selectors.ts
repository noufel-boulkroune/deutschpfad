/** Derived data. Keep components thin: compute here, test here. */
import { findEntry, getLessons, levelBank, type PlacedLesson } from "../content";
import { cardText } from "../domain/cards";
import { isDueWord, stageOf, type WordCard } from "../domain/ladder";
import { currentStreak, dayKey } from "../domain/journey";
import { strength } from "../domain/srs";
import type { DayLog, PersistedData } from "./types";

type S = Pick<PersistedData, "lessons" | "cards" | "days" | "streak" | "settings" | "mistakes"> & Partial<Pick<PersistedData, "units">>;

export const isLessonDone = (s: S, id: string) => !!s.lessons[id]?.done;
export const doneCount = (s: S) => getLessons().filter((l) => isLessonDone(s, l.lesson.id)).length;
export const nextLesson = (s: S): PlacedLesson | null => getLessons().find((l) => !isLessonDone(s, l.lesson.id)) ?? null;

/** A saved card whose word still exists in the content (content edits or old imports can orphan cards). */
export const isLiveCard = (id: string) => !!findEntry(cardText(id));

/** Saved cards that can still be shown. Orphans stay saved (harmless) but are never scheduled. */
export function liveCards(s: S): Record<string, WordCard> {
  const out: Record<string, WordCard> = {};
  for (const [id, c] of Object.entries(s.cards)) if (isLiveCard(id)) out[id] = c;
  return out;
}

/**
 * Words to repeat — the ONE definition used by Home, the tab badge and Daily words:
 * met (stage ≥ 1), due now, still in the content. Stage 1–2 words stay due until they reach
 * the spaced-repetition stages; words not met yet are "new", never "to repeat".
 */
export const dueCardIds = (s: S, now = Date.now()) =>
  Object.keys(s.cards).filter((k) => isDueWord(s.cards[k], now) && isLiveCard(k));
export const learnedCount = (s: S) => Object.keys(s.cards).length;
const EMPTY_DAY: DayLog = { xp: 0, reviews: 0, lessons: 0, spoken: 0, newCards: 0, bonusNew: 0 };
/** Today's log (older saved days may lack newer fields). */
export const todayLog = (s: S): DayLog => ({ ...EMPTY_DAY, ...(s.days[dayKey()] as Partial<DayLog> | undefined) });

/** New words still allowed today (Infinity when unlimited). */
export function newLeftToday(s: S): number {
  const t = todayLog(s);
  if (s.settings.newPerDay == null) return Infinity;
  return Math.max(0, s.settings.newPerDay + t.bonusNew - t.newCards);
}

/**
 * Next new words to introduce, in order:
 * 1. words/phrases from finished lessons (already queued as unreviewed cards),
 * 2. then the rest of the level's word bank (vocabulary topics, then lesson items).
 */
export function newCandidates(s: S, limit = 50): string[] {
  const out: string[] = [];
  for (const [id, c] of Object.entries(s.cards)) {
    if (stageOf(c) === 0 && isLiveCard(id)) out.push(id);
    if (out.length >= limit) return out;
  }
  for (const e of levelBank()) {
    if (!s.cards[e.id]) out.push(e.id);
    if (out.length >= limit) break;
  }
  return out;
}

/** How many level words the learner hasn't started yet. */
export const bankLeft = (s: S) => levelBank().filter((e) => !s.cards[e.id] || stageOf(s.cards[e.id]) === 0).length;
export const streakNow = (s: S) => currentStreak(s.streak);

/** Cards the learner struggles with: lapsed, or likely forgotten. */
export function weakCardIds(s: S, limit = 20, now = Date.now()): string[] {
  return Object.entries(s.cards)
    .filter(([id, c]) => c.reps > 0 && (c.lapses > 0 || strength(c, now) < 0.7) && isLiveCard(id))
    .sort(([, a], [, b]) => b.lapses - a.lapses || strength(a, now) - strength(b, now))
    .slice(0, limit)
    .map(([k]) => k);
}

/** Cards by how well they are known, for the journey page. */
export function masteryBuckets(s: S, now = Date.now()) {
  const out = { new: 0, learning: 0, known: 0, mastered: 0 };
  for (const c of Object.values(s.cards)) {
    if (c.reps === 0) out.new++;
    else if (c.stability < 3) out.learning++;
    else if (c.stability < 21) out.known++;
    else out.mastered++;
  }
  void now;
  return out;
}

/** Last n days of XP, oldest first. */
export function recentDays(s: S, n = 14) {
  const out: { day: string; xp: number }[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const k = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i));
    out.push({ day: k, xp: s.days[k]?.xp ?? 0 });
  }
  return out;
}

/** The Stunde to watch & practise now: the one of the lesson you're on (or the last one). */
export function currentUnit(s: S) {
  const nl = nextLesson(s);
  const list = getLessons();
  return (nl ?? list[list.length - 1])?.unit ?? null;
}

/** Did the learner practise this Stunde today? */
export const unitDoneToday = (s: S, unitId: string) => {
  const t = s.units?.[unitId]?.practised;
  return !!t && dayKey(t) === dayKey();
};
