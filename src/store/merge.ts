/**
 * Merge two copies of the learner's progress (U6.3): this device and the account. Pure, heavily
 * tested. Never loses progress, keeps deliberate deletions, safe to repeat (merge(merge(a, b), b) = merge(a, b)).
 *
 * - Lessons: furthest step, best score, done if done anywhere; skipped / check / known from the copy
 *   changed last (so an undo on one device wins); blocks united.
 * - Review cards: the latest review wins (lastReview, then reps, then updatedAt). Cards removed on
 *   purpose (meta.removedCards) stay removed unless changed again later.
 * - Mistakes log, skills, day logs: union by id (per field the larger value: both copies share history,
 *   so adding would double count).
 * - Settings: newest settings.updatedAt wins (a device that never changed a setting has none → loses).
 * - Plan / links: newest change wins (incl. "removed": meta.planClearedAt / meta.linksAt).
 * - Reset progress (meta.resetAt): records older than the newest reset are dropped from both copies.
 * - The class code is NOT synced: it stays on each device (class materials are device-only).
 */
import type { WordCard } from "../domain/ladder";
import type { SkillStat } from "../domain/skills";
import type { DayLog, LessonProgress, Meta, Mistake, PackProgress, PersistedData, UnitProgress } from "./types";

const t = (x: { updatedAt?: number } | undefined) => x?.updatedAt ?? 0;
const max = (a?: number, b?: number) => (a == null ? b : b == null ? a : Math.max(a, b));
const min = (a?: number, b?: number) => (a == null ? b : b == null ? a : Math.min(a, b));

function byKey<V>(a: Record<string, V>, b: Record<string, V>, f: (x: V | undefined, y: V | undefined) => V): Record<string, V> {
  const out: Record<string, V> = {};
  for (const k of [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].sort()) out[k] = f(a?.[k], b?.[k]);
  return out;
}

export function mergeLesson(a: LessonProgress | undefined, b: LessonProgress | undefined): LessonProgress {
  if (!a || !b) return { ...(a ?? b)! };
  const last = t(b) > t(a) ? b : a;
  const blocks = [...new Set([...(a.blocks ?? []), ...(b.blocks ?? [])])].sort();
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
  if (t(a) !== t(b)) return t(b) > t(a) ? b : a;
  return JSON.stringify(b) > JSON.stringify(a) ? b : a; // full tie: a stable choice, the same whichever side is local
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
  const planDone = [...new Set([...(a.planDone ?? []), ...(b.planDone ?? [])])];
  if (planDone.length) out.planDone = planDone;
  return out;
}

const mergeUnit = (a: UnitProgress | undefined, b: UnitProgress | undefined): UnitProgress => {
  if (!a || !b) return { ...(a ?? b)! };
  const out: UnitProgress = { ...a, ...b, updatedAt: Math.max(t(a), t(b)) };
  const best = max(a.best, b.best), sessions = max(a.sessions, b.sessions), practised = max(a.practised, b.practised);
  if (best != null) out.best = best;
  if (sessions != null) out.sessions = sessions;
  if (practised != null) out.practised = practised;
  const listened = max(a.listened, b.listened);
  if (listened != null) out.listened = listened;
  return out;
};

const mergePack = (a: PackProgress | undefined, b: PackProgress | undefined): PackProgress => {
  if (!a || !b) return { ...(a ?? b)! };
  const out: PackProgress = { done: a.done || b.done, best: Math.max(a.best, b.best), updatedAt: Math.max(t(a), t(b)) };
  const c = min(a.completedAt, b.completedAt);
  if (c != null) out.completedAt = c;
  return out;
};

/** Drop everything older than a reset (records without a time are old). */
function afterReset(d: PersistedData, resetAt: number): PersistedData {
  if (!resetAt || (d.meta.resetAt ?? 0) >= resetAt) return d;
  const keep = <V>(rec: Record<string, V>, time: (v: V, k: string) => number) => Object.fromEntries(Object.entries(rec ?? {}).filter(([k, v]) => time(v, k) > resetAt));
  return {
    ...d,
    lessons: keep(d.lessons, (v) => t(v)),
    units: keep(d.units, (v) => t(v)),
    packs: keep(d.packs, (v) => t(v)),
    cards: keep(d.cards, (v) => Math.max(t(v), v.lastReview ?? 0)),
    days: keep(d.days, (v) => t(v)),
    mistakes: keep(d.mistakes, (v) => v.last),
    skills: keep(d.skills ?? {}, (v) => v.last),
    plan: d.plan && t(d.plan) > resetAt ? d.plan : null,
  };
}

/** Remove cards deleted on purpose on either side (unless the card changed after the removal). */
function withoutRemoved(cards: Record<string, WordCard>, removed: Record<string, number>): Record<string, WordCard> {
  return Object.fromEntries(Object.entries(cards).filter(([id, c]) => !(removed[id] && Math.max(t(c), c.lastReview ?? 0) <= removed[id])));
}

function mergeMeta(a: Meta, b: Meta): Omit<Meta, "deviceId"> {
  const removed = { ...(b.removedCards ?? {}) };
  for (const [k, v] of Object.entries(a.removedCards ?? {})) removed[k] = Math.max(v, removed[k] ?? 0);
  const out: Omit<Meta, "deviceId"> = { createdAt: Math.min(a.createdAt, b.createdAt ?? a.createdAt), updatedAt: Math.max(a.updatedAt, b.updatedAt ?? 0) };
  const r = max(a.resetAt, b.resetAt), p = max(a.planClearedAt, b.planClearedAt), l = max(a.linksAt, b.linksAt), c = max(a.classCodeAt, b.classCodeAt);
  if (c != null) out.classCodeAt = c;
  if (r != null) out.resetAt = r;
  if (p != null) out.planClearedAt = p;
  if (l != null) out.linksAt = l;
  if (Object.keys(removed).length) out.removedCards = Object.fromEntries(Object.entries(removed).sort((x, y) => y[1] - x[1]).slice(0, 500).sort());
  return out;
}

/**
 * Merge `remote` (the account) into `local` (this device). The result keeps this device's id; the class code
 * is the one entered or forgotten last (so a new device is unlocked by signing in, and "Forget" stays forgotten).
 */
export function mergeProgress(localIn: PersistedData, remoteIn: PersistedData): PersistedData {
  const resetAt = Math.max(localIn.meta.resetAt ?? 0, remoteIn.meta?.resetAt ?? 0);
  const local = afterReset(localIn, resetAt);
  const remote = afterReset(remoteIn, resetAt);
  const meta = mergeMeta(local.meta, remote.meta ?? local.meta);
  // settings: the copy whose settings were changed last; a copy that never changed any (no updatedAt) loses
  const sl = local.settings.updatedAt ?? 0, sr = remote.settings?.updatedAt ?? 0;
  const settings = sr > sl ? { ...local.settings, ...remote.settings } : { ...remote.settings, ...local.settings };
  // the first visit is done on this person's devices as soon as it was done on one of them
  if (local.settings.welcomed || remote.settings?.welcomed) settings.welcomed = true;
  // plan: the newer plan, unless it was removed after it was made
  const plans = [local.plan, remote.plan].filter((x): x is NonNullable<PersistedData["plan"]> => !!x).sort((x, y) => t(y) - t(x));
  const plan = plans[0] && t(plans[0]) > (meta.planClearedAt ?? 0) ? plans[0] : null;
  // links: the list changed last wins as a whole (a removal stays removed)
  const la = local.meta.linksAt ?? 0, lb = remote.meta?.linksAt ?? 0;
  const links = !la && !lb
    ? [...local.links, ...(remote.links ?? [])].filter((l, i, all) => all.findIndex((x) => x.url === l.url) === i).sort((x, y) => x.url.localeCompare(y.url)) // never edited: keep both
    : la >= lb ? local.links : (remote.links ?? []);
  return {
    meta: { deviceId: localIn.meta.deviceId, ...meta },
    settings,
    plan,
    lessons: byKey(local.lessons, remote.lessons, mergeLesson),
    units: byKey(local.units, remote.units, mergeUnit),
    packs: byKey(local.packs, remote.packs, mergePack),
    cards: withoutRemoved(byKey(local.cards, remote.cards, mergeCard), meta.removedCards ?? {}),
    days: byKey(local.days, remote.days, mergeDay),
    mistakes: byKey(local.mistakes, remote.mistakes, mergeMistake),
    skills: byKey(local.skills ?? {}, remote.skills ?? {}, mergeSkill),
    links,
    // class code: the newer choice (entered / forgotten); without times (older data) this device's code
    classCode: (remoteIn.meta?.classCodeAt ?? 0) > (localIn.meta.classCodeAt ?? 0) ? (remoteIn.classCode ?? null) : localIn.classCode,
  };
}
