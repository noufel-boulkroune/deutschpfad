/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Base URL of the TTS Worker (tts-worker/), e.g. http://localhost:8787. Unset = no on-demand TTS. */
  readonly VITE_TTS_URL?: string;
  /** "1" in the owner's private build: enables the German audio QA page (#/dev/audio-check). */
  readonly VITE_QA?: string;
  /** Set by `npm run build:private`: the owner's Claude-hosted copy (class-private.js, built-in Claude tutor, no strict CSP). */
  readonly VITE_PRIVATE?: string;
}

/** Stunden (unit ids) that have encrypted class materials; set at build time from public/class-locked.js. */
declare const __CLASS_UNITS__: string[];
/** Changes on every re-lock of public/class-locked.js (its salt; not secret). */
declare const __CLASS_LOCK_ID__: string;
