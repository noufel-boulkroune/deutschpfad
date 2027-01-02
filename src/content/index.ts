/**
 * Course repository: the only place that knows where content lives.
 * UI and domain code ask this module for lessons, never the JSON files.
 *
 * To add a level: create src/content/levels/<id>/level.json + lessons/*.json
 * and set ready: true in levels.json. It is picked up automatically.
 */
import { cardId, kindOf, type CardKind } from "../domain/cards";
import { isDrillable } from "../domain/drill";
import { exampleFor } from "../domain/examples";
import type { SearchDoc } from "../domain/search";
import { levelSlug, uniqueSlugs } from "../domain/slug";
import { extrasByLesson, withExtras } from "./extras";
import { addFrench } from "./french";
import { withPicture, withPictures } from "./pictures";
import type { Entry, ExtraFile, Lesson, Level, LevelInfo, ListeningFile, ListeningUnit, Pack, Unit, VocabTopic, Vocabulary } from "./types";
import levelsJson from "./levels/levels.json";
import syllableTable from "./syllables.json";

const levelFiles = import.meta.glob<Level>("./levels/*/level.json", { eager: true, import: "default" });
const lessonFiles = import.meta.glob<Lesson>("./levels/*/lessons/*.json", { eager: true, import: "default" });
const vocabFiles = import.meta.glob<Vocabulary>("./levels/*/vocabulary.json", { eager: true, import: "default" });
const packFiles = import.meta.glob<Pack>("./levels/*/packs/*.json", { eager: true, import: "default" });
const extraFiles = import.meta.glob<ExtraFile>("./levels/*/extra/*.json", { eager: true, import: "default" });
const extras = extrasByLesson(Object.values(extraFiles));
const listeningFiles = import.meta.glob<ListeningFile>("./levels/*/listening/*.json", { eager: true, import: "default" });
const listening = addFrench(Object.values(listeningFiles).flatMap((f) => f.units ?? []));
/** The Stunde's dialogue + mini story (U5), or undefined. */
export const getListening = (unitId: string): ListeningUnit | undefined => listening.find((u) => u.unitId === unitId);
export const allListening = (): ListeningUnit[] => listening;

export const LEVELS: LevelInfo[] = addFrench(levelsJson);
addFrench([levelFiles, vocabFiles, packFiles]);

export interface PlacedLesson {
  lesson: Lesson;
  level: string;
  unit: Unit;
  /** The teacher's label, e.g. "Lektion 3". */
  label: string;
  /** 1-based position in the level. */
  index: number;
}

const byLevel = new Map<string, Level>();
const lessonsById = new Map<string, Lesson>();
const ordered = new Map<string, PlacedLesson[]>();
const placed = new Map<string, PlacedLesson>();

for (const [file, lesson] of Object.entries(lessonFiles)) {
  if (lessonsById.has(lesson.id)) throw new Error(`Duplicate lesson id ${lesson.id} (${file})`);
  lessonsById.set(lesson.id, addFrench(withPictures(withExtras(lesson, extras))));
}
for (const level of Object.values(levelFiles)) {
  byLevel.set(level.id, level);
  const list: PlacedLesson[] = [];
  for (const unit of level.units) {
    for (const { id, label } of unit.lessons) {
      const lesson = lessonsById.get(id);
      if (!lesson) continue;
      const p = { lesson, level: level.id, unit, label, index: list.length + 1 };
      list.push(p);
      placed.set(id, p);
    }
  }
  ordered.set(level.id, list);
}

export const DEFAULT_LEVEL = "A1.1";

export const getLevel = (id: string = DEFAULT_LEVEL): Level | undefined => byLevel.get(id);
export const getLessons = (level: string = DEFAULT_LEVEL): PlacedLesson[] => ordered.get(level) ?? [];
export const getLesson = (id: string): PlacedLesson | undefined => placed.get(id);
export const getUnit = (id: string, level: string = DEFAULT_LEVEL) => getLevel(level)?.units.find((u) => u.id === id);

/** Every quizzable word and phrase, keyed by its German text (first one wins). */
export interface IndexedEntry extends Entry {
  kind: CardKind;
  /** Review-card id. */
  id: string;
  /** Lesson id, or "topic:<id>" for vocabulary-bank words. Used to pick related quiz options. */
  group: string;
  source: "lesson" | "vocabulary";
  level: string;
}
const entries = new Map<string, IndexedEntry>();
const topicsByLevel = new Map<string, VocabTopic[]>();
const dirOf = (file: string) => file.split("/")[2];
const levelIdOfDir = new Map(Object.entries(levelFiles).map(([f, l]) => [dirOf(f), l.id]));

for (const [levelId, list] of ordered) {
  for (const { lesson } of list) {
    const add = (e: Entry, kind: CardKind) => {
      // letters and sound rows stay on their lesson page (a chart to tap), never in word practice
      if (isDrillable(e.de) && !entries.has(e.de)) entries.set(e.de, { ...e, kind, id: cardId(kind, e.de), group: lesson.id, source: "lesson", level: levelId });
    };
    lesson.words.forEach((w) => add(w, "word"));
    lesson.phrases.forEach((p) => add(p, "phrase"));
  }
}
for (const [file, vocab] of Object.entries(vocabFiles)) {
  const levelId = levelIdOfDir.get(dirOf(file));
  if (!levelId) continue;
  topicsByLevel.set(levelId, vocab.topics);
  for (const t of vocab.topics) {
    for (const w of t.words) {
      const kind = kindOf(w.de);
      if (!entries.has(w.de)) entries.set(w.de, { ...withPicture(w), kind, id: cardId(kind, w.de), group: "topic:" + t.id, source: "vocabulary", level: levelId });
    }
  }
}
export const findEntry = (de: string) => entries.get(de);

/** Review-card ids of a lesson's (or pack's) words and phrases, unique, in lesson order. */
export function lessonCardIds(lesson: Pick<Lesson, "words" | "phrases">): { words: string[]; phrases: string[]; all: string[] } {
  const ids = (list: Entry[]) => [...new Set(list.flatMap((e) => entries.get(e.de)?.id ?? []))];
  const words = ids(lesson.words);
  const phrases = ids(lesson.phrases).filter((id) => !words.includes(id));
  return { words, phrases, all: [...words, ...phrases] };
}
export const allEntries = () => [...entries.values()];

/** "Ta·sche" for words with 2+ syllables (generated by `npm run syllables`), else null. */
export const syllablesOf = (de: string): string | null => (syllableTable as Record<string, string>)[de] ?? null;

/** Phrases (sentences) per group, for example sentences on the MEET card. */
let phrasesByGroup: Map<string, string[]> | null = null;
function phraseIndex() {
  if (!phrasesByGroup) {
    phrasesByGroup = new Map();
    for (const e of entries.values()) if (e.kind === "phrase") phrasesByGroup.set(e.group, [...(phrasesByGroup.get(e.group) ?? []), e.de]);
  }
  return phrasesByGroup;
}
/** A sentence from the course that uses this word (same lesson/topic first), or null. Always has recorded audio. */
export function exampleSentence(e: Pick<IndexedEntry, "de" | "group">): string | null {
  const idx = phraseIndex();
  const others = [...idx.entries()].filter(([g]) => g !== e.group && !g.startsWith("topic:")).flatMap(([, p]) => p);
  return exampleFor(e.de, idx.get(e.group) ?? [], others);
}
export const getTopics = (level: string = DEFAULT_LEVEL): VocabTopic[] => topicsByLevel.get(level) ?? [];

/**
 * The level's whole word bank, in the order new words are introduced:
 * vocabulary topics first (they don't depend on lessons), then lesson items in
 * course order. Items from finished lessons are already queued as cards.
 */
export function levelBank(level: string = DEFAULT_LEVEL): IndexedEntry[] {
  const all = allEntries().filter((e) => e.level === level);
  return [...all.filter((e) => e.source === "vocabulary"), ...all.filter((e) => e.source === "lesson")];
}

export type { Entry, Lesson, Level, LevelInfo, ListeningUnit, Pack, Unit, VocabTopic } from "./types";

/** Extra practice packs of a level, in course order (by the lesson they follow). */
export function getPacks(level: string = DEFAULT_LEVEL): Pack[] {
  const order = getLessons(level).map((l) => l.lesson.id);
  return Object.entries(packFiles)
    .filter(([f]) => levelIdOfDir.get(dirOf(f)) === level)
    .map(([, p]) => p)
    .sort((a, b) => order.indexOf(a.after) - order.indexOf(b.after) || a.id.localeCompare(b.id));
}
export const getPack = (id: string, level: string = DEFAULT_LEVEL) => getPacks(level).find((p) => p.id === id);

/** Path of a lesson's static study page (same slugs as tools/seo/build-pages.ts), relative to the site root. */
export function studyPagePath(lessonId: string): string | null {
  const p = placed.get(lessonId);
  if (!p) return null;
  const list = ordered.get(p.level) ?? [];
  const slugs = uniqueSlugs(list.map((l) => l.lesson.title));
  return `learn/${levelSlug(p.level)}/${slugs[list.indexOf(p)]}/`;
}

/** Everything searchable (U2.3, domain/search.ts): words, phrases and grammar of every lesson (incl. Grundlagen + Vorschau), extra-topic words. Built once. */
let docs: SearchDoc[] | null = null;
export function searchDocs(level: string = DEFAULT_LEVEL): SearchDoc[] {
  if (docs) return docs;
  const out: SearchDoc[] = [];
  for (const { lesson } of getLessons(level)) {
    const where = lesson.title;
    lesson.words.forEach((w, i) => out.push({ id: `${lesson.id}:w${i}`, kind: "word", de: w.de, en: w.en, ar: w.ar, fr: w.fr, lessonId: lesson.id, where, step: "words" }));
    lesson.phrases.forEach((p, i) => out.push({ id: `${lesson.id}:p${i}`, kind: "phrase", de: p.de, en: p.en, ar: p.ar, fr: p.fr, lessonId: lesson.id, where, step: "phrases" }));
    lesson.grammar.forEach((g, i) => {
      const cells = g.table ? g.table.rows.slice(1).flatMap((r) => g.table!.germanColumns.map((c) => r[c]).filter(Boolean)) : [];
      out.push({ id: `${lesson.id}:g${i}`, kind: "grammar", de: cells[0] ?? "", en: g.heading.en, ar: g.heading.ar, fr: g.heading.fr, more: [g.body.en, g.body.ar, g.body.fr ?? "", ...cells].join(" "), lessonId: lesson.id, where, step: "grammar" });
    });
  }
  for (const t of getTopics(level)) t.words.forEach((w, i) => out.push({ id: `topic:${t.id}:${i}`, kind: w.de.includes(" ") && /[.?!]$/.test(w.de) ? "phrase" : "word", de: w.de, en: w.en, ar: w.ar, fr: w.fr, topicId: t.id, where: t.name.en, whereAr: t.name.ar, whereFr: t.name.fr }));
  return (docs = out);
}
