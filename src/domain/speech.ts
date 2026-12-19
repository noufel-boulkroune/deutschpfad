/**
 * Compares what the learner said (speech-recognition transcripts) with the
 * German target sentence, word by word.
 *
 * Umlauts are NOT folded here: saying "schon" for "schön" is a real
 * pronunciation mistake, so it is reported as "close", not "ok".
 */
import { LETTER_NAMES, numberToGerman } from "./german";

export type WordStatus = "ok" | "close" | "missed";

export interface WordResult {
  /** The target word as written (no punctuation). */
  word: string;
  status: WordStatus;
  /** What we heard in its place, if anything. */
  heard?: string;
  /** Detailed scoring only (Azure): word accuracy 0–100 and its weakest sound. */
  score?: number;
  weakSound?: string;
  weakScore?: number;
}

export interface SpeechResult {
  score: number;
  /** incomplete = the start was right but the learner stopped early (not a mistake). */
  verdict: "great" | "close" | "retry" | "incomplete";
  words: WordResult[];
  /** Words the learner said that are not in the sentence. */
  extra: string[];
  transcript: string;
  /** "azure" = detailed pronunciation scoring; otherwise the browser's recogniser. */
  source?: "browser" | "azure";
  scores?: { accuracy: number; fluency: number; completeness: number; pron: number };
}

const NAME_TO_LETTER: Record<string, string> = Object.fromEntries(
  Object.entries(LETTER_NAMES).map(([l, n]) => [n.toLowerCase(), l.toLowerCase()]),
);

/**
 * Can speech recognition fairly check this text?
 * No for single letters ("A", "ß"), spelled words ("K – A – R – I – M"),
 * letter lists ("A, B, C") and sound patterns ("ma – me – mi", "ei – ie – eu"):
 * recognisers turn these into random words, so learners who say them right
 * would be marked wrong. Those get "listen, repeat, record yourself" instead.
 */
export function canCheckSpeech(text: string): boolean {
  const words = targetWords(text);
  if (!words.length) return false;
  if (words.some((w) => w.length === 1 || w === "ß")) return false; // single letters, spelled names
  // Rows of sound patterns ("ma – me – mi", "ei – ie – eu"): every piece is a short syllable.
  // Real sentences that use a dash ("der Tisch – die Tische", "Bist du …? – Nein, …") stay checkable.
  const pieces = text.split(/\s[–—-]\s/);
  if (pieces.length > 1 && pieces.every((p) => targetWords(p).every((w) => w.length <= 3))) return false;
  return true;
}

/** Display words of a sentence (punctuation removed). */
export const targetWords = (s: string) =>
  s.replace(/[–—/…]/g, " ").split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);

function norm(w: string): string {
  const x = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (/^\d+$/.test(x)) return numberToGerman(Number(x));
  return x;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** 0..1 character similarity of two normalized words. */
export function similarity(a: string, b: string): number {
  if (!a && !b) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

const statusOf = (sim: number): WordStatus => (sim >= 0.999 ? "ok" : sim >= 0.6 ? "close" : "missed");
const credit = (s: WordStatus) => (s === "ok" ? 1 : s === "close" ? 0.5 : 0);

function heardTokens(transcript: string, lettersMode: boolean): string[] {
  let toks = transcript.split(/\s+/).map(norm).filter(Boolean);
  if (lettersMode) {
    toks = toks.flatMap((t) => (NAME_TO_LETTER[t] ? [NAME_TO_LETTER[t]] : t.length > 1 && /^\p{L}+$/u.test(t) ? [...t] : [t]));
  } else {
    // "8" → "acht", "21" → "einundzwanzig" (already in norm), also split "8:00"-like tokens
    toks = toks.flatMap((t) => (/^\d+$/.test(t) ? [numberToGerman(Number(t))] : [t]));
  }
  return toks;
}

/** Align one transcript against the target. */
function align(target: string[], heard: string[]): { words: WordResult[]; extra: string[]; score: number } {
  const T = target.map(norm), H = heard, m = T.length, n = H.length;
  // dp[i][j] = best credit for first i target words and first j heard words
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(-Infinity));
  const back: ([number, number, string] | null)[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
  dp[0][0] = 0;
  const EXTRA_PENALTY = 0.25;
  for (let i = 0; i <= m; i++) {
    for (let j = 0; j <= n; j++) {
      const cur = dp[i][j];
      if (cur === -Infinity) continue;
      const relax = (ni: number, nj: number, v: number, op: string) => {
        if (v > dp[ni][nj]) { dp[ni][nj] = v; back[ni][nj] = [i, j, op]; }
      };
      if (i < m) relax(i + 1, j, cur, "miss");
      if (j < n) relax(i, j + 1, cur - EXTRA_PENALTY, "extra");
      if (i < m && j < n) relax(i + 1, j + 1, cur + credit(statusOf(similarity(T[i], H[j]))), "sub");
      // compound split by the recogniser: "Kinder zimmer" for "Kinderzimmer"
      if (i < m && j + 1 < n) relax(i + 1, j + 2, cur + credit(statusOf(similarity(T[i], H[j] + H[j + 1]))) - 0.01, "join");
    }
  }
  const words: WordResult[] = [];
  const extra: string[] = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    const b = back[i][j];
    if (!b) break;
    const [pi, pj, op] = b;
    if (op === "miss") words.unshift({ word: target[pi], status: "missed" });
    else if (op === "extra") extra.unshift(H[pj]);
    else {
      const h = op === "join" ? H[pj] + H[pj + 1] : H[pj];
      const st = statusOf(similarity(T[pi], h));
      words.unshift({ word: target[pi], status: st, heard: op === "join" ? `${H[pj]} ${H[pj + 1]}` : H[pj] });
    }
    i = pi; j = pj;
  }
  const got = words.reduce((a, w) => a + credit(w.status), 0);
  const score = m ? Math.max(0, got / m) * (m / (m + extra.length * 0.5)) : 0;
  return { words, extra, score };
}

/**
 * Compare the best of several recogniser alternatives with the target.
 * Returns per-word feedback plus an overall verdict.
 */
export function compareSpeech(target: string, alternatives: string[]): SpeechResult {
  const tw = targetWords(target);
  const lettersMode = tw.length > 0 && tw.every((w) => /^\p{Lu}$/u.test(w) || w === "ß");
  const candidates = alternatives.filter((a) => a && a.trim());
  let best: (ReturnType<typeof align> & { transcript: string }) | null = null;
  for (const alt of candidates.length ? candidates : [""]) {
    const r = { ...align(tw, heardTokens(alt, lettersMode)), transcript: alt.trim() };
    if (!best || r.score > best.score) best = r;
  }
  const b = best!;
  // Strict on purpose: "great" only when every word was right.
  const allOk = b.words.length > 0 && b.words.every((w) => w.status === "ok") && b.extra.length <= 1;
  // Stopped early: everything said so far was right, only the end is missing.
  let said = b.words.length;
  while (said > 0 && b.words[said - 1].status === "missed" && !b.words[said - 1].heard) said--;
  const incomplete = said > 0 && said < b.words.length && b.words.slice(0, said).every((w) => w.status === "ok") && b.extra.length === 0;
  const verdict = allOk ? "great" : incomplete ? "incomplete" : b.score >= 0.55 ? "close" : "retry";
  return { ...b, verdict };
}
