/**
 * Speech recognition in German, patient with beginners.
 * Returns the recogniser's alternatives so src/domain/speech.ts can compare
 * them with the target sentence.
 *
 * Browser: Web Speech API (Chrome, Edge, Safari). Inside Claude: dictation.
 *
 * The browser may end recognition by itself (Chrome after ~5–8 s of silence,
 * Android after the first result). We don't let that cut the learner off: the
 * session restarts and keeps what was heard, until OUR patience rules
 * (src/domain/listening.ts) decide the learner has finished — or they tap stop.
 */
import {
  applyResults, buildAlternatives, chunksOf, countWords, emptyTranscript, endSession, mapListenError,
  maxListenMs, shouldRestart, transcriptText, waitMs, type ListenError, type ListenProfile, type ResultItem,
} from "../../domain/listening";
import { compareSpeech } from "../../domain/speech";
import { getDictation, inClaude } from "../claude/runtime";

export type { ListenError } from "../../domain/listening";
export { LISTEN_PROFILES, LISTEN_TIMING, maxListenMs, type ListenProfile } from "../../domain/listening";

type SRResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
type SR = {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: { results: SRResultList; resultIndex?: number }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
type SRCtor = new () => SR;

const Ctor = (): SRCtor | undefined =>
  typeof window !== "undefined"
    ? ((window as unknown as { SpeechRecognition?: SRCtor }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition)
    : undefined;

export interface ListenHandle {
  result: Promise<string[]>;
  /** Learner is done: finish and compare what was heard. */
  stop(): void;
  /** Throw everything away (leaving the screen, new sentence). Rejects with "aborted". */
  abort(): void;
}

export const recognitionSupported = () => inClaude() || !!Ctor();

export interface ListenOptions {
  onPartial?: (t: string) => void;
  /** How many words the learner is expected to say: the mic waits until they're all said. */
  expectedWords?: number;
  /** "reading" (German text on screen, default) or "recall" (from memory: more patience). */
  profile?: ListenProfile;
  /** The sentence to say: the mic closes as soon as all of it was heard. */
  target?: string;
  /** The learner started it and only the learner stops it (no pause rules), up to MANUAL_MAX_MS. */
  manual?: boolean;
}

/** A forgotten open microphone still closes. */
export const MANUAL_MAX_MS = 60_000;

const toItems = (results: SRResultList): ResultItem[] =>
  Array.from({ length: results.length }, (_, k) => {
    const r = results[k];
    return { alts: Array.from({ length: r.length }, (_, j) => r[j].transcript), isFinal: r.isFinal !== false };
  });

/** Only one microphone turn at a time: starting a new one aborts the previous one. */
let active: ListenHandle | null = null;

/** Listen until the learner has finished. Resolves with alternatives, best first. */
export function listenGerman(opts: ListenOptions = {}): ListenHandle {
  active?.abort();
  const h = startListening(opts);
  active = h;
  const clear = () => { if (active === h) active = null; };
  h.result.then(clear, clear);
  return h;
}

/** Every word of the target was heard: no need to wait for a pause. */
const saidIt = (target: string | undefined, heard: string) => {
  if (!target || countWords(heard) < countWords(target)) return false; // a free word (a name) may still be coming
  return compareSpeech(target, [heard]).words.every((w) => w.status === "ok");
};

function startListening(opts: ListenOptions): ListenHandle {
  const expected = Math.max(1, opts.expectedWords ?? 4);
  const profile: ListenProfile = opts.profile ?? "reading";
  if (inClaude()) return listenWithDictation(opts, expected, profile);
  const Rec = Ctor();
  if (!Rec) {
    const result = Promise.reject<string[]>("not-supported" satisfies ListenError);
    result.catch(() => {});
    return { result, stop() {}, abort() {} };
  }

  const t0 = Date.now();
  const maxMs = opts.manual ? MANUAL_MAX_MS : maxListenMs(expected, profile);
  let transcript = emptyTranscript();
  let ending: "stop" | "abort" | null = null;
  let lastError: string | null = null;
  let restarts = 0;
  let started = false;
  let heardWords = 0;
  let settled = false;
  let rec: SR | null = null;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let safety: ReturnType<typeof setTimeout> | undefined;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let resolve!: (v: string[]) => void;
  let reject!: (e: ListenError) => void;
  const result = new Promise<string[]>((res, rej) => { resolve = res; reject = rej; });
  result.catch(() => {});

  const clearAll = () => { clearTimeout(silence); clearTimeout(safety); clearTimeout(restartTimer); clearTimeout(hard); };

  /** The one place the turn ends. */
  const settle = () => {
    if (settled) return;
    settled = true;
    clearAll();
    if (ending === "abort") return reject("aborted");
    transcript = endSession(transcript);
    const alts = buildAlternatives(chunksOf(transcript));
    if (alts.length) resolve(alts);
    else reject(lastError && lastError !== "no-speech" ? mapListenError(lastError) : "no-speech");
  };

  /** We decide to end (patience ran out, learner tapped, or abort). */
  const finish = (how: "stop" | "abort") => {
    if (ending || settled) return;
    ending = how;
    clearTimeout(silence);
    clearTimeout(restartTimer);
    try { if (how === "abort") rec?.abort(); else rec?.stop(); } catch { /* already ended */ }
    if (!rec) { settle(); return; }
    safety = setTimeout(settle, 1500); // if the browser never fires onend
  };

  const armSilence = () => {
    clearTimeout(silence);
    if (opts.manual) return;
    silence = setTimeout(() => finish("stop"), waitMs({ started, heardWords, expected }, profile));
  };

  const startSession = () => {
    const r = new Rec();
    rec = r;
    r.lang = "de-DE";
    r.interimResults = true; // to notice the learner is still talking
    r.maxAlternatives = 5;
    r.continuous = true;     // keep listening through pauses between words
    r.onresult = (e) => {
      if (rec !== r || settled) return;
      transcript = applyResults(transcript, toItems(e.results), e.resultIndex ?? 0);
      const text = transcriptText(transcript);
      if (text) { started = true; heardWords = Math.max(heardWords, countWords(text)); }
      opts.onPartial?.(text);
      if (!opts.manual && saidIt(opts.target, text)) finish("stop");
      else if (!ending) armSilence();
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      lastError = e.error;
    };
    r.onend = () => {
      if (rec !== r || settled) return;
      transcript = endSession(transcript);
      if (shouldRestart({ ending, lastError, restarts: opts.manual ? 0 : restarts, elapsedMs: Date.now() - t0, maxMs })) {
        restarts++;
        lastError = null;
        rec = null;
        restartTimer = setTimeout(() => { if (!ending && !settled) startSession(); else settle(); }, 150);
        return;
      }
      settle();
    };
    try {
      r.start();
    } catch {
      lastError = lastError ?? "audio-capture";
      rec = null;
      settle();
    }
  };

  const hard = setTimeout(() => finish("stop"), maxMs);
  armSilence();
  startSession();
  return { result, stop: () => finish("stop"), abort: () => finish("abort") };
}

function listenWithDictation(opts: ListenOptions, expected: number, profile: ListenProfile): ListenHandle {
  let ending: "stop" | "abort" | null = null;
  let stopFn: (() => void) | null = null;
  const result = (async () => {
    const d = await getDictation();
    if (ending === "abort") throw "aborted" satisfies ListenError; // left before dictation loaded
    if (!d) throw "not-supported" satisfies ListenError;
    return await new Promise<string[]>((resolve, reject) => {
      let heard = "";
      let started = false;
      let settled = false;
      const offs: unknown[] = [];
      let silence: ReturnType<typeof setTimeout> | undefined;
      const unsubscribe = () => offs.forEach((f) => typeof f === "function" && f());
      const settle = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(silence); clearTimeout(hard);
        unsubscribe();
        fn();
      };
      stopFn = () => void d.stop().catch(() => {});
      const arm = () => {
        clearTimeout(silence);
        silence = setTimeout(() => stopFn?.(), waitMs({ started, heardWords: countWords(heard), expected }, profile));
      };
      const hard = setTimeout(() => stopFn?.(), maxListenMs(expected, profile));
      const activity = (t: string) => { if (t.trim()) started = true; opts.onPartial?.(t.trim()); arm(); if (saidIt(opts.target, t.trim())) stopFn?.(); };
      offs.push(d.onPartial(({ text }) => activity(heard + " " + text)));
      offs.push(d.onFinal(({ text }) => { heard += " " + text; activity(heard); }));
      offs.push(d.onState(({ state }) => {
        if (state !== "idle") return;
        settle(() => {
          if (ending === "abort") reject("aborted" satisfies ListenError);
          else if (heard.trim()) resolve([heard.trim()]);
          else reject("no-speech" satisfies ListenError);
        });
      }));
      arm();
      d.start().catch(() => settle(() => reject("no-mic" satisfies ListenError)));
      if (ending) stopFn(); // stop was asked while dictation was loading
    });
  })();
  result.catch(() => {});
  const finish = (how: "stop" | "abort") => { if (ending) return; ending = how; stopFn?.(); };
  return { result, stop: () => finish("stop"), abort: () => finish("abort") };
}
