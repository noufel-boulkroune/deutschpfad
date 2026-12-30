import { describe, expect, it } from "vitest";
import { isTimedPage, stretchSeconds } from "./studyClock";

describe("study clock", () => {
  it("times learning pages only, and not the blocks that time themselves", () => {
    expect(["/lesson/a11-02/practice", "/session/s1", "/speak"].every(isTimedPage)).toBe(true);
    expect(isTimedPage("/listen/s1")).toBe(false);
    expect(["/", "/continue", "/practice/review", "/me/settings"].some(isTimedPage)).toBe(false);
  });
  it("ignores a glance and caps a forgotten tab", () => {
    expect(stretchSeconds(0, 3000)).toBe(0);
    expect(stretchSeconds(0, 90_000)).toBe(90);
    expect(stretchSeconds(0, 3_600_000)).toBe(600);
  });
});
