/** Quiz helpers for word cards. Pure, unit tested. */

/** Pick `n` distractor meanings from a pool, never the answer itself. */
export function distractors<T>(answer: T, pool: T[], n: number, same: (a: T, b: T) => boolean, rnd: () => number = Math.random): T[] {
  const rest = pool.filter((p) => !same(p, answer));
  const out: T[] = [];
  while (out.length < n && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]);
  return out;
}
