/** Checking typed and built answers. Pure functions, unit tested. */

export type AnswerVerdict =
  | { ok: true; note?: "case" | "umlaut" }
  | { ok: false };

const PUNCT = /[.!?,;:„“"«»]/g;
export const isPunctuation = (w: string) => /^[.?!,;:]$/.test(w);

/** Trim, drop punctuation, collapse spaces. */
export const normalize = (s: string) => s.trim().replace(PUNCT, "").replace(/\s+/g, " ");

/** Forgiving form: lower-case, umlauts folded (ä/ae → a), ß → ss. */
export const fold = (s: string) =>
  normalize(s)
    .toLowerCase()
    .replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u")
    .replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u")
    .replace(/ß/g, "ss");

/**
 * Exact → correct. Only capitals differ → correct with a capital-letter note.
 * Only umlauts/ß differ → correct with a spelling note. Otherwise wrong.
 */
export function checkTyped(input: string, accepted: string[]): AnswerVerdict {
  const v = normalize(input);
  if (!v) return { ok: false };
  if (accepted.some((a) => normalize(a) === v)) return { ok: true };
  if (accepted.some((a) => normalize(a).toLowerCase() === v.toLowerCase())) return { ok: true, note: "case" };
  if (accepted.some((a) => fold(a) === fold(v))) return { ok: true, note: "umlaut" };
  return { ok: false };
}

/** The sentence an "order" exercise expects, with punctuation attached. */
export const joinSentence = (words: string[]) => words.join(" ").replace(/ ([.?!,;:])/g, "$1");
