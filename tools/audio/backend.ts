/**
 * Which TTS backend builds the audio packs.
 * - azure: the OFFICIAL Azure Speech API, through the same adapter and SSML rules as the
 *   TTS Worker (tts-worker/src/providers.ts), so packs and on-demand clips sound identical.
 *   Used when AZURE_SPEECH_KEY is set (env, or tts-worker/.dev.vars).
 * - edge: the free, unofficial Edge read-aloud service (msedge-tts) — fallback without a key.
 */
import { spokenForm } from "../../src/domain/german";
import { DEFAULT_GERMAN_VOICE, isGermanVoiceName } from "../../src/domain/germanSpeech";

export type Backend =
  | { id: "azure"; key: string; region: string; voice: string; perMinute: number }
  | { id: "edge"; voice: string };

/** KEY=value lines; # comments and blank lines ignored; optional quotes removed. */
export function parseDevVars(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

export function chooseBackend(env: Record<string, string | undefined>, devVars: Record<string, string> = {}): Backend {
  const voice = env.VOICE ?? DEFAULT_GERMAN_VOICE;
  if (!isGermanVoiceName(voice)) throw new Error(`VOICE must be a de-DE voice and not Multilingual: ${voice}`);
  const key = env.AZURE_SPEECH_KEY ?? devVars.AZURE_SPEECH_KEY;
  const usable = key && !/paste-your/i.test(key) && env.AUDIO_BACKEND !== "edge";
  if (usable) {
    return { id: "azure", key, region: env.AZURE_REGION ?? devVars.AZURE_REGION ?? "westeurope", voice, perMinute: Number(env.AZURE_RPM ?? 18) };
  }
  return { id: "edge", voice };
}

/** What is sent to the backend: Azure gets the raw text (its SSML builder germanizes); Edge gets plain spoken text. */
export const clipInput = (b: Backend, text: string) => (b.id === "azure" ? text.trim() : spokenForm(text));

/** Cache-key material. The Edge format is unchanged from before, so existing cached clips stay valid. */
export const cacheMaterial = (b: Backend, slow: boolean, input: string) =>
  b.id === "edge" ? `${b.voice}|${slow ? "-35%" : "0"}|${input}` : `azure|${b.voice}|${slow ? "slow" : "normal"}|${input}`;
