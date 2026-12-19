/**
 * "Listen → repeat" (shadowing): after each phrase plays, wait long enough for
 * a beginner to say it back. Pure, unit tested.
 */

/**
 * Pause after a phrase, in ms: the phrase's own length × 1.4 plus 0.8 s to start,
 * between 1.5 s and 9 s. Without a recording length we estimate 0.45 s per word.
 */
export function shadowPause(clipSec: number | undefined, words: number): number {
  const sec = clipSec && clipSec > 0 ? clipSec : 0.45 * Math.max(1, words);
  return Math.min(9000, Math.max(1500, Math.round((sec * 1.4 + 0.8) * 1000)));
}
