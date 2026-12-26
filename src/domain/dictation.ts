/**
 * Dictation grading (U3.2): gentle, per word. Pure, unit tested.
 * - case and punctuation don't matter;
 * - ae / oe / ue / ss count as ä / ö / ü / ß (keyboards without umlauts);
 * - one small typo inside a longer word (≥ 5 letters, ending right) is "close": accepted, with the right spelling shown.
 */
export type DictWord = { word: string; typed: string; status: "ok" | "close" | "wrong" | "missing" };
export interface DictResult { ok: boolean; words: DictWord[]; close: boolean }

const norm = (w: string) => w.toLowerCase().replace(/[.,!?;:„“"«»()…–-]/g, "").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
const tokens = (s: string) => s.split(/\s+/).map((w) => w.trim()).filter((w) => norm(w).length > 0);

/** Levenshtein distance, capped (we only need 0, 1 or "more"). */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

export function gradeDictation(typed: string, target: string): DictResult {
  const want = tokens(target), got = tokens(typed);
  const words: DictWord[] = want.map((word, i) => {
    const t = got[i];
    if (t == null) return { word, typed: "", status: "missing" };
    const a = norm(word), b = norm(t);
    if (a === b) return { word, typed: t, status: "ok" };
    // A slip inside a longer word (length as written: ü is one letter). Endings must be right: trinken ≠ trinke is grammar, not a typo.
    if (word.replace(/[^\p{L}]/gu, "").length >= 5 && distance(a, b) === 1 && a.slice(-2) === b.slice(-2)) return { word, typed: t, status: "close" };
    return { word, typed: t, status: "wrong" };
  });
  const extra = got.length > want.length;
  const ok = !extra && words.every((w) => w.status === "ok" || w.status === "close");
  return { ok, words, close: words.some((w) => w.status === "close") };
}

/** The umlaut keys shown under the input (phones and keyboards without them). */
export const UMLAUT_KEYS = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"] as const;
