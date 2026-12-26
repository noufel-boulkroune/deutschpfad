/** Derived data. Keep components thin: compute here, test here. */
import { findEntry, getLessons, getLevel, getListening, getPacks, getTopics, lessonCardIds, type PlacedLesson } from "../content";
import { cardText } from "../domain/cards";
import { dayKey } from "../domain/journey";
import { isFinished, lessonCounts, untouchedBefore } from "../domain/lessonStatus";
import { isDueWord, type WordCard } from "../domain/ladder";
import { nextBlock, remainingBlocks, reviewOrder, courseShare, type Block, type BlockKind, type PathLesson, type PathState } from "../domain/path";
import { daysAway, finishDate, minutesFor, newWordsPerBlock, suggestNewWords } from "../domain/plan";
import { todayPlan } from "../domain/progress";
import { practiceParts } from "../domain/practice";
import { strength } from "../domain/srs";
import { emptyDay, type DayLog, type PersistedData } from "./types";

type S = Pick<PersistedData, "lessons" | "cards" | "days" | "settings" | "mistakes"> & Partial<Pick<PersistedData, "units" | "packs" | "plan">>;

/** Done or skipped ("I already know this"): every count, the path and "next lesson" treat both as finished. */
export const isLessonFinished = (s: Pick<S, "lessons">, id: string) => isFinished(s.lessons[id]);
const lessonOrder = () => getLessons().map((l) => l.lesson.id);
/** Finished (done + skipped), skipped and total lessons: the ONE count shown on Home and Course. */
export const lessonProgress = (s: Pick<S, "lessons">) => lessonCounts(lessonOrder(), s.lessons);
export const nextLesson = (s: S): PlacedLesson | null => getLessons().find((l) => !isLessonFinished(s, l.lesson.id)) ?? null;
/**
 * The Stunde whose dialogue + story fit now (U5): the current Stunde if it has them, else the closest
 * earlier one (Grundlagen / Stunde 0 → Stunde 1; after the course → the last Stunde).
 */
export function currentListenUnit(s: Pick<S, "lessons">): string {
  const units = getLevel()?.units ?? [];
  const cur = nextLesson(s as S)?.unit.id;
  const withListening = units.filter((u) => getListening(u.id)).map((u) => u.id);
  if (!withListening.length) return "";
  const idx = cur ? units.findIndex((u) => u.id === cur) : units.length;
  for (let i = Math.min(idx, units.length - 1); i >= 0; i--) if (withListening.includes(units[i].id)) return units[i].id;
  return withListening[0];
}

/** Home's plan for today (U5.4): Learn → Listen → Speak → Review. */
export const todayPlanFor = (s: S) => todayPlan({ today: todayLog(s), listenUnit: currentListenUnit(s) || null, reviewDue: dueCardIds(s).length > 0 });

/** Untouched lessons before this one (offered once as "known" when the learner opens a later lesson). */
export const skippableBefore = (s: Pick<S, "lessons">, id: string) => untouchedBefore(lessonOrder(), s.lessons, id);

/** A saved card whose word still exists in the content (content edits or old imports can orphan cards). */
export const isLiveCard = (id: string) => !!findEntry(cardText(id));

/** Saved cards that can still be shown. Orphans stay saved (harmless) but are never scheduled. */
export function liveCards(s: S): Record<string, WordCard> {
  const out: Record<string, WordCard> = {};
  for (const [id, c] of Object.entries(s.cards)) if (isLiveCard(id)) out[id] = c;
  return out;
}

/**
 * Words to repeat — the ONE definition used everywhere: met (stage ≥ 1), due now, still in the
 * content. Ordered weakest / most urgent first, so a review block after a break starts with what matters.
 */
export function dueCardIds(s: S, now = Date.now()): string[] {
  const ids = Object.keys(s.cards).filter((k) => isDueWord(s.cards[k], now) && isLiveCard(k));
  return reviewOrder(ids, (id) => ({ strength: strength(s.cards[id], now), due: s.cards[id].due, stage: s.cards[id].stage }));
}

/** A word practised in the last few minutes isn't asked again in the next review block (spacing). */
export const REVIEW_REST_MS = 10 * 60_000;

/** Words to repeat in the next review block: due, and not practised in the last few minutes. */
export function reviewReadyIds(s: S, now = Date.now()): string[] {
  return dueCardIds(s, now).filter((id) => now - (s.cards[id].updatedAt ?? 0) >= REVIEW_REST_MS);
}

/** Words and phrases met at least once. */
export const learnedCount = (s: S) => Object.values(s.cards).filter((c) => c.stage >= 1).length;
export const todayLog = (s: S): DayLog => ({ ...emptyDay(), ...(s.days[dayKey()] as Partial<DayLog> | undefined) });

/** Cards the learner struggles with: lapsed, or likely forgotten. */
export function weakCardIds(s: S, limit = 20, now = Date.now()): string[] {
  return Object.entries(s.cards)
    .filter(([id, c]) => c.reps > 0 && (c.lapses > 0 || strength(c, now) < 0.7) && isLiveCard(id))
    .sort(([, a], [, b]) => b.lapses - a.lapses || strength(a, now) - strength(b, now))
    .slice(0, limit)
    .map(([k]) => k);
}

/** Met words, weakest first (free practice when nothing is new or due). */
export function knownCardIds(s: S, now = Date.now()): string[] {
  return Object.entries(s.cards)
    .filter(([id, c]) => c.stage >= 1 && isLiveCard(id))
    .sort(([, a], [, b]) => strength(a, now) - strength(b, now) || a.stage - b.stage)
    .map(([k]) => k);
}

/** Cards by how well they are known, for the progress page. */
export function masteryBuckets(s: S) {
  const out = { new: 0, learning: 0, known: 0, mastered: 0 };
  for (const c of Object.values(s.cards)) {
    if (c.stage === 0) out.new++;
    else if (c.stage < 3 || c.stability < 3) out.learning++;
    else if (c.stability < 21) out.known++;
    else out.mastered++;
  }
  return out;
}

/** The suggestion from recent accuracy, and what the next learning block uses. */
export function newWordsInfo(s: S): { suggested: number; accuracy: number | null; perBlock: number; auto: boolean } {
  const { n, accuracy } = suggestNewWords(s.days, dueCardIds(s).length);
  return { suggested: n, accuracy, perBlock: newWordsPerBlock(s.settings.newWords, n), auto: s.settings.newWords == null };
}

/** The level's lessons as path input (built once; content doesn't change at runtime). */
let pathLessons: PathLesson[] | null = null;
function lessonsForPath(): PathLesson[] {
  return (pathLessons ??= getLessons().map(({ lesson }) => {
    const ids = lessonCardIds(lesson);
    return { id: lesson.id, words: ids.words, phrases: ids.phrases, hasGrammar: lesson.grammar.length > 0, practiceParts: practiceParts(lesson) };
  }));
}
let pathTopics: PathState["topics"] | null = null;
const topicsForPath = () => (pathTopics ??= getTopics().map((t) => ({ id: t.id, words: [...new Set(t.words.flatMap((w) => findEntry(w.de)?.id ?? []))] })));
let pathPacks: PathState["packs"] | null = null;
const packsForPath = () => (pathPacks ??= getPacks().map((p) => ({ id: p.id, after: p.after })));

/** The path input of one lesson. */
export const pathLesson = (id: string) => lessonsForPath().find((l) => l.id === id);

export function pathState(s: S, last: BlockKind | null = null): PathState {
  return {
    lessons: lessonsForPath(),
    packs: packsForPath(),
    topics: topicsForPath(),
    progress: s.lessons,
    packsDone: s.packs ?? {},
    cards: liveCards(s),
    due: reviewReadyIds(s),
    known: knownCardIds(s),
    batch: newWordsInfo(s).perBlock,
    last,
  };
}

/** What the big "Continue" button does now. */
export const nextBlockFor = (s: S, last: BlockKind | null = null): Block => nextBlock(pathState(s, last));

/** Time left in the course and, with a plan, the estimated finish day. */
export function estimate(s: S): { blocks: number; minutes: number; finish: string | null; share: number } {
  const ps = pathState(s);
  const blocks = remainingBlocks(ps);
  const minutes = minutesFor(blocks);
  return { blocks, minutes, finish: finishDate(minutes, s.plan ?? null), share: courseShare(ps) };
}

/** First goal: introduce yourself. Lessons that teach it, then the pack. */
export const INTRO_GOAL_LESSONS = ["a11-02", "a11-04", "a11-05", "a11-06", "a11-08"] as const;
export const INTRO_PACK = "pack-intro";
export function introGoal(s: S): { done: number; total: number; complete: boolean } {
  const done = INTRO_GOAL_LESSONS.filter((id) => isLessonFinished(s, id)).length + (s.packs?.[INTRO_PACK]?.done ? 1 : 0);
  const total = INTRO_GOAL_LESSONS.length + 1;
  return { done, total, complete: done === total };
}

/** Minutes spent in learning blocks, all time (never resets, never "lost"). */
export const studiedMinutes = (s: S) => Math.round(Object.values(s.days).reduce((a, d) => a + (d.seconds ?? 0), 0) / 60);

/** Days since the learner was last here (null = new). */
export const awayDays = (s: S) => daysAway(s.days);
