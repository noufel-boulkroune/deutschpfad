import { describe, expect, it } from "vitest";
import { addDays, currentStreak, stepsOf, touchStreak } from "./journey";

describe("streak", () => {
  it("counts consecutive days and resets after a gap", () => {
    let s = { last: "", count: 0 };
    s = touchStreak(s, "2026-12-13");
    s = touchStreak(s, "2026-12-14");
    s = touchStreak(s, "2026-12-14");
    expect(s.count).toBe(2);
    expect(currentStreak(s, "2026-12-15")).toBe(2);
    expect(currentStreak(s, "2026-12-16")).toBe(0);
    expect(touchStreak(s, "2026-12-17").count).toBe(1);
  });
  it("adds days across months", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

it("lessons without words skip the Words step", () => {
  expect(stepsOf({ words: [] })).toEqual(["phrases", "grammar", "practice", "done"]);
  expect(stepsOf({ words: [1] })[0]).toBe("words");
});
