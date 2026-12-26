/**
 * Detailed pronunciation scoring (roadmap Phase 3): the learner's recording is
 * converted to 16 kHz mono WAV in the browser and scored by Azure (de-DE)
 * through our TTS Worker (POST /assess). Optional: only when the Worker offers
 * it AND the learner agreed (Settings → "Detailed pronunciation scoring").
 * Without it, the browser's speech check is used as before.
 */
import { create } from "zustand";
import { mockAssessment, type Assessment } from "../../domain/assessment";
import type { SpeechResult } from "../../domain/speech";
import { TTS_URL } from "../audio/providers";
import { encodeWav } from "../audio/wav";

/** `demo` = no Azure yet: scores come from mockAssessment and are labelled "Demo score". */
export const useAssess = create<{ available: boolean; demo: boolean }>(() => ({ available: false, demo: false }));

/** Demo scoring: build flag VITE_ASSESS_MOCK=1, or (dev only, for tests) localStorage "dp.assessMock" = "1". */
export const assessDemo = () => import.meta.env.VITE_ASSESS_MOCK === "1" || (import.meta.env.DEV && typeof localStorage !== "undefined" && localStorage.getItem("dp.assessMock") === "1");

/** Ask the Worker once whether it can score pronunciation (or switch on the labelled demo). */
export function initAssess(): void {
  if (assessDemo()) { useAssess.setState({ available: true, demo: true }); return; }
  if (!TTS_URL) return;
  fetch(`${TTS_URL}/health`).then((r) => r.json()).then((j: { assess?: boolean }) => useAssess.setState({ available: !!j.assess })).catch(() => {});
}

export const ASSESS_RATE = 16000;
export const ASSESS_MAX_SECONDS = 30;

/** Any recording (webm/ogg/…) → 16 kHz mono 16-bit WAV, at most 30 s. */
export async function toWav16k(blob: Blob): Promise<ArrayBuffer> {
  const bytes = await blob.arrayBuffer();
  const decoded = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
  const seconds = Math.min(decoded.duration, ASSESS_MAX_SECONDS);
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(seconds * ASSESS_RATE)), ASSESS_RATE);
  const src = ctx.createBufferSource();
  src.buffer = decoded;
  src.connect(ctx.destination);
  src.start();
  const out = await ctx.startRendering();
  return encodeWav(out.getChannelData(0), ASSESS_RATE);
}

/** Score a recording against the German sentence. Resolves null when scoring isn't possible. */
export async function assessPronunciation(blob: Blob, reference: string, timeoutMs = 8000, browser?: SpeechResult): Promise<Assessment | null> {
  if (useAssess.getState().demo) return browser ? mockAssessment(reference, browser) : null;
  if (!TTS_URL) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const wav = await toWav16k(blob);
    const res = await fetch(`${TTS_URL}/assess?text=${encodeURIComponent(reference)}`, {
      method: "POST", body: wav, headers: { "Content-Type": "audio/wav" }, signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { assessment?: Assessment | null };
    return j.assessment ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
