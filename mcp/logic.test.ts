import { describe, expect, it } from "vitest";
import { loadCourse } from "../tools/content/load";
import { courseOverview, getExercises, getLesson, lessonResourceMarkdown, NotFound, pronounce, readingPractice, searchGerman, vocabularyQuiz } from "./logic";

const course = loadCourse();

describe("MCP tool logic", () => {
  it("course overview lists units and lessons in class order", () => {
    const o = courseOverview(course);
    expect(o[0].level).toBe("A1.1");
    expect(o[0].units[0].lessons[0].id).toBe("a11-00"); // Stunde 0 first; Grundlagen is an optional section after the Revision
    expect(o[0].units[1].lessons[0].id).toBe("a11-02");
    expect(o[0].vocabularyTopics.length).toBeGreaterThan(5);
  });
  it("get_lesson by title, in English or Arabic, without answer keys", () => {
    const en = getLesson(course, "Woher kommst du?", "en");
    expect(en.words.length).toBeGreaterThan(3);
    expect(JSON.stringify(en)).not.toContain("answer");
    const ar = getLesson(course, en.id, "ar");
    expect(ar.words[0].meaning).toMatch(/[؀-ۿ]/);
  });
  it("unknown lesson → helpful error", () => {
    expect(() => getLesson(course, "Klingonisch", "en")).toThrow(NotFound);
  });
  it("exercises come with an answer key marked teacher-only", () => {
    const x = getExercises(course, "a11-02");
    expect(x.note).toMatch(/teacher only/);
    expect(x.exercises.every((e) => e.question && e.answer)).toBe(true);
    const ar = getExercises(course, "a11-02", "ar");
    expect(ar.exercises.find((e) => e.why)?.why).toMatch(/[\u0600-\u06FF]/);
  });
  it("reading practice separates sentences and key", () => {
    const r = readingPractice(course, "a11-02", "en");
    expect(r.sentences.length).toBe(r.key.length);
    expect(JSON.stringify(r.sentences)).not.toContain("meaning");
  });
  it("vocabulary quiz by lesson, topic or whole course; capped; deterministic with a seed", () => {
    const a = vocabularyQuiz(course, { lesson: "a11-02", count: 5, seed: 7 });
    expect(a.questions).toHaveLength(5);
    expect(vocabularyQuiz(course, { lesson: "a11-02", count: 5, seed: 7 })).toEqual(a);
    expect(vocabularyQuiz(course, { topic: "colors", count: 3, seed: 1 }).source).toBe("Colours");
    expect(vocabularyQuiz(course, { count: 100, seed: 1 }).questions).toHaveLength(30);
    expect(() => vocabularyQuiz(course, { topic: "nope" })).toThrow(NotFound);
    expect(vocabularyQuiz(course, { lesson: "a11-02", topic: "colors", count: 2 }).note).toMatch(/uses the lesson/);
    // unseeded quizzes vary
    // learn first: the default quiz shows German and asks for the meaning; recall is opt-in
    const rec = vocabularyQuiz(course, { topic: "colors", count: 3, seed: 2 });
    expect(rec.direction).toBe("recognise");
    expect(Object.keys(rec.questions[0])).toEqual(["n", "german"]);
    const recall = vocabularyQuiz(course, { topic: "colors", count: 3, seed: 2, direction: "recall" });
    expect(Object.keys(recall.questions[0])).toEqual(["n", "meaning"]);
    expect(recall.key.map((k) => (k as { german: string }).german)).toEqual(rec.questions.map((q) => (q as { german: string }).german));
    const runs = new Set(Array.from({ length: 5 }, () => JSON.stringify(vocabularyQuiz(course, { count: 5 }).key)));
    expect(runs.size).toBeGreaterThan(1);
  });
  it("search works in German, English and Arabic", () => {
    expect(searchGerman(course, "Wasser").some((r) => r.german === "Wasser")).toBe(true);
    expect(searchGerman(course, "water").some((r) => r.german === "Wasser")).toBe(true);
    expect(searchGerman(course, "ماء").some((r) => r.german === "Wasser")).toBe(true);
    expect(searchGerman(course, "")).toEqual([]);
  });
  it("pronounce links to native German audio and never asks the AI to read aloud", () => {
    const p = pronounce(course, "Wie heißt du?", { ttsUrl: "https://tts.example", siteUrl: "https://dp.example" });
    expect(p.links[0].url).toBe("https://tts.example/tts?text=Wie%20hei%C3%9Ft%20du%3F&rate=normal");
    expect(p.links.some((l) => l.url.startsWith("https://dp.example/#/lesson/"))).toBe(true);
    expect(pronounce(course, "Hallo", {}).note).toMatch(/don't read it aloud/);
    expect(pronounce(course, "مرحبا", { ttsUrl: "https://tts.example" })).toMatchObject({ links: [], note: expect.stringMatching(/isn't German/) });
  });
  it("lesson resources are Markdown", () => {
    const md = lessonResourceMarkdown(course, "a11-02");
    expect(md).toContain("| German | English | العربية |");
    expect(md).toContain("get_exercises"); // answers are not in the resource
    expect(md).not.toContain("### Practice");
  });
});
