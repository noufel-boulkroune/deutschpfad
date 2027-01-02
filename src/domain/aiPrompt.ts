/**
 * "Practise with your AI": a teacher prompt for the learner's own ChatGPT, Claude
 * or Gemini — no AI cost for us. Pure, unit tested; used by the app (AskAI) and
 * the static study pages.
 *
 * Prefill links have a length limit, so prompts stay under MAX_PROMPT characters:
 * words and phrases are trimmed to fit.
 */
import type { Entry, Lesson } from "../content/types";

export type AiProvider = "chatgpt" | "claude" | "gemini";
export type PromptLang = "en" | "ar" | "fr";
export const MAX_PROMPT = 1400;
/** Prefill links aren't documented to have a limit; stay safe: <= 4,000 URL-encoded characters (Arabic encodes ~4x longer). */
export const MAX_ENCODED = 4000;

const T = {
  en: {
    intro: (title: string, sub: string) => `You are my patient German teacher. I am a complete beginner (A1). Today's lesson: "${title}" (${sub}).`,
    goal: (g: string) => `My goal: ${g}`,
    words: (n: number) => `Step ${n} — teach me these words ONE at a time, learn first: write the German word and its meaning, I repeat it. Then quiz me the easy way: you write the German, I say the meaning. Ask for the German from the meaning only at the very end:`,
    phrases: (n: number) => `Step ${n} — then give me these sentences one at a time; I type them (or say them in voice mode) and you check:`,
    weak: (w: string) => `Also bring back these words I keep forgetting: ${w}.`,
    rules: "Rules: speaking practice. Speak German slowly, A1 only; keep every message short. Correct every mistake: first the corrected German, said aloud, I repeat it. Fix wrong sounds (W as V, ei/ie, ch, ü). Explain in simple English only if needed. Wait for my answer and never reveal answers early. Start now with the first question.",
  },
  fr: {
    intro: (title: string, sub: string) => `Tu es mon professeur d'allemand, patient. Je suis un vrai débutant (A1). Leçon du jour : « ${title} » (${sub}).`,
    goal: (g: string) => `Mon objectif : ${g}`,
    words: (n: number) => `Étape ${n} — apprends-moi ces mots UN par un : écris le mot allemand et son sens, je le répète. Puis interroge-moi : tu écris l'allemand, je dis le sens. L'inverse seulement à la toute fin :`,
    phrases: (n: number) => `Étape ${n} — puis donne-moi ces phrases une par une ; je les écris (ou je les dis en mode vocal) et tu vérifies :`,
    weak: (w: string) => `Reprends aussi ces mots que j'oublie souvent : ${w}.`,
    rules: "Règles : pratique orale. Parle allemand lentement, niveau A1 ; messages courts. Corrige chaque erreur : d'abord l'allemand correct à voix haute, je le répète. Corrige la prononciation (W comme V, ei/ie, ch, ü). Explique en français simple si besoin. Attends ma réponse, ne la donne jamais d'avance. Commence par la première question.",
  },
  ar: {
    intro: (title: string, sub: string) => `أنت أستاذ صبور يعلّمني اللغة الألمانية. أنا في بداية التعلّم تمامًا (المستوى A1). درس اليوم: «${title}» (${sub}).`,
    goal: (g: string) => `الهدف: ${g}`,
    words: (n: number) => `الخطوة ${n} — علّمني هذه الكلمات واحدة تلو الأخرى، التعلّم أولًا: اكتب الكلمة الألمانية ومعناها وأنا أكرّرها. ثم اختبرني بالطريقة السهلة: تكتب الألمانية وأنا أقول المعنى. لا تطلب مني الألمانية من المعنى إلا في النهاية:`,
    phrases: (n: number) => `الخطوة ${n} — ثم أعطني هذه الجمل واحدة تلو الأخرى؛ أكتبها (أو أقولها في وضع الصوت) وأنت تصحّحها:`,
    weak: (w: string) => `وأعِد معي أيضًا هذه الكلمات التي أنساها: ${w}.`,
    rules: "القواعد: تدريب محادثة. تكلّم الألمانية ببطء (A1 فقط) واجعل كل رسالة قصيرة. صحّح كل خطأ: قل الصحيح بالألمانية بصوتك وأنا أكرّره. صحّح النطق (W مثل V، ei/ie، ch، ü). اشرح بالعربية عند الحاجة فقط. انتظر إجابتي ولا تكشف الإجابات مسبقًا. ابدأ الآن بالسؤال الأول.",
  },
} as const;

/** Build the prompt from the first `nw` words and `np` phrases. */
function build(lesson: Lesson, lang: PromptLang, nw: number, np: number, weak: readonly string[] = []): string {
  const t = T[lang];
  const meaning = (e: Entry) => (e[lang] || e.en);
  const words = lesson.words.slice(0, nw);
  const phrases = lesson.phrases.slice(0, np);
  const parts = [`${t.intro(lesson.title, lesson.subtitle[lang] || lesson.subtitle.en)}\n${t.goal(lesson.goal[lang] || lesson.goal.en)}`];
  if (words.length) parts.push(`${t.words(1)}\n${words.map((e) => `${e.de} = ${meaning(e)}`).join("; ")}`);
  if (phrases.length) parts.push(`${t.phrases(words.length ? 2 : 1)}\n${phrases.map((e, i) => `${i + 1}) ${e.de}`).join("\n")}`);
  if (weak.length) parts.push(t.weak(weak.join(", ")));
  parts.push(t.rules);
  return parts.join("\n\n");
}

const fits = (p: string) => p.length <= MAX_PROMPT && encodeURIComponent(p).length <= MAX_ENCODED;

/**
 * A complete teacher prompt for a lesson, in the learner's language: at most MAX_PROMPT
 * characters and MAX_ENCODED once URL-encoded. Words and phrases are trimmed to fit,
 * never the instructions.
 */
export function lessonPrompt(lesson: Lesson, lang: PromptLang = "en", opts: { weakWords?: readonly string[] } = {}): string {
  let nw = lesson.words.length, np = lesson.phrases.length;
  const weak = (opts.weakWords ?? []).slice(0, 8);
  let p = build(lesson, lang, nw, np, weak);
  while (!fits(p) && (nw > 0 || np > 0)) {
    if (np > 3 && (np >= nw / 2 || nw <= 4)) np--;
    else if (nw > 4) nw--;
    else if (np > 0) np--;
    else nw--;
    p = build(lesson, lang, nw, np, weak);
  }
  return p;
}

/**
 * Where to open the prompt. ChatGPT and Claude accept it in the URL (prefilled);
 * Gemini doesn't, so the prompt is copied and the learner pastes it.
 */
export function aiLink(provider: AiProvider, prompt: string): { url: string; prefilled: boolean } {
  const q = encodeURIComponent(prompt);
  if (q.length > MAX_ENCODED && provider !== "gemini") {
    return { url: provider === "chatgpt" ? "https://chatgpt.com/" : "https://claude.ai/new", prefilled: false }; // too long to prefill safely: copy + paste
  }
  switch (provider) {
    case "chatgpt": return { url: `https://chatgpt.com/?q=${q}`, prefilled: true };
    case "claude": return { url: `https://claude.ai/new?q=${q}`, prefilled: true };
    case "gemini": return { url: "https://gemini.google.com/app", prefilled: false };
  }
}

export const AI_PROVIDERS: { id: AiProvider; name: string }[] = [
  { id: "claude", name: "Claude" },
  { id: "chatgpt", name: "ChatGPT" },
  { id: "gemini", name: "Gemini" },
];
