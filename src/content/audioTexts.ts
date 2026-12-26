/**
 * Every German string the app can play, grouped by lesson.
 * Used by the audio generator (tools/audio) and by the content tests.
 */
import type { Lesson, ListeningUnit, VocabTopic } from "./types";
import { isGermanText } from "../domain/german";
import { isPunctuation, joinSentence } from "../domain/answers";

export interface AudioText {
  text: string;
  /** Audio pack the clip goes into (lesson id, or "common"). */
  pack: string;
  /** Recorded with the male German voice (dialogue speaker B, U5.1). */
  male?: boolean;
}

/** Manifest key of a clip: male recordings are "m:<text>" (see services/audio/manifest.ts). */
export const audioKey = (t: Pick<AudioText, "text" | "male">) => (t.male ? "m:" : "") + t.text;

/** Fixed sentences used outside lessons. */
export const COMMON_TEXTS = ["Hallo! Ich heiße Karim. Wie heißt du?", "Guten Tag!"];

export function collectAudioTexts(lessons: Lesson[], topics: VocabTopic[] = [], listening: ListeningUnit[] = []): AudioText[] {
  const seen = new Set<string>();
  const out: AudioText[] = [];
  const add = (text: string, pack: string, male = false) => {
    const t = text.trim();
    const key = audioKey({ text: t, male });
    if (!t || seen.has(key) || !isGermanText(t)) return;
    seen.add(key);
    out.push(male ? { text: t, pack, male } : { text: t, pack });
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
  // U5 dialogues (speaker B = male voice) and mini stories (sentences + every word, for tap-to-hear)
  for (const u of listening) {
    const p = `listen-${u.unitId}`;
    u.dialogue.lines.forEach((l) => add(l.de, p, l.speaker === "B"));
    for (const s of u.story.sentences) {
      add(s.de, p);
      storyWords(s.de).forEach((w) => add(w, p));
    }
  }
  return out;
}

/** The words of a story sentence as they appear (tap-to-hear): letters only, original capitals. */
export const storyWords = (sentence: string) => sentence.match(/[\p{L}ß]+(?:['’][\p{L}]+)?(?:-[\p{L}]+)*/gu) ?? []; // "geht's" stays one word
