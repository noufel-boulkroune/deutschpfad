/**
 * Minutes on learning pages outside the Continue path (lesson pages, Speak, tests), so
 * "minutes studied" isn't 0 after studying there. Continue / practice blocks time themselves.
 * Pure, unit tested.
 */
// not "listen": the audio heard there is already logged as `listened`, and the daily goal adds both
const TIMED = ["lesson", "session", "speak", "talk", "test", "quick", "handsfree"];
/** One stretch counts at most this much (a tab left open isn't studying). */
export const MAX_STRETCH_S = 600;
export const MIN_STRETCH_S = 5;

export const isTimedPage = (pathname: string) => TIMED.includes(pathname.split("/")[1] ?? "");

export function stretchSeconds(startMs: number, endMs: number): number {
  const s = Math.round((endMs - startMs) / 1000);
  return s < MIN_STRETCH_S ? 0 : Math.min(MAX_STRETCH_S, s);
}
