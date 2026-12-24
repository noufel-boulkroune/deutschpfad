import { expect, it } from "vitest";
import { getLessons } from "../content";
import { buildCheck, checkPassed, CHECK_SIZE } from "./check";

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
