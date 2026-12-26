/**
 * Merge two copies of the learner's progress (U6.3): this device and the account. Pure, heavily
 * tested. Merging is commutative where it can be (same result whichever side is "local"), never
 * loses progress, and is safe to repeat (merge(merge(a, b), b) = merge(a, b)).
 *
 * - Lessons: furthest step, best score, done if done anywhere; skipped / check / known from the copy
 *   changed last (so an undo on one device wins); blocks united.
 * - Review cards: the latest review wins (lastReview, then updatedAt).
 * - Mistakes log, skills, day logs: union by id (per field the larger value: both copies share history,
 *   so adding would double count).
 * - Settings, plan, class code: last write wins (meta.updatedAt / record updatedAt).
 */
import type { WordCard } from "../domain/ladder";
import type { SkillStat } from "../domain/skills";
import type { DayLog, LessonProgress, Mistake, PackProgress, PersistedData, UnitProgress } from "./types";

const t = (x: { updatedAt?: number } | undefined) => x?.updatedAt ?? 0;
const newer = <T extends { updatedAt?: number }>(a: T | undefined, b: T | undefined): T | undefined => (!a ? b : !b ? a : t(b) > t(a) ? b : a);
const max = (a?: number, b?: number) => (a == null ? b : b == null ? a : Math.max(a, b));
const min = (a?: number, b?: number) => (a == null ? b : b == null ? a : Math.min(a, b));

function byKey<V>(a: Record<string, V>, b: Record<string, V>, f: (x: V | undefined, y: V | undefined) => V): Record<string, V> {
  const out: Record<string, V> = {};
  for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) out[k] = f(a?.[k], b?.[k]);
  return out;
}

export function mergeLesson(a: LessonProgress | undefined, b: LessonProgress | undefined): LessonProgress {
  if (!a || !b) return { ...(a ?? b)! };
  const last = t(b) > t(a) ? b : a;
  const blocks = [...new Set([...(a.blocks ?? []), ...(b.blocks ?? [])])];
  const partScores = byKey(a.partScores ?? {}, b.partScores ?? {}, (x, y) => max(x, y) ?? 0);
  const done = a.done || b.done;
  const out: LessonProgress = {
    ...a, ...b,
    step: Math.max(a.step, b.step),
    best: Math.max(a.best, b.best),
    done,
    known: a.known || b.known || undefined,
    completedAt: min(a.completedAt, b.completedAt),
    updatedAt: Math.max(t(a), t(b)),
    skipAsked: a.skipAsked || b.skipAsked || undefined,
    check: last.check ?? a.check ?? b.check,
  };
  // skipped follows the copy changed last (skip on one device, "Study this lesson" on the other → the later wins); done wins anyway
  if (!done && last.skipped) out.skipped = last.skipped; else delete out.skipped;
  if (blocks.length) out.blocks = blocks; else delete out.blocks;
  if (Object.keys(partScores).length) out.partScores = partScores; else delete out.partScores;
  if (out.known === undefined) delete out.known;
  if (out.skipAsked === undefined) delete out.skipAsked;
  if (out.completedAt === undefined) delete out.completedAt;
  if (out.check === undefined) delete out.check;
  return out;
}

/** The latest review wins; a card that was reviewed beats one that was only queued/met. */
export function mergeCard(a: WordCard | undefined, b: WordCard | undefined): WordCard {
  if (!a || !b) return (a ?? b)!;
  const ra = a.lastReview ?? 0, rb = b.lastReview ?? 0;
  if (ra !== rb) return rb > ra ? b : a;
  if (a.reps !== b.reps) return b.reps > a.reps ? b : a;
  return t(b) > t(a) ? b : a;
}

export function mergeMistake(a: Mistake | undefined, b: Mistake | undefined): Mistake {
  if (!a || !b) return { ...(a ?? b)! };
  const later = b.last > a.last ? b : a;
  const out: Mistake = { count: Math.max(a.count, b.count), last: Math.max(a.last, b.last) };
  const right = max(a.right, b.right);
  if (right != null) out.right = right;
  if (later.streak != null) out.streak = later.streak;
  return out;
}

export const mergeSkill = (a: SkillStat | undefined, b: SkillStat | undefined): SkillStat =>
  !a || !b ? { ...(a ?? b)! } : { wrong: Math.max(a.wrong, b.wrong), right: Math.max(a.right, b.right), last: Math.max(a.last, b.last) };

export function mergeDay(a: DayLog | undefined, b: DayLog | undefined): DayLog {
  if (!a || !b) return { ...(a ?? b)! };
  const out = { ...a, ...b } as DayLog;
  for (const k of ["blocks", "answers", "correct", "newCards", "seconds", "listened", "spoken", "learned", "updatedAt"] as const) {
    const v = max(a[k], b[k]);
    if (v != null) (out as unknown as Record<string, number>)[k] = v;
  }
  return out;
}

const mergeUnit = (a: UnitProgress | undefined, b: UnitProgress | undefined): UnitProgress => {
  if (!a || !b) return { ...(a ?? b)! };
  const out: UnitProgress = { ...a, ...b, updatedAt: Math.max(t(a), t(b)) };
  const best = max(a.best, b.best), sessions = max(a.sessions, b.sessions), practised = max(a.practised, b.practised);
  if (best != null) out.best = best;
  if (sessions != null) out.sessions = sessions;
  if (practised != null) out.practised = practised;
  return out;
};

const mergePack = (a: PackProgress | undefined, b: PackProgress | undefined): PackProgress => {
  if (!a || !b) return { ...(a ?? b)! };
  const out: PackProgress = { done: a.done || b.done, best: Math.max(a.best, b.best), updatedAt: Math.max(t(a), t(b)) };
  const c = min(a.completedAt, b.completedAt);
  if (c != null) out.completedAt = c;
  return out;
};

/**
 * Merge `remote` (the account) into `local` (this device). The result keeps this device's id;
 * everything else follows the rules above.
 */
export function mergeProgress(local: PersistedData, remote: PersistedData): PersistedData {
  const remoteNewer = (remote.meta?.updatedAt ?? 0) > (local.meta?.updatedAt ?? 0);
  return {
    meta: { deviceId: local.meta.deviceId, createdAt: Math.min(local.meta.createdAt, remote.meta?.createdAt ?? local.meta.createdAt), updatedAt: Math.max(local.meta.updatedAt, remote.meta?.updatedAt ?? 0) },
    settings: remoteNewer ? { ...local.settings, ...remote.settings } : { ...remote.settings, ...local.settings },
    plan: (newer(local.plan ?? undefined, remote.plan ?? undefined) ?? null) as PersistedData["plan"],
    lessons: byKey(local.lessons, remote.lessons, mergeLesson),
    units: byKey(local.units, remote.units, mergeUnit),
    packs: byKey(local.packs, remote.packs, mergePack),
    cards: byKey(local.cards, remote.cards, mergeCard),
    days: byKey(local.days, remote.days, mergeDay),
    mistakes: byKey(local.mistakes, remote.mistakes, mergeMistake),
    skills: byKey(local.skills ?? {}, remote.skills ?? {}, mergeSkill),
    links: [...local.links, ...(remote.links ?? []).filter((l) => !local.links.some((x) => x.url === l.url))],
    classCode: (remoteNewer ? remote.classCode ?? local.classCode : local.classCode ?? remote.classCode) ?? null,
  };
}
