/**
 * TTS providers behind one adapter. Azure now; Google Chirp 3 HD can replace it by config
 * (TTS_PROVIDER=google, TTS_VOICE=de-DE-Chirp3-HD-…). "mock" returns a short silent WAV for tests/dev.
 * Every provider speaks German explicitly — never language auto-detection.
 */
import { assessmentParams, normalizeAzure, type Assessment } from "../../src/domain/assessment";
import { germanSsml, isGermanVoiceName, plainGermanText, type TtsRate } from "../../src/domain/germanSpeech";
import { targetWords } from "../../src/domain/speech";

export interface SynthRequest { text: string; rate: TtsRate; voice: string }

export interface TtsProvider {
  id: "azure" | "google" | "mock";
  contentType: string;
  synthesize(req: SynthRequest): Promise<ArrayBuffer>;
}

export interface ProviderEnv {
  TTS_PROVIDER?: string;
  TTS_VOICE?: string;
  AZURE_REGION?: string;
  AZURE_SPEECH_KEY?: string;
  GOOGLE_TTS_KEY?: string;
}

export class ProviderError extends Error {
  /** status = what the Worker answers; upstream = the provider's HTTP status, if any. */
  constructor(message: string, readonly status = 502, readonly upstream?: number) { super(message); }
  /** Worth retrying: network failure, rate limit or a server error. */
  get retryable() { return this.upstream === undefined || this.upstream === 429 || this.upstream >= 500; }
}

type Fetch = typeof fetch;

/** Azure Speech REST: SSML with xml:lang="de-DE" and a de-DE voice → MP3. */
export function azureProvider(env: ProviderEnv, f: Fetch = fetch): TtsProvider {
  return {
    id: "azure",
    contentType: "audio/mpeg",
    async synthesize(req) {
      if (!env.AZURE_SPEECH_KEY || !env.AZURE_REGION) throw new ProviderError("Azure key/region not configured", 500);
      const res = await f(`https://${env.AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
          "User-Agent": "deutschpfad-tts",
        },
        body: germanSsml(req.text, { voice: req.voice, rate: req.rate }),
      });
      if (!res.ok) throw new ProviderError(`Azure TTS ${res.status}`, 502, res.status);
      return res.arrayBuffer();
    },
  };
}

/** Google Cloud TTS: languageCode de-DE + a de-DE voice. Chirp 3 HD takes plain text, so pauses become commas. */
export function googleProvider(env: ProviderEnv, f: Fetch = fetch): TtsProvider {
  return {
    id: "google",
    contentType: "audio/mpeg",
    async synthesize(req) {
      if (!env.GOOGLE_TTS_KEY) throw new ProviderError("Google key not configured", 500);
      const res = await f(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(env.GOOGLE_TTS_KEY)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: { text: plainGermanText(req.text) },
          voice: { languageCode: "de-DE", name: req.voice },
          audioConfig: { audioEncoding: "MP3", speakingRate: req.rate === "slow" ? 0.7 : 1 },
        }),
      });
      if (!res.ok) throw new ProviderError(`Google TTS ${res.status}`, 502, res.status);
      const json = (await res.json()) as { audioContent?: string };
      if (!json.audioContent) throw new ProviderError("Google TTS: no audio");
      return Uint8Array.from(atob(json.audioContent), (c) => c.charCodeAt(0)).buffer;
    },
  };
}

/** Silent WAV (length grows with the text) — for tests and `npm run tts:dev:mock`. */
export function mockProvider(): TtsProvider {
  return {
    id: "mock",
    contentType: "audio/wav",
    async synthesize(req) {
      const rate = 8000, samples = Math.min(rate * 3, 800 + req.text.length * 200);
      const b = new DataView(new ArrayBuffer(44 + samples * 2));
      const str = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
      str(0, "RIFF"); b.setUint32(4, 36 + samples * 2, true); str(8, "WAVE"); str(12, "fmt ");
      b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true);
      b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, "data"); b.setUint32(40, samples * 2, true);
      return b.buffer;
    },
  };
}

/** The configured provider + voice. Refuses voices that aren't German-only. */
export function selectProvider(env: ProviderEnv, f: Fetch = fetch): { provider: TtsProvider; voice: string } {
  const voice = env.TTS_VOICE ?? "de-DE-KatjaNeural";
  if (!isGermanVoiceName(voice)) throw new ProviderError(`TTS_VOICE must be a de-DE voice (not Multilingual): ${voice}`, 500);
  const id = env.TTS_PROVIDER ?? "azure";
  const provider = id === "google" ? googleProvider(env, f) : id === "mock" ? mockProvider() : azureProvider(env, f);
  return { provider, voice };
}

/* ── Pronunciation assessment (POST /assess) ── */

export interface Assessor {
  id: "azure" | "mock";
  /** wav = 16 kHz mono PCM WAV (≤ 30 s); reference = the German sentence the learner read. */
  assess(wav: ArrayBuffer, reference: string): Promise<Assessment | null>;
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

/** Azure short-audio REST with the Pronunciation-Assessment header, language de-DE. */
export function azureAssessor(env: ProviderEnv, f: Fetch = fetch): Assessor {
  return {
    id: "azure",
    async assess(wav, reference) {
      if (!env.AZURE_SPEECH_KEY || !env.AZURE_REGION) throw new ProviderError("Azure key/region not configured", 500);
      const res = await f(`https://${env.AZURE_REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=de-DE&format=detailed`, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
          "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
          Accept: "application/json",
          "Pronunciation-Assessment": b64(JSON.stringify(assessmentParams(reference))),
        },
        body: wav,
      });
      if (!res.ok) throw new ProviderError(`Azure assessment ${res.status}`, 502, res.status);
      return normalizeAzure(await res.json());
    },
  };
}

/** Predictable scores for tests/dev: words with ä/ö/ü get a weak umlaut sound, everything else is good. */
export function mockAssessor(): Assessor {
  return {
    id: "mock",
    async assess(_wav, reference) {
      const words = targetWords(reference).map((w) => {
        const um = w.match(/[äöü]/i)?.[0].toLowerCase();
        return um
          ? { word: w, accuracy: 62, error: "Mispronunciation" as const, phonemes: [{ phoneme: ({ ä: "ɛː", ö: "øː", ü: "yː" } as Record<string, string>)[um], accuracy: 35 }] }
          : { word: w, accuracy: 93, error: "None" as const, phonemes: [] };
      });
      const pron = Math.round(words.reduce((a, w) => a + w.accuracy, 0) / Math.max(1, words.length));
      return { recognized: reference, scores: { accuracy: pron, fluency: 90, completeness: 100, pron }, words };
    },
  };
}

/** Assessment is available with Azure (or the mock); Google has no equivalent here. */
export function selectAssessor(env: ProviderEnv, f: Fetch = fetch): Assessor | null {
  const id = env.TTS_PROVIDER ?? "azure";
  if (id === "mock") return mockAssessor();
  return id === "azure" && env.AZURE_SPEECH_KEY && env.AZURE_REGION ? azureAssessor(env, f) : null; // /health says assess:false without a key
}
