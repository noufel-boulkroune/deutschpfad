import { beforeAll, describe, expect, it } from "vitest";
import { initSrs, newCard } from "../domain/srs";
import { addKnownCards, markSkipAsked, passLessons, skipLessons, unskipLessons } from "./skip";
import type { LessonProgress } from "./types";

beforeAll(() => initSrs());
const DAY = 864e5;

describe("skip lessons", () => {
  it("skips lessons, never a lesson already done, and keeps other progress", () => {
    const before: Record<string, LessonProgress> = { a: { step: 0, done: true, best: 90 }, b: { step: 2, done: false, best: 0 } };
    const out = skipLessons(before, ["a", "b", "c"], 100);
    expect(out.a).toEqual(before.a);
    expect(out.b).toMatchObject({ step: 2, skipped: 100 });
    expect(out.c).toMatchObject({ step: 0, done: false, skipped: 100 });
  });
  it("undo brings back exactly the progress from before the skip", () => {
    const skipped = skipLessons({ b: { step: 2, done: false, best: 40 } }, ["b", "c"], 100);
    const one = unskipLessons(skipped, ["c"], 200);
    expect(one.c.skipped).toBeUndefined();
    expect(one.b.skipped).toBe(100);
    const all = unskipLessons(skipped, null, 200);
    expect(all.b).toMatchObject({ step: 2, best: 40 });
    expect(Object.values(all).some((l) => l.skipped)).toBe(false);
  });
  it("a passed quick check marks the lessons done with that score", () => {
    const out = passLessons({ a: { step: 0, done: false, best: 0, skipped: 5 } }, ["a", "b"], 80, 100);
    expect(out.a).toMatchObject({ done: true, known: true, best: 80, completedAt: 100 });
    expect(out.a.skipped).toBeUndefined();
    expect(out.b).toMatchObject({ done: true, best: 80 });
  });
  it("don't ask again", () => {
    expect(markSkipAsked({}, "x", 1).x).toMatchObject({ skipAsked: true, done: false });
  });
  it("words added as already known: stage 3, long first interval; stronger cards untouched", () => {
    const t = Date.now();
    const strong = { ...newCard(t), stage: 4 as const, due: t + 99 * DAY };
    const cards = addKnownCards({ "w:b": strong, "w:c": { ...newCard(t), stage: 1 as const } }, ["w:a", "w:b", "w:c"], t, "2026-12-26");
    expect(cards["w:a"].stage).toBe(3);
    expect(cards["w:a"].due - t).toBeGreaterThan(7 * DAY);
    expect(cards["w:c"].stage).toBe(3);
    expect(cards["w:b"]).toBe(strong);
  });
});
