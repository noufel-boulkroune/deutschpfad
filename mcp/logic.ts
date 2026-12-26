/**
 * What the MCP tools return — pure functions over the loaded course (tools/content/load.ts).
 * Kept separate from the server so they are unit tested.
 */
import type { Entry, Text } from "../src/content/types";
import { checkTtsText } from "../src/domain/germanSpeech";
import { exerciseText, lessonMarkdown } from "../tools/content/markdown";
import { findLesson, type LoadedLevel } from "../tools/content/load";

export type Lang = "en" | "ar";
const L = (t: Text, lang: Lang) => (typeof t === "string" ? t : t[lang] || t.en);
const meaning = (e: Entry, lang: Lang) => (lang === "ar" ? e.ar : e.en);

export const TEACHING_INSTRUCTIONS = `You are teaching German at CEFR A1 level from the DeutschPfad course (free, explanations in English and Arabic).
How to teach:
- Use only A1 German: short sentences, present tense, words from the lesson.
- Explain in the learner's language (English, or simple Modern Standard Arabic if they write Arabic or ask for it).
- Learn first, test later (the course's method): for NEW words, first show the German with its meaning and a pronounce link and let the learner repeat it; then ask German → meaning (recognition) a few times; ask meaning → German (recall) only after that, never on first contact.
- Ask ONE question at a time and wait for the answer. Never reveal answers before the learner has tried.
- Keep every message short: a beginner reads slowly.
- Correct EVERY mistake: write the corrected German first, then a one-line reason.
- Watch the common beginner traps: W is said like English V (Wasser), V usually like F (Vater); ei = "ai" vs ie = "ee" (nein / die); eu = "oi" (neun); er = he, ihr = you (several people), du = you (one person) — er and ihr sound alike and take different verb endings (er kommt, ihr kommt, du kommst); nouns are capitalised.
- Answer keys from get_exercises, reading_practice and vocabulary_quiz are for YOU only — don't show them to the learner.
- For pronunciation, don't read German aloud in your own voice (it may have an English accent): give the learner the link from the pronounce tool.
Start with course_overview, then get_lesson for the lesson the learner wants.`;

export function courseOverview(course: LoadedLevel[]) {
  return course.map((lv) => ({
    level: lv.level.id,
    name: lv.level.name.en,
    units: lv.level.units.map((u) => ({
      unit: u.number == null ? u.name.en : `Stunde ${u.number}: ${u.name.en}`,
      lessons: lv.lessons.filter((l) => l.unit.id === u.id).map((l) => ({ id: l.lesson.id, title: l.lesson.title, topic: l.lesson.subtitle.en, slug: l.slug })),
    })),
    vocabularyTopics: lv.topics.map((t) => ({ id: t.id, name: t.name.en, words: t.words.length })),
  }));
}

export class NotFound extends Error {}
const need = (course: LoadedLevel[], ref: string) => {
  const hit = findLesson(course, ref);
  if (!hit) throw new NotFound(`No lesson "${ref}". Use course_overview to see lesson ids and titles.`);
  return hit;
};

export function getLesson(course: LoadedLevel[], ref: string, lang: Lang) {
  const { level, lesson: l } = need(course, ref);
  const x = l.lesson;
  return {
    id: x.id, title: x.title, level: level.level.id, unit: l.unit.number == null ? l.unit.name.en : `Stunde ${l.unit.number}`,
    topic: L(x.subtitle, lang), goal: L(x.goal, lang),
    words: x.words.map((w) => ({ german: w.de, meaning: meaning(w, lang) })),
    phrases: x.phrases.map((p) => ({ german: p.de, meaning: meaning(p, lang) })),
    grammar: x.grammar.map((g) => ({ heading: L(g.heading, lang), explanation: L(g.body, lang), table: g.table?.rows })),
  };
}

export function getExercises(course: LoadedLevel[], ref: string, lang: Lang = "en") {
  const { lesson: l } = need(course, ref);
  return {
    note: "ANSWER KEY — for the teacher only. Ask the learner one question at a time; never show the answers before they try.",
    exercises: l.lesson.exercises.map((ex, i) => { const { question, answer } = exerciseText(ex); return { n: i + 1, type: ex.type, question, answer, why: ex.explain ? L(ex.explain, lang) : undefined }; }),
  };
}

export function readingPractice(course: LoadedLevel[], ref: string, lang: Lang) {
  const { lesson: l } = need(course, ref);
  return {
    instructions: "Give the learner these German sentences one at a time to read aloud or translate. The key is for you only.",
    sentences: l.lesson.phrases.map((p, i) => ({ n: i + 1, german: p.de })),
    key: l.lesson.phrases.map((p, i) => ({ n: i + 1, meaning: meaning(p, lang) })),
  };
}

/** Seeded random in [0, 1) (mulberry32), so tests can be deterministic. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle; Math.random unless a seed is given. */
function shuffle<T>(a: T[], seed?: number): T[] {
  const rnd = seed == null ? Math.random : seeded(seed);
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export type QuizDirection = "recognise" | "recall";

/**
 * Vocabulary quiz. Default "recognise" (German → meaning), as the course teaches beginners;
 * "recall" (meaning → German) only for words the learner already recognises.
 */
export function vocabularyQuiz(course: LoadedLevel[], opts: { lesson?: string; topic?: string; count?: number; lang?: Lang; seed?: number; direction?: QuizDirection }) {
  const lang = opts.lang ?? "en";
  let pool: Entry[];
  let source: string;
  if (opts.lesson) { const { lesson: l } = need(course, opts.lesson); pool = [...l.lesson.words, ...l.lesson.phrases]; source = l.lesson.title; }
  else if (opts.topic) {
    const q = opts.topic.toLowerCase();
    const t = course.flatMap((lv) => lv.topics).find((x) => x.id === q || x.name.en.toLowerCase() === q || x.name.ar === opts.topic);
    if (!t) throw new NotFound(`No topic "${opts.topic}". Topics: ${course.flatMap((lv) => lv.topics.map((x) => x.id)).join(", ")}`);
    pool = t.words; source = t.name.en;
  } else { pool = course.flatMap((lv) => lv.lessons.flatMap((l) => l.lesson.words)); source = "whole course"; }
  const count = Math.max(1, Math.min(opts.count ?? 10, 30));
  const items = shuffle(pool, opts.seed).slice(0, count);
  return {
    source,
    ...(opts.lesson && opts.topic ? { note: "Both lesson and topic were given; this quiz uses the lesson." } : {}),
    direction: opts.direction ?? "recognise",
    ...(opts.direction === "recall"
      ? {
          instructions: "RECALL — only for words the learner already recognises. Ask one at a time: give the meaning, the learner answers in German. Accept missing umlauts only with a note (ü, ö, ä, ß). The key is for you only.",
          questions: items.map((e, i) => ({ n: i + 1, meaning: meaning(e, lang) })),
          key: items.map((e, i) => ({ n: i + 1, german: e.de })),
        }
      : {
          instructions: "RECOGNISE (learn first). Ask one at a time: write the German word (offer its pronounce link), the learner says what it means. If they don't know it, teach it (German + meaning, they repeat) and ask it again later. The key is for you only.",
          questions: items.map((e, i) => ({ n: i + 1, german: e.de })),
          key: items.map((e, i) => ({ n: i + 1, meaning: meaning(e, lang) })),
        }),
  };
}

export function searchGerman(course: LoadedLevel[], query: string, limit = 20) {
  return searchAll(course, query).slice(0, limit);
}

function searchAll(course: LoadedLevel[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: { german: string; english: string; arabic: string; where: string }[] = [];
  const seen = new Set<string>();
  const add = (e: Entry, where: string) => {
    if (seen.has(e.de) || ![e.de, e.en, e.ar].some((x) => x.toLowerCase().includes(q))) return;
    seen.add(e.de); out.push({ german: e.de, english: e.en, arabic: e.ar, where });
  };
  for (const lv of course) {
    for (const l of lv.lessons) [...l.lesson.words, ...l.lesson.phrases].forEach((e) => add(e, `${l.lesson.title} (${l.lesson.id})`));
    for (const t of lv.topics) t.words.forEach((e) => add(e, `vocabulary: ${t.name.en}`));
  }
  return out;
}

/** Where the learner can hear correct native German for a text. */
export function pronounce(course: LoadedLevel[], text: string, env: { ttsUrl?: string; siteUrl?: string }) {
  const clean = text.replace(/\s+/g, " ").trim();
  const ok = checkTtsText(clean);
  const links: { kind: string; url: string }[] = [];
  if (env.ttsUrl && ok.ok) {
    const base = env.ttsUrl.replace(/\/+$/, "");
    links.push({ kind: "native German audio (normal)", url: `${base}/tts?text=${encodeURIComponent(clean)}&rate=normal` });
    links.push({ kind: "native German audio (slow)", url: `${base}/tts?text=${encodeURIComponent(clean)}&rate=slow` });
  }
  const site = env.siteUrl?.replace(/\/+$/, "");
  const hit = searchAll(course, clean).find((r) => r.german.toLowerCase() === clean.toLowerCase());
  if (site && hit) {
    const ref = /\((a\d+-[a-z]?\d+)\)$/.exec(hit.where)?.[1];
    const found = ref ? findLesson(course, ref) : null;
    if (found) links.push({ kind: "lesson in the app (tap the word to hear it)", url: `${site}/#/lesson/${found.lesson.lesson.id}` });
  }
  return {
    text: clean,
    links,
    note: !ok.ok
      ? `This text can't be spoken as German (${ok.reason === "too-long" ? "longer than 300 characters" : ok.reason === "not-latin" ? "it isn't German text" : "it is empty"}). Send German words or sentences only.`
      : links.length
        ? "Send the learner one of these links to hear native German. Don't read the German aloud in your own voice."
        : "No audio link is configured for this server. Tell the learner to open the DeutschPfad app and tap the word to hear native German; don't read it aloud yourself.",
  };
}

export const lessonResourceMarkdown = (course: LoadedLevel[], ref: string) => {
  const { level, lesson } = need(course, ref);
  // No answer key here: a learner may attach this resource. The key is only in get_exercises.
  return `${lessonMarkdown(level, lesson, { practice: false })}\n\n_Practice questions with answers: use the get_exercises tool (teacher only)._\n`;
};
