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
export type PromptLang = "en" | "ar";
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
    rules: "Rules: explain in simple English and keep every message short. Correct every mistake: first the corrected German, then a one-line reason. Wait for my answer before the next question and never reveal answers early. Use only A1 German. Watch for beginner traps: W is said like English V, ei vs ie, er/ihr/du. In voice mode, speak German slowly. Start now with the first question.",
  },
  ar: {
    intro: (title: string, sub: string) => `أنت أستاذ صبور يعلّمني اللغة الألمانية. أنا في بداية التعلّم تمامًا (المستوى A1). درس اليوم: «${title}» (${sub}).`,
    goal: (g: string) => `الهدف: ${g}`,
    words: (n: number) => `الخطوة ${n} — علّمني هذه الكلمات واحدة تلو الأخرى، التعلّم أولًا: اكتب الكلمة الألمانية ومعناها وأنا أكرّرها. ثم اختبرني بالطريقة السهلة: تكتب الألمانية وأنا أقول المعنى. لا تطلب مني الألمانية من المعنى إلا في النهاية:`,
    phrases: (n: number) => `الخطوة ${n} — ثم أعطني هذه الجمل واحدة تلو الأخرى؛ أكتبها (أو أقولها في وضع الصوت) وأنت تصحّحها:`,
    weak: (w: string) => `وأعِد معي أيضًا هذه الكلمات التي أنساها: ${w}.`,
    rules: "القواعد: اشرح بالعربية الفصحى البسيطة واجعل كل رسالة قصيرة. صحّح كل خطأ: أولًا الجملة الألمانية الصحيحة، ثم سبب الخطأ في سطر واحد. انتظر إجابتي قبل السؤال التالي ولا تكشف الإجابات مسبقًا. استعمل ألمانية مستوى A1 فقط. انتبه لأخطاء المبتدئين: W تُنطق مثل V، الفرق بين ei و ie، و er/ihr/du. في وضع الصوت تكلّم الألمانية ببطء. ابدأ الآن بالسؤال الأول.",
  },
} as const;

/** Build the prompt from the first `nw` words and `np` phrases. */
function build(lesson: Lesson, lang: PromptLang, nw: number, np: number, weak: readonly string[] = []): string {
  const t = T[lang];
  const meaning = (e: Entry) => (lang === "ar" ? e.ar : e.en);
  const words = lesson.words.slice(0, nw);
  const phrases = lesson.phrases.slice(0, np);
  const parts = [`${t.intro(lesson.title, lesson.subtitle[lang])}\n${t.goal(lesson.goal[lang])}`];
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
  { id: "chatgpt", name: "ChatGPT" },
  { id: "claude", name: "Claude" },
  { id: "gemini", name: "Gemini" },
];
