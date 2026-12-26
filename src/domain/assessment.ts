/**
 * Pronunciation assessment (Azure, de-DE) → the app's word-by-word SpeechResult.
 * Pure: shared by the TTS Worker (normalising Azure's JSON) and the app (merging into the UI).
 *
 * Azure facts (Microsoft docs, checked 2026-12-18): de-DE is supported; accuracy scores at
 * phoneme, word and full-text level; ErrorType None / Omission / Insertion / Mispronunciation;
 * syllable scores and prosody are en-US only; audio WAV PCM 16 kHz mono (or OGG Opus), ≤ 30 s.
 */
import type { SpeechResult, WordResult } from "./speech";
import { targetWords } from "./speech";

export type WordError = "None" | "Omission" | "Insertion" | "Mispronunciation";

export interface AssessedPhoneme { phoneme?: string; accuracy: number }
export interface AssessedWord { word: string; accuracy: number; error: WordError; phonemes: AssessedPhoneme[] }
export interface Assessment {
  recognized: string;
  scores: { accuracy: number; fluency: number; completeness: number; pron: number };
  words: AssessedWord[];
}

/** The Pronunciation-Assessment header value (base64 JSON) for a German reference text. */
export function assessmentParams(reference: string): Record<string, string> {
  return { ReferenceText: reference, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: "True" };
}

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x) : 0);

/** Azure's detailed JSON → our compact Assessment (or null if it recognised nothing). */
export function normalizeAzure(json: unknown): Assessment | null {
  const j = json as { RecognitionStatus?: string; NBest?: Record<string, unknown>[] };
  const best = j?.NBest?.[0] as {
    Display?: string; AccuracyScore?: number; FluencyScore?: number; CompletenessScore?: number; PronScore?: number;
    PronunciationAssessment?: Record<string, number>;
    Words?: { Word: string; AccuracyScore?: number; ErrorType?: string; PronunciationAssessment?: { AccuracyScore?: number; ErrorType?: string }; Phonemes?: { Phoneme?: string; AccuracyScore?: number; PronunciationAssessment?: { AccuracyScore?: number } }[] }[];
  } | undefined;
  if (j?.RecognitionStatus !== "Success" || !best) return null;
  const pa = best.PronunciationAssessment ?? {};
  return {
    recognized: best.Display ?? "",
    scores: {
      accuracy: num(best.AccuracyScore ?? pa.AccuracyScore),
      fluency: num(best.FluencyScore ?? pa.FluencyScore),
      completeness: num(best.CompletenessScore ?? pa.CompletenessScore),
      pron: num(best.PronScore ?? pa.PronScore),
    },
    words: (best.Words ?? []).map((w) => ({
      word: w.Word,
      accuracy: num(w.AccuracyScore ?? w.PronunciationAssessment?.AccuracyScore),
      error: ((w.ErrorType ?? w.PronunciationAssessment?.ErrorType ?? "None") as WordError),
      phonemes: (w.Phonemes ?? []).map((p) => ({ phoneme: p.Phoneme || undefined, accuracy: num(p.AccuracyScore ?? p.PronunciationAssessment?.AccuracyScore) })),
    })),
  };
}

/** Thresholds (0–100) for our three word colours. */
export const OK_AT = 80, CLOSE_AT = 60;

const lc = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The weakest sound in a word, if Azure named it and it was clearly off. */
export function weakestPhoneme(w: AssessedWord): AssessedPhoneme | null {
  const named = w.phonemes.filter((p) => p.phoneme);
  if (!named.length) return null;
  const worst = named.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
  return worst.accuracy < CLOSE_AT + 10 ? worst : null;
}

/**
 * Merge an assessment into the result the UI shows. Word colours come from Azure's
 * per-word accuracy and error type; the browser transcript is kept for "I heard".
 */
export function assessmentToResult(target: string, a: Assessment, browser: SpeechResult | null): SpeechResult {
  const tw = targetWords(target);
  const assessed = a.words.filter((w) => w.error !== "Insertion");
  // Walk both lists in order; each Azure word is used at most once (never guess a far-away word).
  let cursor = 0;
  const words: WordResult[] = tw.map((word) => {
    let k = cursor;
    while (k < assessed.length && lc(assessed[k].word) !== lc(word) && k < cursor + 2) k++;
    const m = k < assessed.length && lc(assessed[k].word) === lc(word) ? assessed[k] : assessed[cursor] && !tw.some((x) => lc(x) === lc(assessed[cursor].word)) ? assessed[cursor] : undefined;
    if (m) cursor = assessed.indexOf(m) + 1;
    if (!m || m.error === "Omission") return { word, status: "missed" };
    const status = m.error === "Mispronunciation" || m.accuracy < OK_AT ? (m.accuracy >= CLOSE_AT ? "close" : "missed") : "ok";
    const weak = status === "ok" ? null : weakestPhoneme(m);
    return { word, status, heard: m.word, score: m.accuracy, ...(weak ? { weakSound: weak.phoneme, weakScore: weak.accuracy } : {}) };
  });
  const extra = a.words.filter((w) => w.error === "Insertion").map((w) => w.word);
  const allOk = words.length > 0 && words.every((w) => w.status === "ok") && extra.length <= 1;
  let said = words.length;
  while (said > 0 && words[said - 1].status === "missed") said--;
  const incomplete = !allOk && said > 0 && said < words.length && words.slice(0, said).every((w) => w.status === "ok");
  const score = a.scores.pron / 100;
  const verdict = allOk ? "great" : incomplete ? "incomplete" : score >= 0.55 ? "close" : "retry";
  return { score, verdict, words, extra, transcript: browser?.transcript || a.recognized, source: "azure", scores: a.scores };
}

/**
 * DEMO scoring (U4.1, no Azure key yet): a plausible Assessment derived from the browser's word check,
 * so the scoring UI can be built and tested. Always labelled "demo" in the UI; replaced by the real
 * Azure result once the Worker reports `assess: true` (owner step U7.2).
 */
export function mockAssessment(target: string, browser: SpeechResult): Assessment {
  const score = (s: string) => (s === "ok" ? 92 : s === "close" ? 68 : 35);
  const words: AssessedWord[] = browser.words.map((w) => {
    const n = Math.max(2, Math.min(6, w.word.length));
    // one weak phoneme in the middle of a not-quite-right word (Azure de-DE gives scores, not names)
    const phonemes = Array.from({ length: n }, (_, i) => ({ accuracy: w.status === "ok" ? 90 : i === Math.floor(n / 2) ? score(w.status) - 10 : 85 }));
    return { word: w.word, accuracy: score(w.status), error: w.status === "missed" && !w.heard ? "Omission" : w.status === "ok" ? "None" : "Mispronunciation", phonemes };
  });
  const avg = words.length ? Math.round(words.reduce((s, w) => s + w.accuracy, 0) / words.length) : 0;
  const completeness = Math.round((100 * browser.words.filter((w) => w.status !== "missed").length) / Math.max(1, browser.words.length));
  return { recognized: target, scores: { accuracy: avg, fluency: avg, completeness, pron: avg }, words };
}
