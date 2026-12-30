/**
 * German sound helpers for the MEET card and the BUILD exercise. Pure, unit tested.
 * - soundSpans: the word split into pieces, tricky sounds marked (W, V, ei, ie, eu/äu, ü, ö, ä,
 *   ch (ach / ich), -ig, sch, sp/st at the start, z/tz, ß, j, chs)
 * - soundTip: the one sound worth a tip for this word
 * - buildTiles: tiles for "build the German" (article and first letter given)
 * - similarDistractors: wrong German options that look alike
 */
export type SoundId = "w" | "v" | "ei" | "ie" | "eu" | "ue" | "oe" | "ae" | "ch_ich" | "ch_ach" | "ig" | "sch" | "sp" | "st" | "z" | "ss" | "j" | "chs";
export interface Span { text: string; sound?: SoundId }

const isLetter = (c: string | undefined) => !!c && /\p{L}/u.test(c);
/** Loanwords where V is a real [v] (not F): no "V sounds like F" tip there. */
const V_AS_V = /(novem|pullov|univers|video|vase|vanill|klavier|vokal|visum|verb\b|villa|vulkan|privat|silvest|kurve|vegan|vegetar|interview|oliv|nerv|evangel|aktiv|motiv|adjektiv|sklav|revol|krawatt|lava|vitamin|vision|vers\b|evaluat|servie|reserv|konserv|november)/;
const BACK_VOWEL = /(a|o|u|au)$/;

/** The tricky sound starting at position i of the (lower-case) word, and its length. */
function soundAt(lo: string, i: number, word: string): [SoundId, number] | null {
  const start = !isLetter(lo[i - 1]);
  const end = (n: number) => !isLetter(lo[i + n]);
  const two = lo.slice(i, i + 2), three = lo.slice(i, i + 3);
  if (three === "sch") return ["sch", 3];
  if (three === "chs") return ["chs", 3];
  if (two === "ch") {
    if (start) return null; // Chef, China, Computer-words: not the German ch
    return [BACK_VOWEL.test(lo.slice(0, i)) ? "ch_ach" : "ch_ich", 2];
  }
  if (two === "ig" && end(2) && !start) return ["ig", 2];
  if (start && (two === "sp" || two === "st")) return [two === "sp" ? "sp" : "st", 2];
  if (two === "äu" || two === "eu") return ["eu", 2];
  if (two === "ei") return ["ei", 2];
  if (two === "ie") {
    // Familie, Italien, Ferien: "i-e", not a long "ee"
    if (/^(italien|tunesien|spanien|famili|ferien|lilie)/.test(word)) return null;
    const rest = lo.slice(i + 2);
    if (/^n?$/.test(rest.match(/^\p{L}*/u)![0]) && /[lnr]$/.test(lo.slice(0, i)) && i > 2) return null;
    if (lo[i + 2] === "u") return null; // Ingenieur, Friseur-like French "ieu": not a long ie
    return ["ie", 2];
  }
  if (two === "tz") return ["z", 2];
  const c = lo[i];
  if (c === "w") return ["w", 1];
  if (c === "v") return V_AS_V.test(word) ? null : ["v", 1];
  if (c === "z") return ["z", 1];
  if (c === "ß") return ["ss", 1];
  if (c === "j") return ["j", 1];
  if (c === "ü") return ["ue", 1];
  if (c === "ö") return ["oe", 1];
  if (c === "ä") return ["ae", 1];
  return null;
}

/** The whole word (letters) around position i. */
function wordAt(lo: string, i: number): string {
  let a = i, b = i;
  while (a > 0 && isLetter(lo[a - 1])) a--;
  while (b < lo.length && isLetter(lo[b])) b++;
  return lo.slice(a, b);
}

export function soundSpans(de: string): Span[] {
  const lo = de.toLowerCase();
  const out: Span[] = [];
  let plain = "";
  for (let i = 0; i < de.length; ) {
    const hit = isLetter(lo[i]) ? soundAt(lo, i, wordAt(lo, i)) : null;
    if (!hit) { plain += de[i]; i++; continue; }
    if (plain) { out.push({ text: plain }); plain = ""; }
    out.push({ text: de.slice(i, i + hit[1]), sound: hit[0] });
    i += hit[1];
  }
  if (plain) out.push({ text: plain });
  return out;
}

/** Most useful first (the owner's hardest sounds lead: W/V, ei/ie). */
const PRIORITY: SoundId[] = ["w", "v", "ei", "ie", "eu", "ue", "oe", "ae", "ch_ich", "ch_ach", "ig", "sch", "sp", "st", "z", "ss", "j", "chs"];
const ARTICLE = /^(der|die|das)\s+/i;

/** The one tip for a word (its head word: "die Farbe" → Farbe), or null. */
export function soundTip(de: string): SoundId | null {
  const found = new Set(soundSpans(de.replace(ARTICLE, "")).flatMap((s) => (s.sound ? [s.sound] : [])));
  return PRIORITY.find((p) => found.has(p)) ?? null;
}

export interface BuildPlan {
  /** What the finished build must read (first form of "A / B", no punctuation-only pieces). */
  target: string;
  /** Shown, not built: the article and the first letter ("das " + "B"). */
  given: string;
  /** What the learner must build, after `given`. */
  rest: string;
  /** Shuffled tiles (letters, syllable chunks for long words, words for phrases). */
  tiles: string[];
  /** Tiles join with a space (phrases) or nothing (words). */
  joiner: "" | " ";
}

function shuffled<T>(a: T[], rnd: () => number): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  // never already solved
  if (b.length > 1 && b.every((x, k) => x === a[k])) [b[0], b[b.length - 1]] = [b[b.length - 1], b[0]];
  return b;
}

/** Long words (> LONG letters to build) use syllable chunks instead of single letters. */
export const LONG = 7;

/**
 * BUILD IT tiles. Words: article + first letter given, the rest as letters (or syllable chunks for
 * long words, from `syllables` like "Kühl·schrank"). Phrases: words as tiles, first word given.
 */
export function buildTiles(de: string, opts: { syllables?: string; rnd?: () => number } = {}): BuildPlan {
  const rnd = opts.rnd ?? Math.random;
  // "der Lehrer / die Lehrerin", "kein / keine": build the first form only
  const first = de.split(" / ")[0].trim();
  // punctuation-only pieces ("–", "/") are never tiles
  const words = first.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const target = words.join(" ");
  const article = ARTICLE.test(target) ? target.match(ARTICLE)![0] : "";
  const realWords = target.slice(article.length).split(" ");
  if (realWords.length >= 3) {
    return { target, given: words[0] + " ", rest: words.slice(1).join(" "), tiles: shuffled(words.slice(1), rnd), joiner: " " };
  }
  // one word (with its article), or two words ("Musik hören"): build the last word letter by letter
  const last = realWords[realWords.length - 1];
  const before = target.slice(0, target.length - last.length);
  const given = before + last[0];
  const rest = last.slice(1);
  if (rest.length <= LONG) return { target, given, rest, tiles: shuffled([...rest], rnd), joiner: "" };
  // long words: syllable chunks — drop the given first letter; long syllables split after their leading consonants ("schr" + "ank")
  const sylOfLast = opts.syllables ? opts.syllables.split(" / ")[0].trim().split(" ").pop()! : last;
  const syl = sylOfLast.replace(/[^\p{L}·-]/gu, "").split("·");
  if (syl.join("") !== last) return { target, given, rest, tiles: shuffled([...rest], rnd), joiner: "" };
  syl[0] = syl[0].slice(1);
  const split = (x: string) => {
    const onset = x.match(/^[^aeiouäöüy]+/i)?.[0] ?? "";
    return x.length > 4 && onset && onset.length < x.length ? [onset, x.slice(onset.length)] : [x];
  };
  return { target, given, rest, tiles: shuffled(syl.filter(Boolean).flatMap(split), rnd), joiner: "" };
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}
const head = (s: string) => s.replace(ARTICLE, "").toLowerCase();

/** Wrong German options that look like the answer (closest spelling first). Pool order breaks ties. */
export function similarDistractors(answer: string, pool: readonly string[], n = 3): string[] {
  const a = head(answer);
  return [...new Set(pool)]
    .filter((p) => p !== answer && head(p) !== a)
    .map((p, k) => ({ p, k, d: distance(a, head(p)) / Math.max(a.length, head(p).length) }))
    .sort((x, y) => x.d - y.d || x.k - y.k)
    .slice(0, n)
    .map((x) => x.p);
}
