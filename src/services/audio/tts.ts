/**
 * The browser's own voice — German voices ONLY.
 * Used as the last fallback (no recording, no TTS service). If the device has
 * no German voice we do NOT speak: an English voice reading German teaches
 * wrong pronunciation (roadmap goal 1).
 */
import { germanize } from "../../domain/germanSpeech";
import { isGermanBrowserVoice, pickGermanVoice, rankGermanVoice } from "../../domain/germanSpeech";

const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
let voices: SpeechSynthesisVoice[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (!synth) return;
  const all = synth.getVoices();
  if (all.length) loaded = true;
  voices = all.filter(isGermanBrowserVoice);
}
load();
if (synth) synth.addEventListener?.("voiceschanged", () => { load(); listeners.forEach((f) => f()); });

/** Chrome loads voices asynchronously: wait (max 1 s) for the list before deciding. */
function voicesReady(): Promise<void> {
  if (!synth || loaded) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(done, 1000);
    function done() { clearTimeout(t); listeners.delete(done); load(); resolve(); }
    listeners.add(done);
  });
}

export const tts = {
  supported: !!synth,
  /** German voices only, best first. */
  voices: () => [...voices].sort((a, b) => rankGermanVoice(b) - rankGermanVoice(a)),
  onVoicesChanged(f: () => void) { listeners.add(f); return () => listeners.delete(f); },
  /** The German voice to use, or null. Never a non-German voice. */
  pick(preferred: string): SpeechSynthesisVoice | null {
    return pickGermanVoice(voices, preferred);
  },
  async hasGermanVoice(preferred = ""): Promise<boolean> {
    await voicesReady();
    return !!this.pick(preferred);
  },
  /**
   * Speak with a German voice. Rejects when there is none (never falls back to
   * the browser's default voice). Resolves when speech ends (or after a safety timeout).
   */
  speak(text: string, opts: { rate: number; voice: string }): Promise<void> {
    const v = this.pick(opts.voice);
    if (!synth || !v) return Promise.reject(new Error("no German voice"));
    synth.cancel();
    return new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(germanize(text));
      u.voice = v;
      u.lang = v.lang;
      u.rate = opts.rate;
      let finished = false;
      const end = () => { if (finished) return; finished = true; clearTimeout(guard); resolve(); };
      // Some browsers never report the end of speech: finish anyway so playlists can't hang.
      const guard = setTimeout(end, (2000 + 150 * text.length) / Math.max(opts.rate, 0.3));
      u.onend = end;
      u.onerror = end;
      synth.speak(u);
    });
  },
  stop() { synth?.cancel(); },
  speaking: () => !!synth?.speaking,
};
