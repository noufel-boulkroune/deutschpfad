/**
 * The app store (Zustand). One source of truth for everything the learner does.
 *
 * - State = PersistedData (saved to localStorage, versioned, migratable).
 * - Actions = the only way to change it. Components never mutate state.
 * - Rules live in src/domain; actions just apply them.
 *
 * Read with selectors: `const lang = useApp((s) => s.settings.lang)`.
 */
import { create } from "zustand";
import { cardId } from "../domain/cards";
import { persist } from "zustand/middleware";
import { dayKey, touchStreak, XP } from "../domain/journey";
import { answer, meet, nextStage, type WordCard } from "../domain/ladder";
import { newCard, review, type Grade } from "../domain/srs";
import { exportEnvelope, importAny, migrate, withStages } from "./migrations";
import { appStorage } from "./storage";
import { defaultData, STORE_KEY, STORE_VERSION, type DayLog, type Lang, type PersistedData, type Settings } from "./types";


interface Actions {
  setSettings(patch: Partial<Settings>): void;
  toggleLang(): void;
  /** Learner opened a lesson step. */
  reachStep(lessonId: string, step: number): void;
  /** Practice finished. Adds the lesson's words and phrases to review. Returns how many cards were added. */
  completeLesson(lessonId: string, score: number, lastStep: number, items: { words: string[]; phrases: string[] }): number;
  /** One exercise answered (first attempt). */
  recordExercise(key: string, ok: boolean): void;
  /** Advanced style: a review card was graded (FSRS). The first grade of a new card counts toward today's new words. */
  gradeCard(id: string, grade: Grade): void;
  /** Learning ladder: the learner met a word (MEET card). The first meeting counts toward today's new words. */
  meetCard(id: string): void;
  /** Learning ladder: one answer (`again` = mistake). Moves the stage; from stage 3 also an FSRS review. */
  answerCard(id: string, grade: Grade): void;
  /** A word that kept slipping today rests until tomorrow (keeps its stage). */
  restCard(id: string): void;
  /** The learner opened / watched a Stunde's class video. */
  markWatched(unitId: string): void;
  /** Finished a Stunde practice session. */
  completeUnit(unitId: string, score: number): void;
  /** "Learn N more words today" (on top of the daily amount). */
  addBonusNew(n: number): void;
  /** A speaking attempt finished. */
  recordSpeech(good: boolean): void;
  addLink(title: string, url: string): void;
  removeLink(index: number): void;
  setClassCode(code: string | null): void;
  resetProgress(): void;
  importData(json: unknown): void;
  exportData(): string;
}

export type AppState = PersistedData & Actions;
export { cardId };

const emptyDay = (): DayLog => ({ xp: 0, reviews: 0, lessons: 0, spoken: 0, newCards: 0, bonusNew: 0 });

/** Adds XP/counters to today's log and keeps the streak alive. */
function logActivity(s: PersistedData, xp: number, ...fields: Exclude<keyof DayLog, "xp" | "bonusNew">[]): Pick<PersistedData, "days" | "streak"> {
  const today = dayKey();
  const d = { ...emptyDay(), ...(s.days[today] ?? {}) };
  d.xp += xp;
  for (const f of fields) d[f] += 1;
  return { days: { ...s.days, [today]: d }, streak: touchStreak(s.streak, today) };
}

const dataOf = (s: AppState): PersistedData => ({
  settings: s.settings,
  lessons: s.lessons,
  units: s.units,
  cards: s.cards,
  days: s.days,
  streak: s.streak,
  mistakes: s.mistakes,
  links: s.links,
  classCode: s.classCode,
});

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...defaultData(),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      toggleLang: () => set((s) => ({ settings: { ...s.settings, lang: (s.settings.lang === "ar" ? "en" : "ar") as Lang } })),

      reachStep: (lessonId, step) =>
        set((s) => {
          const cur = s.lessons[lessonId] ?? { step: 0, done: false, best: 0 };
          if (step <= cur.step) return {};
          return { lessons: { ...s.lessons, [lessonId]: { ...cur, step } }, ...logActivity(s, XP.lessonStep) };
        }),

      completeLesson: (lessonId, score, lastStep, items) => {
        let added = 0;
        set((s) => {
          const cur = s.lessons[lessonId] ?? { step: 0, done: false, best: 0 };
          const cards = { ...s.cards };
          const now = Date.now();
          const fresh = (): WordCard => ({ ...newCard(now), stage: 0 });
          for (const w of items.words) if (!cards[cardId("word", w)]) { cards[cardId("word", w)] = fresh(); added++; }
          for (const p of items.phrases) if (!cards[cardId("phrase", p)]) { cards[cardId("phrase", p)] = fresh(); added++; }
          return {
            cards,
            lessons: { ...s.lessons, [lessonId]: { step: lastStep, done: true, best: Math.max(cur.best, score), completedAt: cur.completedAt ?? now } },
            ...logActivity(s, XP.lessonDone, "lessons"),
          };
        });
        return added;
      },

      recordExercise: (key, ok) =>
        set((s) => {
          if (ok) return logActivity(s, XP.exerciseCorrect);
          const m = s.mistakes[key];
          return { mistakes: { ...s.mistakes, [key]: { count: (m?.count ?? 0) + 1, last: Date.now() } } };
        }),

      gradeCard: (id, grade) =>
        set((s) => {
          const card: WordCard = s.cards[id] ?? { ...newCard(), stage: 0 };
          const first = card.stage === 0;
          const log = first ? logActivity(s, XP.newWord, "reviews", "newCards") : logActivity(s, XP.review, "reviews");
          const met = Math.max(1, card.stage) as WordCard["stage"];
          const graded: WordCard = { ...review(card, grade, Date.now(), id), stage: nextStage(met, grade !== "again"), metOn: card.metOn ?? dayKey() };
          return { cards: { ...s.cards, [id]: graded }, ...log };
        }),

      meetCard: (id) =>
        set((s) => {
          const card = s.cards[id];
          const first = !card || card.stage === 0;
          return { cards: { ...s.cards, [id]: meet(card, dayKey()) }, ...(first ? logActivity(s, XP.newWord, "newCards") : {}) };
        }),

      restCard: (id) =>
        set((s) => {
          const card = s.cards[id];
          if (!card) return {};
          const tomorrow = new Date();
          tomorrow.setHours(24, 0, 0, 0);
          return { cards: { ...s.cards, [id]: { ...card, due: Math.max(card.due, tomorrow.getTime()) } } };
        }),

      answerCard: (id, grade) =>
        set((s) => {
          const card = s.cards[id] ?? meet(undefined, dayKey());
          return { cards: { ...s.cards, [id]: answer(card, grade, { id }) }, ...logActivity(s, grade === "again" ? 0 : XP.review, "reviews") };
        }),

      markWatched: (unitId) =>
        set((s) => ({ units: { ...s.units, [unitId]: { ...s.units[unitId], watched: Date.now() } } })),

      completeUnit: (unitId, score) =>
        set((s) => {
          const u = s.units[unitId] ?? {};
          return {
            units: { ...s.units, [unitId]: { ...u, practised: Date.now(), best: Math.max(u.best ?? 0, score), sessions: (u.sessions ?? 0) + 1 } },
            ...logActivity(s, XP.lessonDone),
          };
        }),

      addBonusNew: (n) =>
        set((s) => {
          const today = dayKey();
          const d = { ...emptyDay(), ...(s.days[today] ?? {}) };
          return { days: { ...s.days, [today]: { ...d, bonusNew: d.bonusNew + n } } };
        }),

      recordSpeech: (good) => set((s) => (good ? logActivity(s, XP.spokenGood, "spoken") : {})),

      addLink: (title, url) => set((s) => ({ links: [...s.links, { title, url }] })),
      removeLink: (i) => set((s) => ({ links: s.links.filter((_, j) => j !== i) })),
      setClassCode: (classCode) => set({ classCode }),

      resetProgress: () =>
        set((s) => ({ ...defaultData(), settings: { ...s.settings }, links: s.links, classCode: s.classCode })),

      importData: (json) => set(() => importAny(json)),
      exportData: () => JSON.stringify(exportEnvelope(dataOf(get())), null, 1),
    }),
    {
      name: STORE_KEY,
      version: STORE_VERSION,
      storage: appStorage,
      partialize: (s) => dataOf(s),
      migrate: (persisted, version) => migrate(persisted, version),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PersistedData>;
        // every card has a stage, even in hand-edited or partly synced data
        return { ...current, ...p, settings: { ...current.settings, ...(p.settings ?? {}) }, cards: withStages(p.cards ?? current.cards) };
      },
    },
  ),
);
