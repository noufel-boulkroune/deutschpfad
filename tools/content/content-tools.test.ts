import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { findLesson, loadCourse } from "./load";
import { exerciseText, lessonMarkdown } from "./markdown";

const course = loadCourse();

describe("content loader", () => {
  it("loads the ready level with lessons in the teacher's order", () => {
    expect(course.map((l) => l.level.id)).toEqual(["A1.1"]);
    const a = course[0];
    expect(a.slug).toBe("a1-1");
    expect(a.lessons[0].lesson.id).toBe("a11-00"); // Stunde 0 first (owner decision 2026-12-28)
    expect(a.lessons.findIndex((l) => l.lesson.id === "a11-g01")).toBeGreaterThan(a.lessons.findIndex((l) => l.lesson.id === "a11-18")); // Big ideas after the Revision
    expect(a.lessons.length).toBeGreaterThan(15);
    expect(new Set(a.lessons.map((l) => l.slug)).size).toBe(a.lessons.length);
    expect(a.topics.length).toBeGreaterThan(5);
  });
  it("finds lessons by id, slug or title", () => {
    expect(findLesson(course, "a11-02")?.lesson.lesson.id).toBe("a11-02");
    const woher = course[0].lessons.find((l) => /Woher/.test(l.lesson.title))!;
    expect(findLesson(course, woher.slug)?.lesson.lesson.id).toBe(woher.lesson.id);
    expect(findLesson(course, "woher kommst du")?.lesson.lesson.id).toBe(woher.lesson.id);
    expect(findLesson(course, "nope")).toBeNull();
  });
});

describe("markdown", () => {
  it("renders a lesson with German | English | Arabic and practice answers", () => {
    const md = lessonMarkdown(course[0], course[0].lessons[2]);
    expect(md).toContain("| German | English | العربية |");
    expect(md).toContain("### Practice");
    expect(md).toMatch(/→ \*\*/);
  });
  it("every exercise type has a question and an answer", () => {
    for (const l of course[0].lessons) for (const ex of l.lesson.exercises) {
      const { question, answer } = exerciseText(ex);
      expect(question.length, l.lesson.id).toBeGreaterThan(3);
      expect(answer.length, l.lesson.id).toBeGreaterThan(0);
    }
  });
  it("never contains private class material", () => {
    const all = course.flatMap((lv) => lv.lessons.map((l) => lessonMarkdown(lv, l))).join("\n");
    expect(all).not.toMatch(/awesomescreenshot|class-private|CLASS_LOCKED/);
    let keys: string[] = [];
    try { keys = Object.values(JSON.parse(readFileSync("private/videos.json", "utf8")) as Record<string, string>).flatMap((u) => u.match(/video\/(\d+)\?key=([a-f0-9]+)/)?.slice(1) ?? []); } catch { /* no private file (CI) */ }
    for (const k of keys) expect(all.includes(k)).toBe(false);
  });
});
