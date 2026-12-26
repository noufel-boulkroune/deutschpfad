import { describe, expect, it } from "vitest";
import { getLessons } from "../content";
import type { Exercise } from "../content/types";
import { MAX_ENCODED, MAX_PROMPT } from "./aiPrompt";
import { correctAnswer, explainLinkPrompt, explainQuestion, explainRequest, grounding, GROUNDING_MAX, targetLabel, type ExplainTarget } from "./explain";

const lesson = getLessons().find((l) => l.lesson.id === "a11-25")!.lesson;
const word: ExplainTarget = { kind: "entry", entry: { de: "der Schlüssel", en: "key", ar: "المفتاح" } };
const grammar: ExplainTarget = { kind: "grammar", section: lesson.grammar[0] };
const fill: Exercise = { type: "fill", prompt: { en: "Ich brauche ___ Stift.", ar: "‏Ich brauche ___ Stift." }, accept: ["einen"] };

describe("Explain this", () => {
  it("grounds the AI in the lesson and forbids invented grammar, in the learner's language", () => {
    const en = explainRequest(grammar, lesson, "en");
    expect(en.system).toContain("Never invent a rule");
    expect(en.system).toContain(lesson.grammar[0].body.en);
    expect(en.system).toContain("3 very short A1 example sentences");
    const ar = explainRequest(word, lesson, "ar");
    expect(ar.system).toContain("لا تخترع");
    expect(ar.question).toContain("der Schlüssel");
    expect(ar.question).toContain("المفتاح");
  });
  it("keeps the grounding small", () => {
    for (const { lesson: l } of getLessons()) expect(grounding(l, "ar").length).toBeLessThanOrEqual(GROUNDING_MAX);
  });
  it("a wrong answer: question, correct answer and the learner's answer", () => {
    const q = explainQuestion({ kind: "mistake", exercise: fill, given: "ein" }, "en");
    expect(q).toContain("Correct answer: einen");
    expect(q).toContain("My answer: ein");
    expect(explainQuestion({ kind: "mistake", exercise: fill }, "en")).not.toContain("My answer");
  });
  it("correct answers of every exercise type are plain text", () => {
    for (const { lesson: l } of getLessons()) for (const ex of l.exercises) expect(correctAnswer(ex, "ar").length, l.id).toBeGreaterThan(0);
    expect(correctAnswer({ type: "order", words: ["Ich", "bin", "müde", "."] })).toBe("Ich bin müde.");
  });
  it("link prompts always fit a URL (no grounding), even for long match exercises", () => {
    for (const { lesson: l } of getLessons()) {
      for (const ex of l.exercises) {
        for (const lang of ["en", "ar"] as const) {
          const p = explainLinkPrompt({ kind: "mistake", exercise: ex }, l, lang);
          expect(p.length).toBeLessThanOrEqual(MAX_PROMPT);
          expect(encodeURIComponent(p).length).toBeLessThanOrEqual(MAX_ENCODED);
        }
      }
    }
    expect(explainLinkPrompt(word, lesson, "en")).toContain("Don't invent grammar rules");
  });
  it("labels name the thing explained", () => {
    expect(targetLabel(word)).toBe("der Schlüssel");
    expect(targetLabel(grammar, "ar")).toBe(lesson.grammar[0].heading.ar);
  });
});
