/**
 * German-only speech guarantees (roadmap goal 1: never an English voice or accent).
 * Pure functions shared by the app, the audio generator and the TTS Worker.
 *
 * Why: voices that auto-detect the language ("Multilingual" voices, OpenAI TTS)
 * misread short German (letters, single words) with an English accent, and
 * browsers fall back to an English voice when no German one is installed. So:
 * - only voices named `de-DE-*` and never "Multilingual" (cloud), or with lang `de…` (browser)
 * - every SSML document says xml:lang="de-DE"
 * - letters are written as their German names, numbers as German words
 * - "–" separators become short pauses
 */
import { LETTER_NAMES, numberToGerman, syllableSpelling } from "./german";

/** Default cloud voice (Azure). Google alternative: a `de-DE-Chirp3-HD-*` voice. */
export const DEFAULT_GERMAN_VOICE = "de-DE-KatjaNeural";

/** Cloud voice names we accept: German (Germany) voices only, never multilingual ones. */
export function isGermanVoiceName(name: string): boolean {
  return /^de-DE-[A-Za-z0-9-]+$/.test(name) && !/multilingual/i.test(name);
}

/** A browser voice is German if its language starts with "de" (de-DE, de-AT, de-CH) and it isn't multilingual. */
export function isGermanBrowserVoice(v: { lang: string; name: string }): boolean {
  return /^de([-_]|$)/i.test(v.lang) && !/multilingual/i.test(v.name);
}

/** Higher is better: neural/online voices first, then known good local ones, novelty voices last. */
export function rankGermanVoice(v: { lang: string; name: string }): number {
  const n = v.name.toLowerCase();
  let r = 0;
  if (/natural|neural|online/.test(n)) r += 50;
  if (/premium|enhanced|siri/.test(n)) r += 40;
  if (/google/.test(n)) r += 30;
  if (/katja|conrad|amala|seraphina|florian|anna|petra|markus|helena|yannick/.test(n)) r += 10;
  if (/^de[-_]de/i.test(v.lang)) r += 5;
  if (/eloquence|grandma|grandpa|rocko|shelley|flo|reed|sandy|eddy/.test(n)) r -= 60;
  return r;
}

/**
 * The browser voice to use, or null when there is no German voice.
 * Never returns a non-German voice, even if it was saved as the preferred one.
 */
export function pickGermanVoice<V extends { lang: string; name: string }>(voices: readonly V[], preferred = ""): V | null {
  const german = voices.filter(isGermanBrowserVoice);
  return german.find((v) => v.name === preferred) ?? [...german].sort((a, b) => rankGermanVoice(b) - rankGermanVoice(a))[0] ?? null;
}

export const escapeXml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

const STANDALONE_LETTER = /(?<![\p{L}\p{N}\-'’])([A-ZÄÖÜß])(?![\p{L}\p{N}\-'’])/gu;
const STANDALONE_NUMBER = /(?<![\p{L}\p{N}.,:])(\d{1,4})(?![\p{L}\p{N}]|[.,:]\d)/gu;
const MONTHS = "Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember";
const ORDINAL_DATE = new RegExp(`^\\.\\s*(${MONTHS})\\b`);

/**
 * Digits we turn into words ourselves. Left to the German voice (it reads them correctly):
 * dates/ordinals ("am 3. Mai"), years 1100–1999 ("neunzehnhundert…"), numbers with a leading 0 ("030").
 */
function numberWord(n: string, after: string): string {
  if (n.length > 1 && n.startsWith("0")) return n;
  const v = Number(n);
  if (n.length === 4 && v >= 1100 && v <= 1999) return n;
  if (ORDINAL_DATE.test(after)) return n;
  return numberToGerman(v);
}
const DASH_SEPARATOR = /\s*[–—]\s*/;

/** Letters → German names, numbers → German words, slashes → commas, "…" removed. Dashes are kept. */
export function germanize(text: string): string {
  return syllableSpelling(text)
    .replace(STANDALONE_LETTER, (_, l: string) => LETTER_NAMES[l] ?? l)
    .replace(STANDALONE_NUMBER, (_m, n: string, offset: number, all: string) => numberWord(n, all.slice(offset + n.length)))
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s*→\s*/g, ", ")
    .replace(/…/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type TtsRate = "normal" | "slow";
export const SLOW_RATE = "-35%";

/** SSML body: germanized text, escaped, with a 300 ms pause for every "–" separator. */
export function ssmlBody(text: string): string {
  return text
    .split(DASH_SEPARATOR)
    .map((part) => escapeXml(germanize(part)))
    .filter(Boolean)
    .join('<break time="300ms"/>');
}

/**
 * A complete SSML document that a German voice reads as German.
 * Throws if the voice is not an allowed German voice.
 */
export function germanSsml(text: string, opts: { voice?: string; rate?: TtsRate } = {}): string {
  const voice = opts.voice ?? DEFAULT_GERMAN_VOICE;
  if (!isGermanVoiceName(voice)) throw new Error(`Not an allowed German voice: ${voice}`);
  const body = ssmlBody(text);
  const inner = opts.rate === "slow" ? `<prosody rate="${SLOW_RATE}">${body}</prosody>` : body;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="de-DE"><voice name="${voice}">${inner}</voice></speak>`;
}

/** Plain text for providers without SSML (e.g. Google Chirp 3 HD): pauses become commas. */
export function plainGermanText(text: string): string {
  return text.split(DASH_SEPARATOR).map(germanize).filter(Boolean).join(", ");
}

export const MAX_TTS_CHARS = 300;

export type TtsTextCheck = { ok: true; text: string } | { ok: false; reason: "empty" | "too-long" | "not-latin" };

/** Text the TTS service accepts: not empty, at most 300 characters, mostly Latin script (German). */
export function checkTtsText(raw: string): TtsTextCheck {
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, reason: "empty" };
  if (text.length > MAX_TTS_CHARS) return { ok: false, reason: "too-long" };
  const letters = [...text].filter((c) => /\p{L}/u.test(c));
  if (!letters.length) return /\d/.test(text) ? { ok: true, text } : { ok: false, reason: "empty" }; // "21" is read as a German number
  const latin = letters.filter((c) => /\p{Script=Latin}/u.test(c)).length;
  if (latin / letters.length < 0.8) return { ok: false, reason: "not-latin" };
  return { ok: true, text };
}

/** What a cached clip is keyed by (hash this with SHA-256). The provider is part of it, so mock clips never mix with real ones. */
export const ttsCacheMaterial = (provider: string, voice: string, rate: TtsRate, text: string) => `v2|${provider}|${voice}|${rate}|${text}`;
