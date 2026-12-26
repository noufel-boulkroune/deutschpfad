import { expect, it } from "vitest";
import { getLessons } from "../content";
import { buildCheck, buildQuickCheck, checkPassed, CHECK_SIZE, QUICK_PER_LESSON, QUICK_SIZE } from "./check";

it("a topic check has 5 quick questions, no speaking, and never repeats an answer", () => {
  for (const { lesson } of getLessons()) {
    const q = buildCheck(lesson, () => 0.3);
    expect(q.length, lesson.id).toBeGreaterThan(0);
    expect(q.length).toBeLessThanOrEqual(CHECK_SIZE);
    expect(q.every((x) => x.ex.type !== "speak")).toBe(true);
    expect(new Set(q.map((x) => x.key)).size).toBe(q.length);
    for (const x of q) if (x.ex.type === "listen") expect(x.ex.answer).toBeGreaterThanOrEqual(0);
  }
});

it("80% or more passes", () => {
  expect(checkPassed(80)).toBe(true);
  expect(checkPassed(79)).toBe(false);
});

it("quick check before skipping: 5 questions per lesson, 2 per lesson for a Stunde, no speaking", async () => {
  const { getLevel } = await import("../content");
  for (const { lesson } of getLessons()) {
    const q = buildQuickCheck([lesson], Math.random);
    expect(q.length, lesson.id).toBe(QUICK_SIZE);
    expect(q.every((x) => x.ex.type !== "speak")).toBe(true);
    expect(new Set(q.map((x) => x.key)).size).toBe(q.length);
  }
  for (const u of getLevel()!.units) {
    const ls = u.lessons.map((l) => getLessons().find((p) => p.lesson.id === l.id)!.lesson);
    const q = buildQuickCheck(ls, () => 0.5);
    expect(q.length, u.id).toBe(ls.length === 1 ? QUICK_SIZE : ls.length * QUICK_PER_LESSON);
  }
});
