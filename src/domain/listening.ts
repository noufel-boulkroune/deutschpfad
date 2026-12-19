/**
 * Pure rules for listening to a learner (no browser APIs here; the recognizer
 * service in src/services/speech applies them).
 *
 * Why this exists: beginners read slowly and pause between words. Browsers end
 * speech recognition on their own (Chrome: after ~5–8 s of silence, Android:
 * after the first result), so the service restarts recognition and keeps what
 * was already heard. These functions merge the pieces, decide how long to
 * wait, and when to restart.
 */

export type ListenError = "not-supported" | "no-mic" | "no-speech" | "network" | "aborted";

/** One recogniser result: its alternatives (best first) and whether it is final. */
export interface ResultItem {
  alts: string[];
  isFinal: boolean;
}

/**
 * Everything heard so far.
 * prior  = chunks from earlier recognition sessions (before a restart)
 * finals = final chunks of the current session, indexed like the browser's results list
 * interim = text still being recognised
 */
export interface Transcript {
  prior: string[][];
  finals: string[][];
  interim: string;
}

export const emptyTranscript = (): Transcript => ({ prior: [], finals: [], interim: "" });

/** Apply a browser `result` event. Only results from `resultIndex` on can have changed. */
export function applyResults(s: Transcript, results: ResultItem[], resultIndex: number): Transcript {
  const finals = s.finals.slice();
  let interim = "";
  for (let k = Math.max(0, resultIndex); k < results.length; k++) {
    const r = results[k];
    const alts = r.alts.map((a) => a.trim()).filter(Boolean);
    if (r.isFinal) finals[k] = alts;
    else if (alts[0]) interim += " " + alts[0];
  }
  return { ...s, finals, interim: interim.trim() };
}

/** A recognition session ended (maybe to be restarted): keep everything heard, including unfinished text. */
export function endSession(s: Transcript): Transcript {
  const prior = [...s.prior, ...s.finals.filter((c) => c && c.length)];
  if (s.interim) prior.push([s.interim]);
  return { prior, finals: [], interim: "" };
}

const normWords = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

/**
 * Android Chrome repeats earlier speech in every new result ("hallo", "hallo ich heiße").
 * When a chunk starts with the previous chunk's words, it replaces it; an identical chunk is dropped.
 */
export function dedupeCumulative(chunks: string[][]): string[][] {
  const out: string[][] = [];
  for (const c of chunks) {
    if (!c.length) continue;
    const prev = out[out.length - 1];
    if (prev) {
      const a = normWords(prev[0]), b = normWords(c[0]);
      const startsWithPrev = a.length > 0 && a.length <= b.length && a.every((w, i) => w === b[i]);
      if (startsWithPrev) { out[out.length - 1] = c; continue; }
    }
    out.push(c);
  }
  return out;
}

/** All chunks heard so far (all sessions), de-duplicated. */
export const chunksOf = (s: Transcript): string[][] => dedupeCumulative([...s.prior, ...s.finals.filter((c) => c && c.length)]);

/** What to show live while the learner speaks. */
export function transcriptText(s: Transcript): string {
  return [...chunksOf(s).map((c) => c[0]), s.interim].join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Candidate transcripts for the comparer (best first): the top alternative of
 * every chunk, then variants swapping in one chunk's other alternatives.
 * Unfinished (interim) text is kept as a last chunk, so nothing said is lost.
 */
export function buildAlternatives(chunks: string[][], interim = "", max = 12): string[] {
  const all = interim.trim() ? [...chunks, [interim.trim()]] : chunks;
  const usable = all.filter((c) => c.length && c[0]);
  if (!usable.length) return [];
  const base = usable.map((c) => c[0]);
  const alts = [base.join(" ")];
  usable.forEach((c, k) => c.slice(1).forEach((alt) => { const v = base.slice(); v[k] = alt; alts.push(v.join(" ")); }));
  return [...new Set(alts.map((a) => a.replace(/\s+/g, " ").trim()))].slice(0, max);
}

/**
 * Patience, in milliseconds of silence before we stop listening.
 * - nothing heard yet: wait long (beginners need time to start)
 * - some words heard but fewer than the sentence has: wait for the rest
 * - all words heard: stop soon after the learner finishes
 */
/**
 * Two timing profiles (owner, 2026-12-19):
 * - reading: the German text is on screen (MEET card, phrases, speak exercises) — quicker.
 * - recall: the answer comes from memory (recall card, ladder stage 5) — generous.
 * START = wait for the first sound; SHORT_OF = pause while expected words are still missing;
 * DONE = pause after all expected words; max = BASE + PER_WORD × words, capped.
 */
export type ListenProfile = "reading" | "recall";
export interface ListenTiming {
  START_MS: number; PAUSE_SHORT_OF_MS: number; PAUSE_DONE_MS: number;
  MAX_BASE_MS: number; MAX_PER_WORD_MS: number; MAX_CAP_MS: number;
}
export const LISTEN_PROFILES: Record<ListenProfile, ListenTiming> = {
  reading: { START_MS: 6000, PAUSE_SHORT_OF_MS: 2500, PAUSE_DONE_MS: 1200, MAX_BASE_MS: 7000, MAX_PER_WORD_MS: 900, MAX_CAP_MS: 20000 },
  recall: { START_MS: 8000, PAUSE_SHORT_OF_MS: 4000, PAUSE_DONE_MS: 1600, MAX_BASE_MS: 9000, MAX_PER_WORD_MS: 1500, MAX_CAP_MS: 30000 },
};
/** The generous (recall) values, kept under their old name. */
export const LISTEN_TIMING = LISTEN_PROFILES.recall;

export function waitMs(s: { started: boolean; heardWords: number; expected: number }, profile: ListenProfile): number {
  const p = LISTEN_PROFILES[profile];
  if (!s.started) return p.START_MS;
  return s.heardWords >= s.expected ? p.PAUSE_DONE_MS : p.PAUSE_SHORT_OF_MS;
}

/** Hard cap on one listening turn; grows with the sentence. */
export const maxListenMs = (words: number, profile: ListenProfile) => {
  const p = LISTEN_PROFILES[profile];
  return Math.min(p.MAX_CAP_MS, p.MAX_BASE_MS + Math.max(1, words) * p.MAX_PER_WORD_MS);
};

export const countWords = (t: string) => normWords(t).length;

/** Browser error codes → what we tell the learner. */
export function mapListenError(code: string | null | undefined): ListenError {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
    case "audio-capture":
      return "no-mic";
    case "aborted":
      return "aborted";
    case "network":
      return "network";
    default:
      return "no-speech";
  }
}

export const MAX_RESTARTS = 8;

/**
 * Restart recognition when the BROWSER ended it (not us), for a harmless
 * reason (none, or "no-speech"), while there is still time left.
 */
export function shouldRestart(s: { ending: "stop" | "abort" | null; lastError: string | null; restarts: number; elapsedMs: number; maxMs: number }): boolean {
  if (s.ending) return false;
  if (s.lastError && s.lastError !== "no-speech") return false;
  return s.restarts < MAX_RESTARTS && s.elapsedMs < s.maxMs - 500;
}
