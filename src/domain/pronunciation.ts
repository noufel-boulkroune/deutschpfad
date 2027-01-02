/**
 * Pronunciation loop + weak-sound drills (U4.1). Pure, unit tested.
 *
 * Loop: hear it (normal → slow) → repeat → your voice and the native audio back to back → score.
 * Strict pass: a sentence is "good" only when every word is right AND every word that carries the
 * key sound passes (with Azure scores: ≥ OK_AT). Otherwise: slow replay and another try.
 *
 * Azure de-DE (checked in Microsoft's docs, 2026-12-26): word- and phoneme-level accuracy scores;
 * phoneme NAMES, syllables and prosody are en-US only — so for German we know a weak phoneme's
 * position and score, not its name. Our sound tips come from domain/sounds.ts instead.
 */
import type { Entry } from "../content/types";
import { OK_AT } from "./assessment";
import type { SkillStat } from "./skills";
import { weakSkills } from "./skills";
import { soundSpans, type SoundId } from "./sounds";
import { canCheckSpeech, targetWords, type SpeechResult } from "./speech";

/** The drill groups (the sounds the owner and most Arabic/English speakers find hardest). */
export type DrillId = "w_v" | "ue" | "oe" | "ae" | "ch" | "r" | "ei_ie" | "sp_st";
export const DRILLS: { id: DrillId; sounds: SoundId[] }[] = [
  { id: "w_v", sounds: ["w", "v"] },
  { id: "ei_ie", sounds: ["ei", "ie"] },
  { id: "ue", sounds: ["ue"] },
  { id: "oe", sounds: ["oe"] },
  { id: "ae", sounds: ["ae"] },
  { id: "ch", sounds: ["ch_ich", "ch_ach"] },
  { id: "r", sounds: [] }, // not a highlighted sound (it is everywhere): words that start with r
  { id: "sp_st", sounds: ["sp", "st"] },
];

const R_START = /(^|[\s-])r[aeiouäöü]/i;

/** Does a German word / text practise this drill? */
export function hasDrillSound(de: string, drill: DrillId): boolean {
  if (drill === "r") return R_START.test(de);
  const sounds = DRILLS.find((d) => d.id === drill)!.sounds;
  return soundSpans(de).some((s) => s.sound && sounds.includes(s.sound));
}

/** Which drill a sound belongs to. */
export const drillOf = (sound: SoundId): DrillId | null => DRILLS.find((d) => d.sounds.includes(sound))?.id ?? null;

/**
 * Words of the target that carry a key sound (indices into targetWords). For a drill: its sounds;
 * otherwise every tricky sound. Used by the strict pass.
 */
export function keySoundWords(target: string, drill?: DrillId): number[] {
  const words = targetWords(target);
  return words.map((w, i) => ((drill ? hasDrillSound(w, drill) : soundSpans(w).some((s) => s.sound)) ? i : -1)).filter((i) => i >= 0);
}

/** "Good" only if every word is right and the key-sound words pass (Azure: score ≥ OK_AT). */
export function strictPass(result: SpeechResult, keys: readonly number[]): boolean {
  if (result.verdict !== "great") return false;
  return keys.every((i) => {
    const w = result.words[i];
    return !!w && w.status === "ok" && (w.score == null || w.score >= OK_AT);
  });
}

/** Max tries before the loop moves on (with encouragement, not as a failure). */
export const MAX_TRIES = 3;

/** Drill items: short course words first, then short sentences, that practise the drill. */
export function drillItems(drill: DrillId, entries: readonly Entry[], n = 6): Entry[] {
  const seen = new Set<string>();
  const ok = entries.filter((e) => {
    const k = e.de.toLowerCase();
    // Real words the microphone can check fairly (no lone letters "V", no syllable rows, no digits).
    if (seen.has(k) || !hasDrillSound(e.de, drill) || /[–/]/.test(e.de) || /\d/.test(e.de) || !canCheckSpeech(e.de) || e.de.replace(/[^\p{L}]/gu, "").length < 3) return false;
    seen.add(k);
    return true;
  });
  const len = (e: Entry) => e.de.split(/\s+/).length;
  const words = ok.filter((e) => len(e) <= 2).sort((a, b) => a.de.length - b.de.length);
  const sentences = ok.filter((e) => len(e) >= 3 && len(e) <= 6).sort((a, b) => len(a) - len(b));
  const half = Math.ceil(n / 2);
  return [...words.slice(0, half), ...sentences.slice(0, n - Math.min(half, words.length))].slice(0, n);
}

/** Today's drill: the learner's weakest sound group (from the skill log), or null (no data → the learner picks). */
export function dailyDrill(skills: Record<string, SkillStat>): DrillId | null {
  for (const w of weakSkills(skills, "sound:", { min: 3, limit: 8 })) {
    const d = drillOf(w.id as SoundId);
    if (d) return d;
  }
  return null;
}

/** "Coach me" (private copy / own key): turn the score into a short, kind tip in the learner's language. */
export function coachingRequest(target: string, result: SpeechResult, drill: DrillId | undefined, lang: "en" | "ar" | "fr", opts: { demo?: boolean } = {}): { system: string; question: string } {
  // Demo scores are made up: never send them as if they were measurements.
  const words = result.words.map((w) => `${w.word}: ${w.status}${w.score != null && !opts.demo ? ` (${Math.round(w.score)})` : ""}${w.heard && w.heard !== w.word ? ` heard "${w.heard}"` : ""}`).join("; ");
  const system = lang === "fr"
    ? "Tu es un coach de prononciation allemande patient pour un débutant (A1). Réponds en français simple, 4 lignes courtes au plus : le son le plus difficile de cet essai, la position de la bouche, de la langue et des lèvres, un conseil, puis une courte phrase allemande à réessayer. N'invente pas de notes. Texte brut seulement."
    : lang === "ar"
    ? "أنت مدرّب نطق ألماني صبور لمبتدئ عربي (A1). أجب بالعربية الفصحى البسيطة في أربعة أسطر قصيرة على الأكثر: الصوت الأصعب في هذه المحاولة، ووضع الفم واللسان والشفتين، ونصيحة واحدة، ثم عبارة قصيرة واحدة لإعادة المحاولة بالألمانية. لا تخترع درجات. نص عادي فقط."
    : "You are a patient German pronunciation coach for a beginner (A1). Answer in simple English in at most 4 short lines: the hardest sound in this attempt, the mouth/tongue/lip position, one tip, then one short German phrase to retry. Don't invent scores. Plain text only.";
  return { system, question: `Sentence: "${target}"${drill ? ` (drill: ${drill})` : ""}.${opts.demo ? "" : ` Score ${Math.round(result.score * 100)}/100.`} Words: ${words}.` };
}
