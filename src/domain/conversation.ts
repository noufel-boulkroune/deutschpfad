/**
 * Voice conversation (U4.2, private Claude copy only). Pure, unit tested.
 *
 * Hands-free loop: learner speaks → dictation → Claude answers as a teacher in a strict 3-line format
 *   ✔ the learner's sentence corrected (or "Richtig!")
 *   💬 one short reason in the learner's language (only when something was wrong)
 *   ❓ the next question, in German
 * → OUR German voice chain reads the ✔ and ❓ lines (never Claude's voice) → it listens again.
 * Topics follow the learner's current Stunde; recurring mistakes from the U3.4 log are practised on purpose.
 */
import { isGermanText } from "./german";

export type TalkMode = "guided" | "half" | "free";
export const TALK_MODES: TalkMode[] = ["guided", "half", "free"];

export interface TalkContext {
  lang: "en" | "ar" | "fr";
  /** Current Stunde, e.g. "Stunde 3 · Origin · countries · jobs". */
  topic: string;
  /** Words and phrases the learner knows from that Stunde (German). */
  known: string[];
  /** Items / sounds / grammar points the learner keeps getting wrong (from the mistakes + skill log). */
  weak: { items: string[]; sounds: string[]; grammar: string[] };
}

const MODE_TASK: Record<TalkMode, string> = {
  guided: "Guided role-play: play a short scene about the topic (e.g. meeting someone at a German course). Ask 5–6 fixed questions in order, one per turn. If the learner is stuck, give a model answer to repeat.",
  half: "Half-guided: talk about the topic, one simple question per turn; you may offer two possible answers in German to choose from.",
  free: "Free chat about the topic and the learner's own life, one simple question per turn. Keep it at A1.",
};

/** System instructions for the conversation (always the same format, so it can be parsed and read aloud). */
export function talkSystem(mode: TalkMode, c: TalkContext): string {
  const lang = { ar: "Modern Standard Arabic (simple)", fr: "simple French", en: "simple English" }[c.lang];
  const weak = [
    c.weak.items.length ? `German items they often get wrong: ${c.weak.items.slice(0, 8).join("; ")}.` : "",
    c.weak.sounds.length ? `Sounds they find hard: ${c.weak.sounds.join(", ")} — use words with these sounds on purpose.` : "",
    c.weak.grammar.length ? `Grammar they often get wrong: ${c.weak.grammar.join(", ")} — make them use it.` : "",
  ].filter(Boolean).join(" ");
  return [
    "You are a patient German teacher talking with a complete beginner (A1) by voice. Use only A1 German, short sentences (max 10 words).",
    `Topic: ${c.topic}. Words they know: ${c.known.slice(0, 40).join(", ")}.`,
    MODE_TASK[mode],
    weak,
    "ALWAYS answer in exactly this format, nothing else:",
    "✔ <the learner's last sentence, corrected; or \"Richtig!\" if it was right; on your first turn write \"Hallo!\">",
    `💬 <one short reason in ${lang}, only if you corrected something; otherwise leave this line out>`,
    "❓ <your next question, in German>",
    "No emojis or markdown other than these three markers. Never answer in English, French or Arabic except the 💬 line.",
  ].join("\n");
}

export interface TalkTurn { corrected?: string; reason?: string; question?: string; raw: string; /** false = the reply ignored the format */ structured: boolean }

/** Parse a teacher reply. A 💬 reason is cut off wherever it appears (it is never German to read out). */
export function parseTurn(text: string): TalkTurn {
  const turn: TalkTurn = { raw: text.trim(), structured: false };
  const loose: string[] = [];
  for (const full of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const cut = full.indexOf("💬");
    const line = (cut >= 0 ? full.slice(0, cut) : full).trim();
    if (cut >= 0) turn.reason = [turn.reason, full.slice(cut + 2).trim()].filter(Boolean).join(" ");
    if (!line) continue;
    if (/^[✔✓☑]/.test(line)) { turn.corrected = line.replace(/^[✔✓☑]\uFE0F?\s*/, ""); turn.structured = true; }
    else if (/^❓/.test(line)) { turn.question = line.replace(/^❓\s*/, ""); turn.structured = true; }
    else loose.push(line);
  }
  if (!turn.structured) turn.question = loose.join(" ") || turn.raw;
  return turn;
}

/** Common English words: a line containing them is not read by the German voice (German-only rule). */
const ENGLISH = /\b(the|you|your|is|are|and|use|after|with|this|that|it|of|to|please|correct|wrong|answer)\b/i;
/** Latin text that isn't obviously English (isGermanText alone would let English through). */
export const looksGerman = (s: string) => isGermanText(s) && !ENGLISH.test(s);

/** "Richtig!" / "Hallo!" / "Genau!" carry no correction to read out separately. */
const NO_CORRECTION = /^(richtig|hallo|genau|super|sehr gut|gut)[.!]?$/i;

/** What our German voice reads: the correction (if any) and the next question — only German, never the 💬 line. */
export function speakable(turn: TalkTurn): string[] {
  const out: string[] = [];
  if (turn.corrected && !NO_CORRECTION.test(turn.corrected) && looksGerman(turn.corrected)) out.push(turn.corrected);
  if (turn.question && looksGerman(turn.question)) out.push(turn.question);
  return out.map((s) => s.slice(0, 280));
}

/** Did the teacher correct the learner (for the transcript)? */
export const wasCorrected = (turn: TalkTurn) => !!turn.corrected && !NO_CORRECTION.test(turn.corrected);

/** A saved conversation (on this device only). */
export interface Transcript {
  id: string;
  at: number;
  mode: TalkMode;
  topic: string;
  turns: { role: "learner" | "teacher"; text: string; corrected?: string; reason?: string }[];
}
export const MAX_TRANSCRIPTS = 20;
