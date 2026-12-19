import { describe, expect, it } from "vitest";
import { getLesson, getLessons } from "../content";
import { aiLink, lessonPrompt, MAX_ENCODED, MAX_PROMPT } from "./aiPrompt";

const hallo = getLesson("a11-02")!.lesson;

describe("lessonPrompt", () => {
  it("stays under the prefill limit for every lesson, in both languages", () => {
    for (const { lesson } of getLessons()) for (const lang of ["en", "ar"] as const) {
      const p = lessonPrompt(lesson, lang);
      expect(p.length, `${lesson.id} ${lang}`).toBeLessThanOrEqual(MAX_PROMPT);
      expect(encodeURIComponent(p).length, `${lesson.id} ${lang} encoded`).toBeLessThanOrEqual(MAX_ENCODED);
      expect(aiLink("chatgpt", p).prefilled, `${lesson.id} ${lang}`).toBe(true);
    }
  });
  it("is a teacher prompt: one question at a time, correct every mistake, no early answers", () => {
    const p = lessonPrompt(hallo, "en");
    expect(p).toContain(hallo.title);
    expect(p).toMatch(/ONE at a time/);
    expect(p).toMatch(/Correct every mistake: first the corrected German/);
    expect(p).toMatch(/never reveal answers early/);
    expect(p).toContain("Guten Morgen! = Good morning!");
    expect(p).toMatch(/\d\) Wie heißt du\?/);
    expect(p).toMatch(/keep every message short/);
  });
  it("words are taught learn-first: German + meaning first, recognition, recall only at the end", () => {
    const p = lessonPrompt(hallo, "en");
    expect(p).toMatch(/learn first: write the German word and its meaning, I repeat it/);
    expect(p).toMatch(/only at the very end/);
    expect(lessonPrompt(hallo, "ar")).toMatch(/التعلّم أولًا/);
  });
  it("lessons without words start at Step 1 with the sentences", () => {
    const p = lessonPrompt({ ...hallo, words: [] }, "en");
    expect(p).toContain("Step 1 — then give me these sentences");
    expect(p).not.toContain("Step 2");
  });
  it("explains in Arabic for Arabic learners", () => {
    const p = lessonPrompt(hallo, "ar");
    expect(p).toContain("بالعربية");
    expect(p).toContain("Guten Morgen! = صباح الخير!");
  });
  it("trims words and phrases to fit instead of cutting the rules", () => {
    const big = { ...hallo, words: Array.from({ length: 200 }, (_, i) => ({ de: `Wort${i}`, en: `word ${i}`, ar: `كلمة ${i}` })) };
    const p = lessonPrompt(big, "en");
    expect(p.length).toBeLessThanOrEqual(MAX_PROMPT);
    expect(p).toMatch(/Start now with the first question\.$/);
  });
  it("too-long prompts fall back to copy + paste instead of a risky link", () => {
    expect(aiLink("claude", "ä".repeat(1000))).toEqual({ url: "https://claude.ai/new", prefilled: false });
  });
});

describe("aiLink", () => {
  it("prefills ChatGPT and Claude, copies for Gemini", () => {
    expect(aiLink("chatgpt", "Hallo & tschüss")).toEqual({ url: "https://chatgpt.com/?q=Hallo%20%26%20tsch%C3%BCss", prefilled: true });
    expect(aiLink("claude", "Hi").url).toBe("https://claude.ai/new?q=Hi");
    expect(aiLink("gemini", "Hi")).toEqual({ url: "https://gemini.google.com/app", prefilled: false });
  });
});
