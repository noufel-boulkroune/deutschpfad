import { describe, expect, it } from "vitest";
import { daysAway, finishDate, minutesFor, newWordsPerBlock, suggestNewWords } from "./plan";

describe("plan", () => {
  it("finish date: counts only study days, today included", () => {
    // 2026-12-21 is a Monday. Mon + Wed, 30 min: 90 min → Mon 21, Wed 23, Mon 28.
    expect(finishDate(90, { days: [1, 3], minutes: 30 }, "2026-12-21")).toBe("2026-12-28");
    expect(finishDate(30, { days: [1, 3], minutes: 30 }, "2026-12-22")).toBe("2026-12-23");
    expect(finishDate(0, { days: [1], minutes: 30 }, "2026-12-22")).toBe("2026-12-22");
    expect(finishDate(60, { days: [], minutes: 30 })).toBeNull();
    expect(finishDate(60, null)).toBeNull();
  });
  it("time includes reviews", () => {
    expect(minutesFor(10)).toBe(Math.round(10 * 5 * 1.35));
  });
});

describe("new words per block", () => {
  const days = (answers: number, correct: number) => ({ "2026-12-23": { answers, correct } });
  it("follows recent accuracy, 4 with too little data", () => {
    expect(suggestNewWords({}, 0, "2026-12-24").n).toBe(4);
    expect(suggestNewWords(days(5, 5), 0, "2026-12-24")).toEqual({ n: 4, accuracy: null });
    expect(suggestNewWords(days(20, 19), 0, "2026-12-24").n).toBe(5);
    expect(suggestNewWords(days(20, 16), 0, "2026-12-24").n).toBe(4);
    expect(suggestNewWords(days(20, 13), 0, "2026-12-24").n).toBe(3);
    expect(suggestNewWords(days(20, 8), 0, "2026-12-24").n).toBe(2);
  });
  it("one fewer when many words wait after a break, never below 2", () => {
    expect(suggestNewWords(days(20, 19), 40, "2026-12-24").n).toBe(4);
    expect(suggestNewWords(days(20, 8), 40, "2026-12-24").n).toBe(2);
  });
  it("only the last 7 days count", () => {
    expect(suggestNewWords({ "2026-12-01": { answers: 50, correct: 10 } }, 0, "2026-12-24").accuracy).toBeNull();
  });
  it("the learner's choice wins, clamped to 2–5", () => {
    expect(newWordsPerBlock(null, 3)).toBe(3);
    expect(newWordsPerBlock(5, 3)).toBe(5);
    expect(newWordsPerBlock(9, 3)).toBe(5);
  });
  it("days away (for a friendly welcome back)", () => {
    expect(daysAway({}, "2026-12-24")).toBeNull();
    expect(daysAway({ "2026-12-20": { blocks: 1 }, "2026-12-24": { blocks: 2 } }, "2026-12-24")).toBe(4);
    expect(daysAway({ "2026-12-23": { blocks: 0, answers: 0, newCards: 0 } }, "2026-12-24")).toBeNull();
  });
});
