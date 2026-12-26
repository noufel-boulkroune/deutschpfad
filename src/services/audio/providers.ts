/**
 * Audio providers, tried in this order — the first one that can play CORRECT
 * German for a text wins (roadmap decision A):
 *   1. pack     recorded neural clips (public/audio, offline)
 *   2. worker   our TTS Worker (neural German voice, SSML xml:lang="de-DE"), only if VITE_TTS_URL is set
 *   3. claude   Claude's voice — private Claude-hosted copy only, and only after it passed the German QA (off)
 *   4. browser  the device's voice, German voices only
 * If none can, the learner sees "German audio unavailable" — we never play a non-German voice.
 */
import { checkTtsText, germanize } from "../../domain/germanSpeech";
import { inClaude } from "../claude/runtime";
import { findClip, MALE_PREFIX, manifest, type Clip } from "./manifest";
import { player } from "./player";
import { tts } from "./tts";
import { sliceToWav } from "./wav";

export type ProviderId = "pack" | "worker" | "claude" | "browser";

export interface PlayJob {
  text: string;
  slow: boolean;
  /** Normal playback speed from Settings (0.6–1.2). */
  rate: number;
  /** Preferred browser voice name (German only). */
  voice: string;
  /** False once a newer play()/stop() happened. */
  isCurrent: () => boolean;
  /** Played from the German QA page: lets a not-yet-approved provider be tried and listened to. */
  qa?: boolean;
  /** Aborted by audio.stop() / a newer play(): stop loading, never start late. */
  signal?: AbortSignal;
  /** Dialogue speaker B (U5.1): use the male German recording ("m:" clip) when there is one. */
  male?: boolean;
}

/** The recorded clip for a job: the male version for speaker B if recorded, else the normal one. */
export const clipKey = (job: Pick<PlayJob, "text" | "male">) => (job.male && findClip(MALE_PREFIX + job.text) ? MALE_PREFIX + job.text : job.text);

/** Wait for `p`, but give up (AbortError) as soon as the job is stopped. */
export function abortable<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new DOMException("stopped", "AbortError"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("stopped", "AbortError"));
    signal.addEventListener("abort", onAbort, { once: true });
    p.then((v) => { signal.removeEventListener("abort", onAbort); resolve(v); }, (e) => { signal.removeEventListener("abort", onAbort); reject(e); });
  });
}

export interface AudioProvider {
  id: ProviderId;
  /** Can this provider play correct German for this text here and now? */
  canPlay(job: PlayJob): boolean | Promise<boolean>;
  /** Play to the end. Rejects on failure (the chain then tries the next provider). */
  play(job: PlayJob): Promise<void>;
}

/* ── 1. recorded packs ── */
const base = import.meta.env.BASE_URL;
const packs = new Map<string, Promise<AudioBuffer>>();
const clipUrls = new Map<string, string>();

export function loadPack(pack: string): Promise<AudioBuffer> {
  let p = packs.get(pack);
  if (!p) {
    const file = manifest.packs[pack];
    // Offline context: decoding needs no user gesture and opens no audio device.
    const ctx = new OfflineAudioContext(1, 1, 24000);
    p = fetch(base + "audio/" + file)
      .then((r) => { if (!r.ok) throw new Error(`audio pack ${file}: ${r.status}`); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b));
    p.catch(() => packs.delete(pack));
    packs.set(pack, p);
  }
  return p;
}

async function clipUrl(text: string, clip: Clip, slow: boolean): Promise<string> {
  const key = (slow ? "s:" : "n:") + text;
  const hit = clipUrls.get(key);
  if (hit) return hit;
  const buf = await loadPack(clip[0]);
  const [, start, dur, sStart, sDur] = clip;
  const url = URL.createObjectURL(sliceToWav(buf, slow ? sStart : start, slow ? sDur : dur));
  clipUrls.set(key, url);
  return url;
}

const packProvider: AudioProvider = {
  id: "pack",
  canPlay: (job) => player.available && !!findClip(clipKey(job)),
  async play(job) {
    // the pack may still be downloading/decoding: stop waiting the moment the learner moves on
    const key = clipKey(job);
    const url = await abortable(clipUrl(key, findClip(key)!, job.slow), job.signal);
    if (!job.isCurrent()) return;
    await player.play(url, job.slow ? 1 : job.rate);
  },
};

/* ── 2. TTS Worker ── */
/** Base URL of the TTS Worker (no trailing slash), from VITE_TTS_URL. Empty = not configured. */
export const TTS_URL = String(import.meta.env.VITE_TTS_URL ?? "").replace(/\/+$/, "");

/** The URL of a German clip from the Worker (also used to pre-cache clips). */
export const ttsUrl = (text: string, slow: boolean) =>
  `${TTS_URL}/tts?text=${encodeURIComponent(text.trim())}&rate=${slow ? "slow" : "normal"}`;

const workerProvider: AudioProvider = {
  id: "worker",
  canPlay: (job) => !!TTS_URL && player.available && checkTtsText(job.text).ok,
  play: (job) => player.play(ttsUrl(job.text, job.slow), job.slow ? 1 : job.rate),
};

/* ── 3. Claude voice (private copy) ── */
/**
 * Off until the owner has listened to it on the German QA page (#/dev/audio-check)
 * and confirmed there is no English accent (roadmap step 2.5). The private
 * Claude-hosted copy must declare `capabilities: {tts: {}}` when published.
 */
export const CLAUDE_TTS_APPROVED = false;

interface ClaudeTts {
  speak(text: string, o?: { language?: string; rate?: number }): Promise<void>;
  stop(): void;
  languages?: () => Promise<string[]>;
}
let claudeTts: Promise<ClaudeTts | null> | null = null;
const getClaudeTts = () =>
  (claudeTts ??= inClaude() ? window.claude!.use("tts").then((x) => (x as ClaudeTts | null) ?? null).catch(() => null) : Promise.resolve(null));
export const stopClaudeTts = () => { void claudeTts?.then((t) => t?.stop()).catch(() => {}); };

/** Only when the platform says it can read German explicitly (never let it guess the language). */
async function claudeSpeaksGerman(): Promise<ClaudeTts | null> {
  const t = await getClaudeTts();
  if (!t) return null;
  const langs = await t.languages?.().catch(() => undefined);
  return langs?.some((l) => /^de(-|$)/i.test(l)) ? t : null;
}

const claudeProvider: AudioProvider = {
  id: "claude",
  canPlay: async (job) => (CLAUDE_TTS_APPROVED || !!job.qa) && checkTtsText(job.text).ok && !!(await claudeSpeaksGerman()),
  async play(job) {
    const t = await abortable(claudeSpeaksGerman(), job.signal);
    if (!t) throw new Error("Claude voice unavailable");
    if (!job.isCurrent()) return;
    await abortable(t.speak(germanize(job.text), { language: "de-DE", rate: job.slow ? 0.7 : Math.min(1.5, Math.max(0.7, job.rate)) }), job.signal);
  },
};

/* ── 4. browser voice, German only ── */
const browserProvider: AudioProvider = {
  id: "browser",
  canPlay: (job) => tts.supported && tts.hasGermanVoice(job.voice),
  play: (job) => (job.isCurrent() ? tts.speak(job.text, { rate: job.slow ? 0.6 : job.rate, voice: job.voice }) : Promise.resolve()),
};

export const PROVIDERS: AudioProvider[] = [packProvider, workerProvider, claudeProvider, browserProvider];
export const providerById = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)!;
