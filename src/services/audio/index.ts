/**
 * Audio service: plays German text with the best CORRECT German audio available.
 * Providers (src/services/audio/providers.ts), first that can play wins:
 *   recorded pack → TTS Worker (VITE_TTS_URL) → Claude voice (private, QA-gated) → German browser voice
 * If none can, onAudioFailure("unavailable") tells the learner — a non-German voice is never used.
 *
 * UI code only calls `audio.play(text, { slow })` (and playSequence/playAll/stop).
 */
import { create } from "zustand";
import { findClip, MALE_PREFIX, manifest } from "./manifest";
import { player, PlaybackCancelled } from "./player";
import { checkTtsText } from "../../domain/germanSpeech";
import { loadPack, PROVIDERS, providerById, stopClaudeTts, TTS_URL, ttsUrl, type PlayJob, type ProviderId } from "./providers";
import { tts } from "./tts";

interface PlayOptions {
  slow?: boolean;
  /** Dialogue speaker B: the male German recording when there is one (U5.1). */
  male?: boolean;
  /** Speed factor on top of the learner's setting (player bar 0.75×). Ignored for slow clips. */
  rate?: number;
  onEnd?: () => void;
}

/** Who is speaking right now (for "playing" highlights). */
export const useAudioState = create<{ playing: string | null }>(() => ({ playing: null }));

let settings = { rate: 0.9, voice: "" };
export const configureAudio = (s: { rate: number; voice: string }) => { settings = s; };
/** Called when no provider can play correct German, so the UI can tell the learner (a tap must never do "nothing"). */
let onFailure: (reason: "unavailable") => void = () => {};
export const onAudioFailure = (f: (reason: "unavailable") => void) => { onFailure = f; };

let token = 0;
/** Aborted by every stop()/new play(): cancels in-flight loading (packs, Claude voice) of the old job. */
let controller = new AbortController();
/** Delayed plays scheduled with audio.later(): all cancelled by audio.stop(). */
const timers = new Set<ReturnType<typeof setTimeout>>();

/** One playlist at a time (Play all, Listen → repeat). Any other play()/stop() cancels it. */
interface Sequence { cancel(): void }
let activeSeq: Sequence | null = null;
const cancelSequence = () => { const s = activeSeq; activeSeq = null; s?.cancel(); };

export interface SequenceItem {
  text: string;
  slow?: boolean;
  male?: boolean;
  rate?: number;
  /** Silence after this item, in ms (e.g. time for the learner to repeat). */
  gapAfterMs: number;
}

function done(t: number, onEnd?: () => void) {
  if (t !== token) return;
  useAudioState.setState({ playing: null });
  onEnd?.();
}

/** Stop whatever is sounding (does not touch the sequence bookkeeping). */
function halt() {
  token++;
  controller.abort();
  controller = new AbortController();
  player.stop();
  tts.stop();
  stopClaudeTts();
  useAudioState.setState({ playing: null });
}

const isCancel = (e: unknown) => e instanceof PlaybackCancelled || (e as DOMException)?.name === "AbortError";

/** Try the providers in order (or only `only`). Returns the provider that played, or null. */
async function runChain(job: PlayJob, only?: ProviderId): Promise<ProviderId | null> {
  const chain = only ? [providerById(only)] : PROVIDERS;
  for (const p of chain) {
    if (!job.isCurrent()) return null;
    const ok = await Promise.resolve(p.canPlay(job)).catch(() => false);
    if (!ok || !job.isCurrent()) continue;
    try {
      await p.play(job);
      return p.id;
    } catch (e) {
      if (isCancel(e) || !job.isCurrent()) return null; // a newer play()/stop() took over
      // this provider failed (network, blocked, missing pack): try the next one
    }
  }
  return null;
}

/** Resolves with the provider that played, null (nobody could), or "cancelled" (stopped / replaced). */
async function playOne(text: string, opts: PlayOptions = {}, only?: ProviderId): Promise<ProviderId | null | "cancelled"> {
  const qa = !!only;
  halt();
  const t = ++token;
  const clean = text.trim();
  if (!clean) return null;
  // Dev-only test hook (removed from production builds): e2e tests read what was played.
  if (import.meta.env.DEV) (globalThis as unknown as { __dpAudioLog?: { text: string; slow: boolean }[] }).__dpAudioLog?.push({ text: clean, slow: !!opts.slow });
  useAudioState.setState({ playing: clean });
  const job: PlayJob = { text: clean, slow: !!opts.slow, male: !!opts.male, rate: settings.rate * (opts.rate ?? 1), voice: settings.voice, isCurrent: () => t === token, qa, signal: controller.signal };
  const used = await runChain(job, only);
  if (import.meta.env.DEV) (globalThis as unknown as { __dpAudioUsed?: { text: string; provider: ProviderId | null }[] }).__dpAudioUsed?.push({ text: clean, provider: used });
  if (!used && t === token && !qa) onFailure("unavailable"); // the QA page shows "n/a" itself
  const cancelled = t !== token;
  done(t, opts.onEnd);
  return used ?? (cancelled ? "cancelled" : null);
}

export const audio = {
  /** True if this exact text has a natural recording. */
  hasRecording: (text: string) => !!findClip(text),

  async play(text: string, opts: PlayOptions = {}): Promise<void> {
    cancelSequence();
    await playOne(text, opts);
  },

  /** Dev QA page: play through ONE provider. Resolves with what played, null = that provider can't, "cancelled" = interrupted. */
  playWith(provider: ProviderId, text: string, slow = false): Promise<ProviderId | null | "cancelled"> {
    cancelSequence();
    return playOne(text, { slow }, provider);
  },

  /**
   * Play a list with a pause after each item. onItem(i, "play" | "gap") reports
   * progress; onCancel fires if anything else plays or stops audio meanwhile.
   * Returns a function that cancels the sequence.
   */
  playSequence(items: SequenceItem[], cb: { onItem?: (i: number, phase: "play" | "gap") => void; onDone?: () => void; onCancel?: () => void } = {}): () => void {
    cancelSequence();
    halt();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seq: Sequence = { cancel() { if (cancelled) return; cancelled = true; clearTimeout(timer); halt(); cb.onCancel?.(); } };
    activeSeq = seq;
    const run = (i: number) => {
      if (cancelled) return;
      if (i >= items.length) { cancelled = true; if (activeSeq === seq) activeSeq = null; cb.onDone?.(); return; } // its stop() must not stop later audio
      cb.onItem?.(i, "play");
      void playOne(items[i].text, {
        slow: items[i].slow,
        male: items[i].male,
        rate: items[i].rate,
        onEnd: () => {
          if (cancelled) return;
          cb.onItem?.(i, "gap");
          timer = setTimeout(() => run(i + 1), items[i].gapAfterMs);
        },
      });
    };
    run(0);
    return () => { if (activeSeq === seq) activeSeq = null; seq.cancel(); };
  },

  /** Seconds a recorded clip lasts at the current speed (undefined without a recording). */
  clipSeconds(text: string, slow = false, male = false, rate = 1): number | undefined {
    const c = (male && findClip(MALE_PREFIX + text.trim())) || findClip(text.trim());
    if (!c) return undefined;
    return slow ? c[4] : c[2] / ((settings.rate || 1) * rate);
  },

  /** Play several texts one after another (350 ms apart). onDone also fires if cancelled. Returns a stop function. */
  playAll(texts: string[], onDone?: () => void): () => void {
    return audio.playSequence(texts.map((text) => ({ text, gapAfterMs: 350 })), { onDone, onCancel: onDone });
  },

  /**
   * THE way to stop audio (Next / Continue / Got it / leaving a card, step or page):
   * cancels the playing clip, queued plays (sequences, Play all), delayed plays (audio.later),
   * in-flight loading, and browser / Claude speech.
   */
  stop() {
    for (const t of timers) clearTimeout(t);
    timers.clear();
    cancelSequence();
    halt();
  },

  /** Run `fn` after `ms` unless audio.stop() comes first (use for every delayed auto-play). Returns a cancel function. */
  later(ms: number, fn: () => void): () => void {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
    return () => { clearTimeout(t); timers.delete(t); };
  },

  /** What is going on right now (dev hook and tests). */
  state() {
    return { playing: useAudioState.getState().playing, sequence: !!activeSeq, pendingTimers: timers.size, sounding: player.isSounding() || tts.speaking() };
  },

  /**
   * Fetch clips for texts that have no recording from the TTS Worker, so they
   * play instantly and offline (the service worker caches /tts responses).
   * At most 30 texts, two at a time; skipped on data-saver connections.
   */
  preloadTexts(texts: string[]) {
    if (!TTS_URL || (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const todo = [...new Set(texts.map((x) => x.trim()))].filter((x) => !findClip(x) && checkTtsText(x).ok).slice(0, 30);
    const next = async (): Promise<void> => {
      const text = todo.shift();
      if (!text) return;
      await fetch(ttsUrl(text, false), { mode: "cors" }).catch(() => {});
      return next();
    };
    void next(); void next();
  },

  /** Start downloading a lesson's pack ahead of time. */
  preload(packId: string) {
    if (manifest.packs[packId]) loadPack(packId).catch(() => {});
  },
};

/**
 * Nothing keeps sounding in a hidden tab (phone locked, app switched, tab changed) or a page being left.
 * Registered once, here, so every screen gets it.
 */
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") audio.stop(); });
  window.addEventListener("pagehide", () => audio.stop());
}

export { tts };
export type { ProviderId } from "./providers";
export { PROVIDERS, TTS_URL, ttsUrl, CLAUDE_TTS_APPROVED } from "./providers";
