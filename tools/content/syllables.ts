/**
 * Syllables for the MEET card ("Ta·sche", "Kühl·schrank"), from the German TeX hyphenation
 * patterns (1996 spelling, `hyphen` package — build time only, never in the app bundle).
 * Writes src/content/syllables.json: { "<German word>": "Ta·sche" } for every word with 2+ syllables.
 *   npm run syllables      (the content test fails when it is out of date)
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { hyphenateSync } = require("hyphen/de-1996/index.js") as { hyphenateSync: (w: string, o: { hyphenChar: string; minWordLength: number }) => string };

export const DOT = "·";

/**
 * Hyphenation never splits off one letter, but spoken syllables do. Fixes on top of the patterns:
 * a first single vowel before consonant + vowel (O·ma, A·bend, U·ni·ver·si·tät), the "i·e" ending of
 * Familie / Italien, and a few words the patterns split by meaning, not by sound.
 */
const OVERRIDES: Record<string, string> = { Pullover: "Pul·lo·ver", Abendessen: "A·bend·es·sen", Mittagessen: "Mit·tag·es·sen" };
const V = "aeiouäöüy";
function spoken(token: string, hyph: string): string {
  if (OVERRIDES[token]) return OVERRIDES[token];
  let s = hyph;
  const lo = token.toLowerCase();
  if (token.length >= 3 && V.includes(lo[0]) && !V.includes(lo[1]) && lo[1] !== "h" && V.includes(lo[2]) && !s.startsWith(token[0] + DOT)) s = token[0] + DOT + s.slice(1);
  // Fa·mi·li·e, I·ta·li·en — but not one-syllable "nie", "die", "Knie"
  s = s.replace(/([^aeiouäöü·])(ie)(n?)$/i, (m, c: string, _ie: string, n: string, at: number) => (/[lnr]/i.test(c) && /[aeiouäöü]/i.test(s.slice(0, at)) ? `${c}i${DOT}e${n}` : m));
  return s;
}
/** Each token of a German word/phrase split into spoken syllables; tokens without a split are left as they are. */
export const syllabify = (de: string) => de.split(" ").map((t) => spoken(t, hyphenateSync(t, { hyphenChar: DOT, minWordLength: 3 }))).join(" ");

/** Only single words (an article + noun counts as one word) that actually split. */
export function syllableTable(words: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const de of [...new Set(words)].sort((a, b) => a.localeCompare(b, "de"))) {
    if (/[.?!]$/.test(de)) continue;
    const s = syllabify(de);
    if (s.includes(DOT)) out[de] = s;
  }
  return out;
}

export const SYLLABLES_FILE = resolve(import.meta.dirname, "../../src/content/syllables.json");

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop()!)) {
  const { loadCourse } = await import("./load");
  const vocab = await import("../../src/content/levels/a1.1/vocabulary.json", { with: { type: "json" } });
  const words = loadCourse().flatMap((lv) => lv.lessons.flatMap((l) => l.lesson.words.map((w) => w.de)));
  for (const t of (vocab.default as { topics: { words: { de: string }[] }[] }).topics) for (const w of t.words) words.push(w.de);
  const table = syllableTable(words);
  writeFileSync(SYLLABLES_FILE, JSON.stringify(table, null, 1) + "\n");
  console.log(`syllables: ${Object.keys(table).length} words → src/content/syllables.json`);
}
