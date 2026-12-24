import { describe, expect, it } from "vitest";
import { addDays, dayKey, stepsOf } from "./journey";

describe("days", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("uses the local calendar day", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

it("lessons without words skip the Words step", () => {
  expect(stepsOf({ words: [] })).toEqual(["phrases", "grammar", "practice", "done"]);
  expect(stepsOf({ words: [1] })[0]).toBe("words");
});
