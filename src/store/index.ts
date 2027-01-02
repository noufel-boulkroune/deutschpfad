/**
 * The app store (Zustand). One source of truth for everything the learner does.
 *
 * - State = PersistedData (versioned, migratable, exportable).
 * - Saved through ONE ProgressRepository (store/repository.ts): local now, an account later.
 * - Actions = the only way to change it. Components never mutate state.
 * - Rules live in src/domain; actions just apply them. Every change stamps `updatedAt`
 *   (on the record and on meta) so local progress can be merged into an account later.
 *
 * Read with selectors: `const lang = useApp((s) => s.settings.lang)`.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cardId } from "../domain/cards";
import { dayKey } from "../domain/journey";
import { answer, meet, type WordCard } from "../domain/ladder";
import type { StudyPlan } from "../domain/plan";
import { recordItem, recordSkills } from "../domain/skills";
import { newCard, type Grade } from "../domain/srs";
import { exportEnvelope, importAny, migrate, withStages } from "./migrations";
import { localRepository, persistStorage, type ProgressRepository } from "./repository";
import { addKnownCards, dropSkipCards, markSkipAsked, passLessons, skipLessons, unskipLessons } from "./skip";
import { defaultData, emptyDay, STORE_KEY, STORE_VERSION, type DayLog, type Lang, type LessonProgress, type PersistedData, type Settings } from "./types";

/** Card ids of a lesson's words and phrases (content/index.ts → lessonCardIds). */
export type LessonItems = readonly string[];

interface Actions {
  setSettings(patch: Partial<Settings>): void;
  /** First visit done (+ its language choice) WITHOUT counting as a settings change, so a synced account's settings still win on a new device. */
  welcome(patch?: Partial<Pick<Settings, "lang">>, finished?: boolean): void;
  toggleLang(): void;
  setPlan(plan: Omit<StudyPlan, "updatedAt"> | null): void;
  /** Free browsing: the learner opened a lesson step. */
  reachStep(lessonId: string, step: number): void;
  /** A teaching page (words, sentences) was opened: its practice may be offered. */
  markSeen(lessonId: string, page: string): void;
  /** Free browsing: lesson practice finished. Queues the lesson's words and phrases. Returns how many cards were added. */
  completeLesson(lessonId: string, score: number, lastStep: number, items: LessonItems): number;
  /** One exercise answered (first attempt). `mistake: false` = the topic check: not kept in "Exercises you missed" and not counted in the accuracy (it tests what hasn't been taught yet). */
  recordExercise(key: string, ok: boolean, opts?: { mistake?: boolean; tags?: readonly string[] }): void;
  /** Learning ladder: the learner met a word (MEET card). The first meeting counts as a new word. */
  meetCard(id: string): void;
  /** Learning ladder: one answer (`again` = mistake). Moves the stage; from stage 3 also an FSRS review. */
  answerCard(id: string, grade: Grade): void;
  /** A word that kept slipping today rests until tomorrow (keeps its stage). */
  restCard(id: string): void;
  /** "Can I do this?": passed (the topic is skipped, words go to recognition), failed, or skipped. */
  topicCheck(lessonId: string, result: { score: number; passed: boolean } | "skip", items: LessonItems): void;
  /** A guided-path block of a lesson is done ("phrases:0", "grammar", "practice:1"). `complete` = it was the lesson's last block. */
  finishLessonBlock(lessonId: string, block: string, opts?: { score?: number; complete?: boolean; items?: LessonItems }): void;
  /** "I already know this": skip lessons (counted as finished). `items` = their words/phrases to add to review as known cards (checkbox, default off). */
  skipLessons(lessonIds: readonly string[], items?: LessonItems): void;
  /** The quick check before skipping was passed: the lessons are done with that score. */
  passQuickCheck(lessonIds: readonly string[], score: number, items?: LessonItems): void;
  /** "Study this lesson": undo a skip (back to not started; nothing else changes). */
  unskipLesson(lessonId: string, items?: LessonItems): void;
  /** Settings → "Reset skipped lessons". `items` = card ids per lesson (to take back untouched cards the skip added). */
  resetSkipped(items?: Record<string, LessonItems>): void;
  /** The "Mark the earlier lessons as known?" offer was answered for this lesson: don't ask again. */
  dismissSkipOffer(lessonId: string): void;
  /** U5: seconds of German listened to and sentences said out loud (for the progress page and today's plan). */
  logActivity(add: { listened?: number; spoken?: number }): void;
  /** Seconds heard of a Stunde's dialogue/story (also counted in today's log by logActivity). */
  logUnitListen(unitId: string, seconds: number): void;
  /** A plan step finished on its own page today (Listen page, Speak drill): Today and every card agree. */
  markPlanDone(step: "learn" | "listen" | "speak" | "review"): void;
  /** Any learning block finished (for the plan and the accuracy-based suggestion). */
  logBlock(seconds: number, kind?: string): void;
  /** Time on a learning page outside the Continue path (domain/studyClock.ts). Not a "block". */
  logStudy(seconds: number): void;
  /** Finished a whole-Stunde practice session. */
  completeUnit(unitId: string, score: number): void;
  /** Finished an extra practice pack. */
  completePack(packId: string, score: number): void;
  addLink(title: string, url: string): void;
  removeLink(index: number): void;
  setClassCode(code: string | null): void;
  resetProgress(): void;
  /** U6 sync: replace progress with the merged copy (this device keeps its id; settings merged too). */
  applySync(data: PersistedData): void;
  importData(json: unknown): void;
  exportData(): string;
}

export type AppState = PersistedData & Actions;
export { cardId };

const now = () => Date.now();
const touched = (s: PersistedData) => ({ meta: { ...s.meta, updatedAt: now() } });

/** Adds to today's activity log. */
function logDay(s: PersistedData, add: Partial<Omit<DayLog, "updatedAt" | "planDone">>): Pick<PersistedData, "days"> {
  const today = dayKey();
  const d: DayLog = { ...emptyDay(), ...(s.days[today] ?? {}) };
  for (const [k, v] of Object.entries(add) as [Exclude<keyof DayLog, "planDone">, number][]) d[k] = (d[k] ?? 0) + v;
  d.updatedAt = now();
  return { days: { ...s.days, [today]: d } };
}

/** Meta with tombstones for cards removed on purpose (so a sync doesn't bring them back). Keeps the newest 500. */
function withRemoved(s: PersistedData, before: Record<string, WordCard>, after: Record<string, WordCard>): PersistedData["meta"] {
  const t = now();
  const removed = { ...(s.meta.removedCards ?? {}) };
  for (const id of Object.keys(before)) if (!after[id]) removed[id] = t;
  const kept = Object.fromEntries(Object.entries(removed).sort((a, b) => b[1] - a[1]).slice(0, 500));
  return { ...s.meta, updatedAt: t, removedCards: kept };
}

const lessonOf = (s: PersistedData, id: string): LessonProgress => s.lessons[id] ?? { step: 0, done: false, best: 0 };

/** Queue a lesson's words and phrases as cards (not met yet). Returns the new cards and how many were added. */
function queueItems(cards: Record<string, WordCard>, items: LessonItems | undefined, t: number): { cards: Record<string, WordCard>; added: number } {
  const out = { ...cards };
  let added = 0;
  for (const id of items ?? []) if (!out[id]) { out[id] = { ...newCard(t), stage: 0, updatedAt: t }; added++; }
  return { cards: out, added };
}

const dataOf = (s: AppState): PersistedData => ({
  meta: s.meta,
  settings: s.settings,
  plan: s.plan,
  lessons: s.lessons,
  units: s.units,
  packs: s.packs,
  cards: s.cards,
  days: s.days,
  mistakes: s.mistakes,
  skills: s.skills,
  links: s.links,
  classCode: s.classCode,
});

let repository: ProgressRepository = localRepository();

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaultData(),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch, updatedAt: now() }, ...touched(s) })),
      welcome: (patch = {}, finished = true) => set((s) => ({ settings: { ...s.settings, ...patch, ...(finished ? { welcomed: true } : {}) }, ...touched(s) })),
      toggleLang: () => set((s) => ({ settings: { ...s.settings, lang: (s.settings.lang === "ar" ? "en" : "ar") as Lang, updatedAt: now() }, ...touched(s) })),
      setPlan: (plan) => set((s) => (plan ? { plan: { ...plan, updatedAt: now() }, ...touched(s) } : { plan: null, meta: { ...s.meta, updatedAt: now(), planClearedAt: now() } })),

      reachStep: (lessonId, step) =>
        set((s) => {
          const cur = lessonOf(s, lessonId);
          if (step <= cur.step) return {};
          return { lessons: { ...s.lessons, [lessonId]: { ...cur, step, updatedAt: now() } }, ...touched(s) };
        }),

      markSeen: (lessonId, page) =>
        set((s) => {
          const cur = lessonOf(s, lessonId);
          const key = `seen:${page}`;
          if (cur.blocks?.includes(key)) return {};
          return { lessons: { ...s.lessons, [lessonId]: { ...cur, blocks: [...(cur.blocks ?? []), key], updatedAt: now() } }, ...touched(s) };
        }),

      completeLesson: (lessonId, score, lastStep, items) => {
        let added = 0;
        set((s) => {
          const t = now();
          const cur = lessonOf(s, lessonId);
          const q = queueItems(s.cards, items, t);
          added = q.added;
          return {
            cards: q.cards,
            lessons: { ...s.lessons, [lessonId]: { ...cur, skipped: undefined, step: lastStep, done: true, best: Math.max(cur.best, score), completedAt: cur.completedAt ?? t, updatedAt: t } },
            ...touched(s),
          };
        });
        return added;
      },

      recordExercise: (key, ok, opts) =>
        set((s) => {
          if (opts?.mistake === false) return touched(s);
          const t = now();
          // U3.4: every answer goes into the item and skill log (wrong → back sooner, right in a row → mastered).
          return {
            ...logDay(s, { answers: 1, correct: ok ? 1 : 0 }),
            mistakes: { ...s.mistakes, [key]: recordItem(s.mistakes[key], ok, t) },
            ...(opts?.tags?.length ? { skills: recordSkills(s.skills, opts.tags, ok, t) } : {}),
            ...touched(s),
          };
        }),

      meetCard: (id) =>
        set((s) => {
          const card = s.cards[id];
          const first = !card || card.stage === 0;
          return { cards: { ...s.cards, [id]: { ...meet(card, dayKey()), updatedAt: now() } }, ...(first ? logDay(s, { newCards: 1 }) : {}), ...touched(s) };
        }),

      restCard: (id) =>
        set((s) => {
          const card = s.cards[id];
          if (!card) return {};
          const tomorrow = new Date();
          tomorrow.setHours(24, 0, 0, 0);
          return { cards: { ...s.cards, [id]: { ...card, due: Math.max(card.due, tomorrow.getTime()), updatedAt: now() } }, ...touched(s) };
        }),

      answerCard: (id, grade) =>
        set((s) => {
          const card = s.cards[id] ?? meet(undefined, dayKey());
          const ok = grade !== "again";
          return { cards: { ...s.cards, [id]: { ...answer(card, grade, { id }), updatedAt: now() } }, ...logDay(s, { answers: 1, correct: ok ? 1 : 0 }), ...touched(s) };
        }),

      topicCheck: (lessonId, result, items) =>
        set((s) => {
          const t = now();
          const cur = lessonOf(s, lessonId);
          if (result === "skip") return { lessons: { ...s.lessons, [lessonId]: { ...cur, check: { at: t, skipped: true }, updatedAt: t } }, ...touched(s) };
          const lesson: LessonProgress = { ...cur, check: { at: t, score: result.score, passed: result.passed }, updatedAt: t };
          if (!result.passed) return { lessons: { ...s.lessons, [lessonId]: lesson }, ...touched(s) };
          // Known: words and phrases start at "choose the German" (stage 3), one good review → back in a few days.
          const cards = { ...s.cards };
          const today = dayKey();
          for (const id of items) {
            const c = cards[id];
            if (c && c.stage >= 3) continue;
            const base: WordCard = { ...(c ?? newCard(t)), stage: 3, metOn: c?.metOn ?? today };
            cards[id] = { ...answer(base, "good", { id, now: t }), updatedAt: t };
          }
          return {
            cards,
            lessons: { ...s.lessons, [lessonId]: { ...lesson, done: true, known: true, best: Math.max(cur.best, result.score), completedAt: cur.completedAt ?? t } },
            ...touched(s),
          };
        }),

      finishLessonBlock: (lessonId, block, opts) =>
        set((s) => {
          const t = now();
          const cur = lessonOf(s, lessonId);
          const blocks = cur.blocks?.includes(block) ? cur.blocks : [...(cur.blocks ?? []), block];
          const partScores = opts?.score == null ? cur.partScores : { ...cur.partScores, [block]: opts.score };
          let lesson: LessonProgress = { ...cur, blocks, ...(partScores ? { partScores } : {}), updatedAt: t };
          let cards = s.cards;
          if (opts?.complete) {
            const scores = Object.values(partScores ?? {});
            const score = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 100;
            lesson = { ...lesson, skipped: undefined, done: true, best: Math.max(cur.best, score), completedAt: cur.completedAt ?? t };
            cards = queueItems(s.cards, opts.items, t).cards;
          }
          return { cards, lessons: { ...s.lessons, [lessonId]: lesson }, ...touched(s) };
        }),

      skipLessons: (ids, items) =>
        set((s) => {
          const t = now();
          return { lessons: skipLessons(s.lessons, ids, t), ...(items?.length ? { cards: addKnownCards(s.cards, items, t, dayKey()) } : {}), ...touched(s) };
        }),
      passQuickCheck: (ids, score, items) =>
        set((s) => {
          const t = now();
          return { lessons: passLessons(s.lessons, ids, score, t), ...(items?.length ? { cards: addKnownCards(s.cards, items, t, dayKey()) } : {}), ...touched(s) };
        }),
      unskipLesson: (id, items) => set((s) => {
        const cards = dropSkipCards(s.cards, items ?? [], s.lessons[id]?.skipped);
        return { lessons: unskipLessons(s.lessons, [id], now()), cards, meta: withRemoved(s, s.cards, cards) };
      }),
      resetSkipped: (items) =>
        set((s) => {
          let cards = s.cards;
          for (const [id, l] of Object.entries(s.lessons)) if (l.skipped) cards = dropSkipCards(cards, items?.[id] ?? [], l.skipped);
          return { lessons: unskipLessons(s.lessons, null, now()), cards, meta: withRemoved(s, s.cards, cards) };
        }),
      dismissSkipOffer: (id) => set((s) => ({ lessons: markSkipAsked(s.lessons, id, now()), ...touched(s) })),

      logActivity: (add) => set((s) => ({ ...logDay(s, { ...(add.listened ? { listened: Math.round(add.listened) } : {}), ...(add.spoken ? { spoken: add.spoken } : {}) }), ...touched(s) })),
      logStudy: (seconds) => set((s) => ({ ...logDay(s, { seconds: Math.max(0, Math.round(seconds)) }), ...touched(s) })),
      logBlock: (seconds, kind) => set((s) => ({ ...logDay(s, { blocks: 1, seconds: Math.max(0, Math.round(seconds)), ...(kind && kind !== "review" && kind !== "free" ? { learned: 1 } : {}) }), ...touched(s) })),

      markPlanDone: (step) =>
        set((s) => {
          const today = dayKey();
          const d: DayLog = { ...emptyDay(), ...(s.days[today] ?? {}) };
          if (d.planDone?.includes(step)) return {};
          return { days: { ...s.days, [today]: { ...d, planDone: [...(d.planDone ?? []), step], updatedAt: now() } }, ...touched(s) };
        }),
      logUnitListen: (unitId, seconds) =>
        set((s) => {
          const u = s.units[unitId] ?? {};
          return { units: { ...s.units, [unitId]: { ...u, listened: (u.listened ?? 0) + Math.max(0, Math.round(seconds)), updatedAt: now() } }, ...touched(s) };
        }),

      completeUnit: (unitId, score) =>
        set((s) => {
          const u = s.units[unitId] ?? {};
          const t = now();
          return { units: { ...s.units, [unitId]: { ...u, practised: t, best: Math.max(u.best ?? 0, score), sessions: (u.sessions ?? 0) + 1, updatedAt: t } }, ...touched(s) };
        }),

      completePack: (packId, score) =>
        set((s) => {
          const p = s.packs[packId];
          const t = now();
          return { packs: { ...s.packs, [packId]: { done: true, best: Math.max(p?.best ?? 0, score), completedAt: p?.completedAt ?? t, updatedAt: t } }, ...touched(s) };
        }),

      addLink: (title, url) => set((s) => ({ links: [...s.links, { title, url }], meta: { ...s.meta, updatedAt: now(), linksAt: now() } })),
      removeLink: (i) => set((s) => ({ links: s.links.filter((_, j) => j !== i), meta: { ...s.meta, updatedAt: now(), linksAt: now() } })),
      setClassCode: (classCode) => set((s) => ({ classCode, meta: { ...s.meta, updatedAt: now(), classCodeAt: now() } })),

      resetProgress: () =>
        set((s) => {
          const fresh = defaultData();
          // resetAt: a sync with the account drops everything older (the reset isn't undone by the next sync)
          return { ...fresh, meta: { deviceId: s.meta.deviceId, createdAt: s.meta.createdAt, updatedAt: now(), resetAt: now(), linksAt: s.meta.linksAt }, settings: { ...s.settings }, links: s.links, classCode: s.classCode };
        }),

      applySync: (data) => set((s) => ({ ...data, meta: { ...data.meta, deviceId: s.meta.deviceId } })),

      importData: (json) => set((s) => {
        const d = importAny(json);
        // An import replaces progress on this device but keeps this device's id.
        return { ...d, meta: { ...d.meta, deviceId: s.meta.deviceId, updatedAt: now() } };
      }),
      exportData: () => JSON.stringify(exportEnvelope(dataOf(get())), null, 1),
    }),
    {
      name: STORE_KEY,
      version: STORE_VERSION,
      storage: persistStorage(() => repository),
      partialize: (s) => dataOf(s),
      migrate: (persisted, version) => migrate(persisted, version),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedData>;
        // every card has a stage, even in hand-edited or partly synced data
        return { ...current, ...p, meta: { ...current.meta, ...(p.meta ?? {}) }, settings: { ...current.settings, ...(p.settings ?? {}) }, cards: withStages(p.cards ?? current.cards) };
      },
    },
  ),
);

/**
 * Switch where progress is saved (e.g. an account repository later) and load from it through
 * the migrations. To move local progress into an account, save the local snapshot there first.
 */
export async function setRepository(next: ProgressRepository): Promise<void> {
  repository = next;
  await useApp.persist.rehydrate();
}
