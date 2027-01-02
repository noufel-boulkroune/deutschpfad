/**
 * Hands-free practice (owner idea 2026-12-29): the website says a sentence, the learner repeats it,
 * gets feedback in their own language and moves on by voice. The microphone only ever listens for
 * German: a handful of fixed command words. Pure, unit tested.
 */
export type Command = "meaning" | "slow" | "repeat" | "next" | "stop";

const COMMANDS: Record<string, Command> = {
  "was": "meaning", "was heißt das": "meaning", "bedeutung": "meaning",
  "langsam": "slow", "langsamer": "slow",
  "nochmal": "repeat", "noch mal": "repeat", "noch einmal": "repeat",
  "weiter": "next",
  "stopp": "stop", "stop": "stop", "halt": "stop", "ende": "stop",
};

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ").trim();

/** A command only when it is the whole utterance ("bitte" may follow: "langsam, bitte"). */
export function commandOf(alternatives: readonly string[]): Command | null {
  for (const a of alternatives) {
    const c = COMMANDS[norm(a).replace(/ bitte$/, "")];
    if (c) return c;
  }
  return null;
}

export interface HandsItem { de: string; en: string; ar: string; fr?: string; lessonId: string }

/**
 * The sentences of one round, only ones already shown (`met`): missed ones first, then the newest
 * lessons (the oldest sentences are already the best known).
 */
export function pickRound(
  lessons: readonly { id: string; phrases: readonly { de: string; en: string; ar: string; fr?: string }[] }[],
  met: (de: string, lessonId: string, index: number) => boolean,
  missed: Readonly<Record<string, boolean | undefined>>,
  n = 5,
): HandsItem[] {
  const all = lessons.slice().reverse().flatMap((l) =>
    l.phrases.map((p, i) => ({ p, i })).filter(({ p, i }) => met(p.de, l.id, i))
      .filter(({ p }) => /[.?!]$/.test(p.de) && !/[–/…\d]/.test(p.de) && p.de.split(/\s+/).length >= 2 && p.de.split(/\s+/).length <= 7)
      .map(({ p }) => ({ de: p.de, en: p.en, ar: p.ar, fr: p.fr, lessonId: l.id })));
  const seen = new Set<string>();
  const unique = all.filter((x) => !seen.has(x.de) && !!seen.add(x.de));
  return [...unique.filter((x) => missed[handsKey(x.de)]), ...unique.filter((x) => !missed[handsKey(x.de)])].slice(0, n);
}

export const handsKey = (de: string) => `handsfree:${de}`;
