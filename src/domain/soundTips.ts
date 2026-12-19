/**
 * "Which sound was wrong?" — turns a speech result into short pronunciation tips.
 *
 * How: for each word the recogniser heard as a DIFFERENT word, compare the
 * target with what was heard and look for typical beginner swaps
 * (Wien→Wein, neun→nein, schön→schon, ich→isch, zehn→sehn, Vater→Water …).
 *
 * Limit (by design of speech recognisers): they output real German words, so a
 * tip appears only when a sound change turned the word into another word. Accent
 * details that still produce the right word can't be seen here — that needs
 * phoneme scoring (roadmap Phase 3, Azure Pronunciation Assessment).
 */
import { levenshtein, type SpeechResult } from "./speech";

export type TipId = "wvf" | "ei_ie" | "ei_eu" | "umlaut_u" | "umlaut_o" | "umlaut_a" | "ch" | "z" | "j";

const lower = (s: string) => s.toLowerCase().replace(/[^\p{L}]/gu, "");

interface Diff {
  /** differing part of target / heard */
  dt: string;
  dh: string;
  /** the same with one letter of context on each side (vowel pairs need it: n[eu]n vs n[ei]n) */
  ct: string;
  ch: string;
}

/** The part that differs once the shared start and end are removed. */
function diff(t: string, h: string): Diff {
  let a = 0;
  while (a < t.length && a < h.length && t[a] === h[a]) a++;
  let b = 0;
  while (b < t.length - a && b < h.length - a && t[t.length - 1 - b] === h[h.length - 1 - b]) b++;
  const a1 = Math.max(0, a - 1);
  return {
    dt: t.slice(a, t.length - b), dh: h.slice(a, h.length - b),
    ct: t.slice(a1, t.length - b + 1), ch: h.slice(a1, h.length - b + 1),
  };
}

/** Rules in priority order. Each gets the whole words and the differing parts. */
const RULES: [TipId, (t: string, h: string, d: Diff) => boolean][] = [
  ["ei_eu", (_t, _h, d) => (/eu|äu/.test(d.ct) && /ei|ai/.test(d.ch)) || (/ei/.test(d.ct) && /eu|äu|oi/.test(d.ch))],
  ["ei_ie", (_t, _h, d) => (d.ct.includes("ie") && d.ch.includes("ei")) || (d.ct.includes("ei") && d.ch.includes("ie"))],
  ["umlaut_u", (_t, _h, d) => d.dt === "ü" && /^(u|ou|o|i|ue)$/.test(d.dh)],
  ["umlaut_o", (_t, _h, d) => d.dt === "ö" && /^(o|oh|e)$/.test(d.dh)],
  ["umlaut_a", (_t, _h, d) => d.dt === "ä" && /^(a|e)$/.test(d.dh)],
  ["ch", (t, h) => /(?<!s)ch/.test(t) && [t.replace(/(?<!s)ch/g, "sch"), t.replace(/(?<!s)ch/g, "k"), t.replace(/(?<!s)ch/g, "sh")].includes(h)],
  ["wvf", (_t, _h, d) => (d.dt.includes("v") && d.dh.includes("w")) || (d.dt.includes("w") && (d.dh === "" || /^[uo]/.test(d.dh)))],
  ["z", (_t, _h, d) => d.dt.includes("z") && /^s/.test(d.dh)],
  ["j", (_t, _h, d) => d.dt.includes("j") && /^(g|dsch|dj|sch)/.test(d.dh)],
];

/** Up to `max` tips for the words that were heard as a different word. */
export function soundTips(r: SpeechResult, max = 2): TipId[] {
  if (r.verdict === "great" || r.verdict === "incomplete") return [];
  const out: TipId[] = [];
  for (const w of r.words) {
    if (w.status === "ok" || !w.heard) continue;
    const t = lower(w.word), h = lower(w.heard);
    if (!t || t === h) continue;
    // Only near-identical words are a sound slip; an unrelated word is a different mistake.
    if (levenshtein(t, h) > 2 || Math.abs(t.length - h.length) > 1) continue;
    const d = diff(t, h);
    for (const [id, test] of RULES) {
      if (!out.includes(id) && test(t, h, d)) { out.push(id); break; }
    }
    if (out.length >= max) break;
  }
  return out;
}
