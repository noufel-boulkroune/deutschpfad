/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(a: readonly T[], rnd: () => number = Math.random): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Indices 0..n-1 mixed so that NONE stays in its place (matching games: the answer is never the one beside it). */
export function derange(n: number, rnd: () => number = Math.random): number[] {
  const b = Array.from({ length: n }, (_, i) => i);
  // Sattolo's algorithm: one cycle, so no fixed point
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * i);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Shuffle, but never return the original order (for "order" exercises). */
export function shuffleNotIdentity(n: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  let s = shuffle(idx);
  if (n > 1 && s.every((v, i) => v === i)) s = s.reverse();
  return s;
}
