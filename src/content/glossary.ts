/** One short explanation for every word the course's sentences use (tap a word). No AI, works offline. */
import raw from "./glossary.txt?raw";

export interface Gloss {
  /** Dictionary form ("der Name", "heißen"); equals the word itself when there's nothing to add. */
  base: string;
  en: string;
  fr: string;
  ar: string;
}

const table = new Map<string, Gloss>();
for (const line of raw.split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const [form = "", base, en = "", fr = "", ar = ""] = line.split("|");
  table.set(form, { base: base || form, en, fr, ar });
}

/** Word pieces and the text between them, so a sentence can be rebuilt exactly. */
export const splitWords = (text: string) => text.split(/(\p{L}+(?:-\p{L}+)*)/u);

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** Exact spelling first ("Sie" / "sie", "Essen" / "essen"), then lower case, then capitalised. */
export const gloss = (word: string): Gloss | undefined => table.get(word) ?? table.get(word.toLowerCase()) ?? table.get(cap(word));
