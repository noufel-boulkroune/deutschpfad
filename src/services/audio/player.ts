/**
 * The one shared <audio> element. Mobile Safari only lets an element play
 * without a fresh tap once it has played inside a tap, so we "unlock" it on the
 * first touch/click/key with a tiny silent clip. Clips are decoded/fetched
 * asynchronously, so later play() calls are no longer inside the tap.
 */
const el: HTMLAudioElement | null = typeof Audio !== "undefined" ? new Audio() : null;
const SILENCE_B64 = "UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=="; // 50 ms of silence
/**
 * A blob: URL, not data: — the public build's CSP allows media from 'self', blob: and https: only
 * (a data: clip was blocked there, so the iPhone audio unlock never ran on the live site).
 */
const SILENCE = typeof URL !== "undefined" && typeof Blob !== "undefined" && typeof atob !== "undefined"
  ? URL.createObjectURL(new Blob([Uint8Array.from(atob(SILENCE_B64), (c) => c.charCodeAt(0))], { type: "audio/wav" }))
  : "";
if (el) {
  el.preservesPitch = true;
  // CORS mode: Worker clips are real (non-opaque) responses, so the service worker can
  // cache only good clips and answer the byte-range requests <audio> makes.
  el.crossOrigin = "anonymous";
  const unlock = () => {
    if (!el.src || el.src === SILENCE) { el.src = SILENCE; el.play().catch(() => {}); }
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
  };
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
}

export class PlaybackCancelled extends Error {
  constructor() { super("cancelled"); }
}

/** A source that hasn't started within this time counts as failed (stalled network), so the next provider is tried. */
export const LOAD_TIMEOUT_MS = 8000;

let pending: { reject: (e: Error) => void } | null = null;

export const player = {
  available: !!el,
  /** Play a URL to the end. Rejects with PlaybackCancelled if stop() is called, or with the media error. */
  play(url: string, rate: number): Promise<void> {
    this.stop();
    if (!el) return Promise.reject(new Error("no audio element"));
    return new Promise<void>((resolve, reject) => {
      const mine = { reject };
      pending = mine;
      let stall: ReturnType<typeof setTimeout> | undefined;
      const finish = (fn: () => void) => { if (pending === mine) { pending = null; clearTimeout(stall); el.onended = null; el.onerror = null; el.onplaying = null; fn(); } };
      el.onended = () => finish(resolve);
      el.onerror = () => finish(() => reject(new Error("media error")));
      if (/^https?:/.test(url)) {
        stall = setTimeout(() => finish(() => { el.pause(); reject(new Error("load timeout")); }), LOAD_TIMEOUT_MS);
        el.onplaying = () => clearTimeout(stall);
      }
      el.src = url;
      el.playbackRate = rate;
      el.play().catch((e: unknown) => finish(() => reject(e instanceof Error ? e : new Error(String(e)))));
    });
  },
  stop() {
    const p = pending;
    pending = null;
    if (el) {
      el.onended = null; el.onerror = null; el.onplaying = null;
      el.pause();
      // Drop the source so a TTS clip still downloading is cancelled too (never starts late).
      if (el.src && el.src !== SILENCE && !el.src.startsWith("blob:")) { el.removeAttribute("src"); el.load(); }
    }
    p?.reject(new PlaybackCancelled());
  },
  /** For tests / the dev hook: is the element sounding right now? */
  isSounding: () => !!el && !el.paused && !el.ended,
};
