/**
 * "Explain this" (U2.2): prompts for a short teacher explanation of a word, phrase, grammar box
 * or a wrong answer. Pure, unit tested.
 *
 * - Private Claude copy / own AI key: `explainRequest` — the AI gets the lesson's own content
 *   (grounding) and must not invent grammar; it answers in the learner's language with 3 examples,
 *   then the learner may ask follow-up questions.
 * - Public site without AI: the static explanation (shown by the view) + `explainLinkPrompt` for
 *   the "Practise with your AI" buttons (≤ MAX_PROMPT, fits a URL).
 */
import type { Entry, Exercise, GrammarSection, Lesson, Localized } from "../content/types";
import { MAX_ENCODED, MAX_PROMPT, type PromptLang } from "./aiPrompt";

export type ExplainTarget =
  | { kind: "entry"; entry: Entry }
  | { kind: "grammar"; section: GrammarSection }
  | { kind: "mistake"; exercise: Exercise; given?: string };

const loc = (x: Localized | string, lang: PromptLang) => (typeof x === "string" ? x : x[lang] || x.en);

/** The right answer of an exercise as plain text (for the explanation and the prompt). */
export function correctAnswer(ex: Exercise, lang: PromptLang = "en"): string {
  switch (ex.type) {
    case "choice": case "listen": return loc(ex.options[ex.answer], lang);
    case "fill": return ex.accept[0] ?? "";
    case "order": return ex.words.join(" ").replace(/ ([.?!,;:])/g, "$1");
    case "match": return ex.pairs.map((p) => `${p.de} = ${p[lang] || p.en}`).join("; ");
    case "speak": return ex.text;
    case "dictation": return ex.text;
    case "pairs": case "picture": return ex.options[ex.answer];
    case "sort": return ex.nouns.join(", ");
    case "mistake": return ex.correct;
    case "conjugate": return ex.rows.map((r) => `${r.person} ${r.form}`).join(", ");
    case "dialogue": return ex.questions.map((q) => loc(q.options[q.answer], lang)).join(" · ");
    case "write": return ex.model;
  }
}

/** The question of an exercise as plain text. */
export function exerciseQuestion(ex: Exercise, lang: PromptLang = "en"): string {
  switch (ex.type) {
    case "choice": return `${loc(ex.prompt, lang)} (${ex.options.map((o) => loc(o, lang)).join(" / ")})`;
    case "listen": return `🔊 ${ex.audio} (${ex.options.map((o) => loc(o, lang)).join(" / ")})`;
    case "fill": return loc(ex.prompt, lang);
    case "order": return ex.translation ? loc(ex.translation, lang) : ex.words.filter((w) => !/^[.?!,;:]$/.test(w)).join(" · ");
    case "match": return ex.pairs.map((p) => p.de).join(", ");
    case "speak": return ex.text;
    case "dictation": return { ar: "اكتب ما تسمعه", fr: "Écrivez ce que vous entendez", en: "Write what you hear" }[lang];
    case "pairs": return `🔊 ${ex.options.join(" / ")}`;
    case "sort": return `der / die / das: ${ex.nouns.map((n) => n.replace(/^(der|die|das)\s+/, "")).join(", ")}`;
    case "mistake": return ex.words.join(" ").replace(/ ([.?!,;:])/g, "$1");
    case "conjugate": return ex.verb;
    case "picture": return `${ex.visual.kind === "image" ? { ar: "صورة", fr: "une image", en: "a picture" }[lang] : ex.visual.value} (${ex.options.join(" / ")})`;
    case "dialogue": return ex.lines.map((l) => `${l.speaker}: ${l.de}`).join(" ");
    case "write": return loc(ex.task, lang);
  }
}

/** One line naming what is explained (used in the panel title and the prompts). */
export function targetLabel(t: ExplainTarget, lang: PromptLang = "en"): string {
  if (t.kind === "entry") return t.entry.de;
  if (t.kind === "grammar") return loc(t.section.heading, lang);
  return correctAnswer(t.exercise, lang);
}

const T = {
  en: {
    role: "You are a patient German teacher for a complete beginner (level A1). Answer in simple English.",
    rules: [
      "Use ONLY the lesson content below as your source for grammar rules. Never invent a rule; if something isn't covered, say so briefly and point to the lesson.",
      "Keep it short: at most 6 short lines, then exactly 3 very short A1 example sentences in German, each with its meaning.",
      "Plain text only: no headings, tables, links or code. German words stay in German.",
      "If the learner asks a follow-up question, answer it the same way (short, grounded in the lesson).",
    ],
    lesson: "Lesson content",
    entry: (de: string, m: string) => `Explain the German "${de}" (= ${m}): what it means, when to use it, how to say it, and any trap for a beginner.`,
    grammar: (h: string) => `Explain this grammar point simply: "${h}".`,
    mistake: (q: string, a: string, g?: string) => `I answered an exercise wrong. Question: ${q}. Correct answer: ${a}.${g ? ` My answer: ${g}.` : ""} Explain why the correct answer is right${g ? " and what was wrong in mine" : ""}.`,
    link: "Explain it in simple English for a complete beginner (A1), in at most 6 short lines, then give 3 very short example sentences in German with their meaning. Don't invent grammar rules. Then ask me if I have a question.",
  },
  fr: {
    role: "Tu es un professeur d'allemand patient pour un vrai débutant (niveau A1). Réponds en français simple.",
    rules: [
      "Appuie-toi UNIQUEMENT sur le contenu de la leçon ci-dessous pour les règles de grammaire. N'invente jamais de règle ; si un point n'est pas couvert, dis-le brièvement et renvoie à la leçon.",
      "Sois bref : 6 lignes courtes au plus, puis exactement 3 phrases d'exemple A1 très courtes en allemand, avec leur sens.",
      "Texte brut seulement : pas de titres, tableaux, liens ni code. Les mots allemands restent en allemand.",
      "Si l'élève pose une autre question, réponds de la même façon (court, fondé sur la leçon).",
    ],
    lesson: "Contenu de la leçon",
    entry: (de: string, m: string) => `Explique l'allemand « ${de} » (= ${m}) : le sens, quand l'utiliser, comment le dire et le piège pour un débutant.`,
    grammar: (h: string) => `Explique simplement ce point de grammaire : « ${h} ».`,
    mistake: (q: string, a: string, g?: string) => `J'ai raté un exercice. Question : ${q}. Bonne réponse : ${a}.${g ? ` Ma réponse : ${g}.` : ""} Explique pourquoi la bonne réponse est juste${g ? " et ce qui était faux dans la mienne" : ""}.`,
    link: "Explique-le en français simple pour un vrai débutant (A1), en 6 lignes courtes au plus, puis donne 3 phrases d'exemple très courtes en allemand avec leur sens. N'invente pas de règles. Ensuite, demande-moi si j'ai une question.",
  },
  ar: {
    role: "أنت أستاذ صبور يعلّم اللغة الألمانية لمبتدئ تمامًا (المستوى A1). أجب بالعربية الفصحى البسيطة.",
    rules: [
      "استعمل محتوى الدرس أدناه فقط مصدرًا لقواعد اللغة. لا تخترع أي قاعدة؛ وإن لم يكن الأمر مشروحًا فقل ذلك باختصار وأحِل إلى الدرس.",
      "اختصر: ستة أسطر قصيرة على الأكثر، ثم ثلاث جمل ألمانية قصيرة جدًا من مستوى A1 مع معناها.",
      "نص عادي فقط: بلا عناوين أو جداول أو روابط أو أكواد. الكلمات الألمانية تبقى بالألمانية.",
      "إذا طرح المتعلّم سؤالًا إضافيًا فأجب بالطريقة نفسها (باختصار ومن محتوى الدرس).",
    ],
    lesson: "محتوى الدرس",
    entry: (de: string, m: string) => `اشرح العبارة الألمانية «${de}» (= ${m}): معناها، ومتى تُستعمل، وكيف تُنطق، وأي فخّ قد يقع فيه المبتدئ.`,
    grammar: (h: string) => `اشرح هذه النقطة النحوية ببساطة: «${h}».`,
    mistake: (q: string, a: string, g?: string) => `أخطأت في تمرين. السؤال: ${q}. الإجابة الصحيحة: ${a}.${g ? ` إجابتي: ${g}.` : ""} اشرح لماذا الإجابة الصحيحة صحيحة${g ? " وما الخطأ في إجابتي" : ""}.`,
    link: "اشرح ذلك بالعربية الفصحى البسيطة لمبتدئ تمامًا (A1) في ستة أسطر قصيرة على الأكثر، ثم أعطني ثلاث جمل ألمانية قصيرة جدًا مع معناها. لا تخترع قواعد. ثم اسألني إن كان لديّ سؤال.",
  },
} as const;

/** The question the learner asks about the target, in their language. */
export function explainQuestion(t: ExplainTarget, lang: PromptLang): string {
  const s = T[lang];
  if (t.kind === "entry") return s.entry(t.entry.de, t.entry[lang] || t.entry.en);
  if (t.kind === "grammar") return s.grammar(loc(t.section.heading, lang));
  const g = t.given?.trim();
  return s.mistake(exerciseQuestion(t.exercise, lang), correctAnswer(t.exercise, lang), g || undefined);
}

/** Max characters of lesson content sent along (keeps answers grounded and costs small). */
export const GROUNDING_MAX = 3500;

/** The lesson content the AI may rely on: goal, grammar (EN — the rules), words and phrases. */
export function grounding(lesson: Pick<Lesson, "title" | "goal" | "grammar" | "words" | "phrases">, lang: PromptLang): string {
  const lines = [`# ${lesson.title} — ${lesson.goal.en}`];
  for (const g of lesson.grammar) {
    lines.push(`## ${g.heading.en}`, g.body.en);
    if (g.table) lines.push(...g.table.rows.map((r) => r.join(" | ")));
  }
  const m = (e: Entry) => `${e.de} = ${e[lang] || e.en}`;
  if (lesson.words.length) lines.push("## Words", lesson.words.map(m).join("; "));
  if (lesson.phrases.length) lines.push("## Phrases", ...lesson.phrases.map(m));
  const text = lines.join("\n");
  return text.length <= GROUNDING_MAX ? text : text.slice(0, GROUNDING_MAX - 1) + "…";
}

/** System instructions + the first user message for the AI explanation (Claude in the private copy, or the learner's own key). */
export function explainRequest(t: ExplainTarget, lesson: Pick<Lesson, "title" | "goal" | "grammar" | "words" | "phrases"> | null, lang: PromptLang): { system: string; question: string } {
  const s = T[lang];
  const parts = [s.role, ...s.rules.map((r) => `- ${r}`)];
  if (lesson) parts.push(`${s.lesson}:\n${grounding(lesson, lang)}`);
  return { system: parts.join("\n"), question: explainQuestion(t, lang) };
}

const fits = (p: string) => p.length <= MAX_PROMPT && encodeURIComponent(p).length <= MAX_ENCODED;

/** A self-contained prompt for ChatGPT / Claude / Gemini links (no grounding: it must fit a URL). */
export function explainLinkPrompt(t: ExplainTarget, lesson: Pick<Lesson, "title"> | null, lang: PromptLang): string {
  const s = T[lang];
  const head = lesson ? { ar: `(من درس «${lesson.title}»)`, fr: `(de la leçon « ${lesson.title} »)`, en: `(from the lesson "${lesson.title}")` }[lang] : "";
  let q = explainQuestion(t, lang);
  let p = [q, head, s.link].filter(Boolean).join("\n");
  // Long exercises (match lists): shorten the question, never the instructions.
  while (!fits(p) && q.length > 40) { q = q.slice(0, Math.floor(q.length * 0.8)) + "…"; p = [q, head, s.link].filter(Boolean).join("\n"); }
  return p;
}

/** Writing task (U3.2): ask the AI to correct the learner's text, grounded in the task and model answer. */
export function writeCorrectionRequest(task: string, model: string, text: string, lang: PromptLang): { system: string; question: string } {
  const system = lang === "fr"
    ? `Tu es un professeur d'allemand patient pour un débutant (A1). Corrige le texte : d'abord tout le texte allemand corrigé, puis une ligne courte en français simple par erreur pour dire pourquoi. S'il n'y a pas d'erreur, dis-le et félicite brièvement. N'invente pas de règles et n'ajoute pas de vocabulaire au-delà de A1. Texte brut seulement.\nTâche : ${task}\nModèle pour comparer : ${model}`
    : lang === "ar"
    ? `أنت أستاذ ألمانية صبور لمبتدئ (A1). صحّح نصّ المتعلّم: اكتب أولًا النص الألماني المصحَّح كاملًا، ثم لكل خطأ سطرًا واحدًا بالعربية البسيطة يشرح السبب. إن لم توجد أخطاء فقل ذلك وامدح باختصار. لا تخترع قواعد ولا تضف كلمات خارج مستوى A1. نص عادي فقط.\nالمهمة: ${task}\nإجابة نموذجية للمقارنة: ${model}`
    : `You are a patient German teacher for a beginner (A1). Correct the learner's text: first the full corrected German text, then one short line in simple English per mistake explaining why. If there are no mistakes, say so and praise briefly. Don't invent rules or add vocabulary beyond A1. Plain text only.\nTask: ${task}\nModel answer for comparison: ${model}`;
  return { system, question: text.trim() };
}
