/**
 * Every German string the app can play, grouped by lesson.
 * Used by the audio generator (tools/audio) and by the content tests.
 */
import type { Lesson, VocabTopic } from "./types";
import { isGermanText } from "../domain/german";
import { isPunctuation, joinSentence } from "../domain/answers";

export interface AudioText {
  text: string;
  /** Audio pack the clip goes into (lesson id, or "common"). */
  pack: string;
}

/** Fixed sentences used outside lessons. */
export const COMMON_TEXTS = ["Hallo! Ich heiße Karim. Wie heißt du?", "Guten Tag!"];

export function collectAudioTexts(lessons: Lesson[], topics: VocabTopic[] = []): AudioText[] {
  const seen = new Set<string>();
  const out: AudioText[] = [];
  const add = (text: string, pack: string) => {
    const t = text.trim();
    if (!t || seen.has(t) || !isGermanText(t)) return;
    seen.add(t);
    out.push({ text: t, pack });
  };
  for (const lesson of lessons) {
    const p = lesson.id;
    lesson.words.forEach((w) => add(w.de, p));
    lesson.phrases.forEach((x) => add(x.de, p));
    for (const ex of [...lesson.exercises, ...(lesson.extra ?? [])]) {
      if (ex.type === "listen") add(ex.audio, p);
      if (ex.type === "fill") add(ex.accept[0], p);
      if (ex.type === "order") {
        add(joinSentence(ex.words), p);
        ex.words.filter((w) => !isPunctuation(w)).forEach((w) => add(w, p));
      }
      if (ex.type === "match") ex.pairs.forEach((x) => add(x.de, p));
      if (ex.type === "speak") add(ex.text, p);
      if (ex.type === "dialogue") ex.lines.forEach((l) => add(l.de, p));
      if (ex.type === "write") add(ex.model, p);
      if (ex.type === "pairs") ex.options.forEach((o) => add(o, p));
    }
    for (const g of lesson.grammar) {
      if (!g.table) continue;
      g.table.rows.slice(1).forEach((row) => g.table!.germanColumns.forEach((c) => row[c] && add(row[c], p)));
    }
    // Single words inside phrases, so tapping a word in speech feedback sounds natural.
    lesson.phrases.forEach((x) => x.de.split(/[\s–—/]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter((w) => w.length > 1).forEach((w) => add(w, p)));
  }
  // Vocabulary bank: one pack per topic.
  for (const tp of topics) tp.words.forEach((w) => add(w.de, "vocab-" + tp.id));
  COMMON_TEXTS.forEach((t) => add(t, "common"));
  return out;
}
