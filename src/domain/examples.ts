/**
 * An example sentence for the MEET card: a lesson phrase that uses the word.
 * Reuses phrases that already have recorded audio. Pure, unit tested.
 */
const ARTICLE = /^(der|die|das)\s+/i;
const tokens = (s: string) => s.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);

/** A real sentence, not a letter or syllable row ("A, B, C", "wa – we – wi", "K – A – R – I – M"). */
export function isRealSentence(p: string): boolean {
  const pieces = p.split(/[–—,:]/).map((x) => x.replace(/[.?!…\s]/g, ""));
  return pieces.filter((x) => x.length > 0 && x.length <= 2).length < 3;
}

/** The word to look for: the noun without its article ("das Bett" → "Bett"). */
export const headWord = (de: string) => de.replace(ARTICLE, "").trim();

/**
 * First the same lesson/topic, then everything else; the shortest matching phrase wins.
 * Nouns match case-sensitively (Bett ≠ bett); other words ignore case. Multi-word entries are skipped.
 */
export function exampleFor(de: string, sameGroup: readonly string[], others: readonly string[] = []): string | null {
  const word = headWord(de);
  if (word.length < 2 || /\s/.test(word) || /[.?!]$/.test(de)) return null; // no examples for letters or phrases
  const noun = ARTICLE.test(de);
  const has = (p: string) => p !== de && isRealSentence(p) && tokens(p).some((t) => (noun ? t === word : t.toLowerCase() === word.toLowerCase()));
  for (const pool of [sameGroup, others]) {
    const hits = pool.filter(has).sort((a, b) => a.length - b.length);
    if (hits.length) return hits[0];
  }
  return null;
}
