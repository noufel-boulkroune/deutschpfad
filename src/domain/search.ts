/**
 * Local full-text search (U2.3) over words, phrases, grammar and the Grundlagen, in German,
 * English and Arabic. Works offline in every build; no server. Pure, unit tested.
 *
 * Matching is forgiving: case, German umlauts (ä = ae = a), ß = ss, Arabic diacritics, tatweel
 * and letter variants (أ إ آ → ا, ى → ي, ة → ه) are folded. Every query word must match; exact
 * and word-start matches rank above substring matches, German above translations.
 */

export type SearchKind = "word" | "phrase" | "grammar";

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  /** German text (for grammar: the heading in German or the first German example). */
  de: string;
  en: string;
  ar: string;
  fr?: string;
  /** Extra searchable text (grammar body, table cells). Not shown. */
  more?: string;
  /** Where it lives: a lesson (`/lesson/:id`) or a vocabulary topic. */
  lessonId?: string;
  topicId?: string;
  /** Title of the lesson / topic, for the result line. */
  where: string;
  /** Arabic version of `where` (topic names); lesson titles are German and need none. */
  whereAr?: string;
  whereFr?: string;
  /** Lesson step to open ("words" | "phrases" | "grammar"). */
  step?: string;
}

export interface SearchHit { doc: SearchDoc; score: number }

const ARABIC_MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200e\u200f\u202a-\u202e]/g;

/** Lowercase + fold German and Arabic spelling variants so "maedchen", "Mädchen" and "madchen" meet. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Query words (folded); an Arabic "ال" in front of a query word is optional. */
export function queryTerms(q: string): string[] {
  return fold(q).split(" ").filter(Boolean).map((w) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w));
}

/** How well one folded field matches one term (0 = no match). */
function fieldScore(field: string, term: string): number {
  if (!field) return 0;
  if (field === term || field === "ال" + term) return 100;
  if (field.startsWith(term) || field.startsWith("ال" + term)) return 70;
  if (field.includes(" " + term) || field.includes(" ال" + term)) return 50;
  if (field.includes(term)) return term.length >= 3 ? 25 : 0;
  return 0;
}

const KIND_BONUS: Record<SearchKind, number> = { word: 6, phrase: 3, grammar: 0 };

/** A search index: docs with their folded fields (build once, search often). */
export interface SearchIndex { docs: SearchDoc[]; folded: { de: string; en: string; ar: string; fr: string; more: string }[] }

export function buildIndex(docs: readonly SearchDoc[]): SearchIndex {
  return { docs: [...docs], folded: docs.map((d) => ({ de: fold(d.de), en: fold(d.en), ar: fold(d.ar), fr: fold(d.fr ?? ""), more: fold(d.more ?? "") })) };
}

export function search(index: SearchIndex, q: string, limit = 30): SearchHit[] {
  const terms = queryTerms(q);
  if (!terms.length) return [];
  const hits: SearchHit[] = [];
  index.docs.forEach((doc, i) => {
    const f = index.folded[i];
    let score = 0;
    for (const term of terms) {
      const best = Math.max(fieldScore(f.de, term) * 1.2, fieldScore(f.en, term), fieldScore(f.ar, term), fieldScore(f.fr, term), fieldScore(f.more, term) * 0.4);
      if (!best) return; // every query word must match somewhere
      score += best;
    }
    hits.push({ doc, score: score + KIND_BONUS[doc.kind] - Math.min(f.de.length, 60) / 30 });
  });
  // Same German text in several places (a word in a lesson and in a topic): keep the best one.
  const seen = new Set<string>();
  return hits
    .sort((a, b) => b.score - a.score)
    .filter((h) => { if (h.doc.kind === "grammar") return true; const k = h.doc.kind + "|" + h.doc.de; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, limit);
}

/** Where a hit opens in the app. */
export function hitHref(d: SearchDoc): string {
  if (d.lessonId) return `/lesson/${d.lessonId}${d.step ? `/${d.step}` : ""}`;
  return "/words";
}

/** "Ask the teacher" under the results (private copy / own key): grounded in the top results only. */
export function askTeacherRequest(q: string, hits: readonly SearchHit[], lang: "en" | "ar" | "fr"): { system: string; question: string } {
  const top = hits.slice(0, 6);
  const sources = top.map((h, i) => `[${i + 1}] ${h.doc.de} = ${h.doc[lang] || h.doc.en} (${h.doc.where})${h.doc.more ? ` — ${h.doc.more.slice(0, 300)}` : ""}`).join("\n");
  const system = lang === "fr"
    ? `Tu es un professeur d'allemand patient pour un débutant (A1). Réponds en français simple, 5 lignes courtes au plus. Utilise UNIQUEMENT les sources numérotées du cours ci-dessous et cite-les comme [1]. N'invente jamais de grammaire ; si les sources ne suffisent pas, dis-le. Texte brut seulement.\n\nSources :\n${sources}`
    : lang === "ar"
    ? `أنت أستاذ صبور يعلّم الألمانية لمبتدئ (A1). أجب بالعربية الفصحى البسيطة في خمسة أسطر قصيرة على الأكثر. اعتمد فقط على المصادر المرقّمة أدناه من الدورة، واذكر رقم المصدر بين قوسين مثل [1]. لا تخترع قواعد؛ إن لم تكفِ المصادر فقل ذلك. نص عادي فقط.\n\nالمصادر:\n${sources}`
    : `You are a patient German teacher for a beginner (A1). Answer in simple English in at most 5 short lines. Use ONLY the numbered course sources below and cite them like [1]. Never invent grammar; if the sources aren't enough, say so. Plain text only.\n\nSources:\n${sources}`;
  return { system, question: q.trim() };
}
