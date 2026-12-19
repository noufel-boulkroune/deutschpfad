/**
 * German-language helpers shared by the app and the audio generator.
 * Keep this file free of browser APIs.
 */

/**
 * How each letter is NAMED in German, written so a German voice reads it correctly.
 * A voice reading "A" alone may say "großes A" (capital A), so we never send bare letters.
 * Never a spelling a voice could read as a number: "Ix" was read as the Roman numeral IX
 * and came out as "neun" (2026-12-19) — X is "Iks". (R: "Err" and "Ärr" both come out exactly like
 * the pronoun "er" with the Edge voice; the owner checks it by ear on #/dev/audio-check.)
 */
export const LETTER_NAMES: Record<string, string> = {
  A: "Ah", B: "Beh", C: "Zeh", D: "Deh", E: "Eh", F: "Eff", G: "Geh", H: "Hah", I: "Ih",
  J: "Jott", K: "Kah", L: "Ell", M: "Emm", N: "Enn", O: "Oh", P: "Peh", Q: "Kuh", R: "Err",
  S: "Ess", T: "Teh", U: "Uh", V: "Fau", W: "Weh", X: "Iks", Y: "Ypsilon", Z: "Zett",
  Ä: "Äh", Ö: "Öh", Ü: "Üh", ß: "Eszett",
};

const STANDALONE_LETTER = /(?<![\p{L}\p{N}\-'’])([A-ZÄÖÜß])(?![\p{L}\p{N}\-'’])/gu;

/** A lone syllable or a syllable row ("mo", "ma – me – mi – mo – mu"): lower-case pieces of 1–3 letters. */
const SYLLABLE_ROW = /^[a-zäöü]{1,3}(\s*[–—]\s*[a-zäöü]{1,3})*$/;
const OPEN_SYLLABLE = /^[b-df-hj-np-tv-zß]+[aeiouäöü]$/;

/**
 * Voices misread lone syllables: "mo" came out as "Montag" (the abbreviation Mo.) and "we" as
 * "wie" (2026-12-19). Spelled with a lengthening h ("moh", "weh") they are read as the syllable.
 * Only for syllable items and rows — words in sentences are never changed.
 */
export function syllableSpelling(text: string): string {
  const t = text.trim();
  if (!SYLLABLE_ROW.test(t)) return text;
  return t.replace(/[a-zäöü]+/g, (s) => (OPEN_SYLLABLE.test(s) ? s + "h" : s));
}

/**
 * The exact text sent to the German voice for a piece of displayed text.
 * - Stand-alone capital letters become their German names ("W" → "Weh").
 * - Dashes, slashes and ellipses become short pauses.
 */
export function spokenForm(text: string): string {
  return syllableSpelling(text)
    .replace(STANDALONE_LETTER, (_, l: string) => LETTER_NAMES[l] ?? l)
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/…/g, "")
    .replace(/\s*→\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if a string has German (Latin) letters and no Arabic script. */
export const isGermanText = (s: string) => /\p{Script=Latin}/u.test(s) && !/[؀-ۿ]/.test(s);

const UNITS = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const TENS = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];

/** 0..9999 as a German word (used to compare spoken numbers). */
export function numberToGerman(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return UNITS[n];
  if (n < 100) {
    const u = n % 10, t = Math.floor(n / 10);
    return (u ? (u === 1 ? "ein" : UNITS[u]) + "und" : "") + TENS[t];
  }
  if (n < 1000) {
    const h = Math.floor(n / 100), r = n % 100;
    return (h === 1 ? "ein" : UNITS[h]) + "hundert" + (r ? numberToGerman(r) : "");
  }
  const k = Math.floor(n / 1000), r = n % 1000;
  return (k === 1 ? "ein" : UNITS[k]) + "tausend" + (r ? numberToGerman(r) : "");
}
