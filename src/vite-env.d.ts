/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Base URL of the TTS Worker (tts-worker/), e.g. http://localhost:8787. Unset = no on-demand TTS. */
  readonly VITE_TTS_URL?: string;
  /** "1" in the owner's private build: enables the German audio QA page (#/dev/audio-check). */
  readonly VITE_QA?: string;
  /** Set by `npm run build:private`: the owner's Claude-hosted copy (built-in Claude tutor, no strict CSP). */
  readonly VITE_PRIVATE?: string;
}
