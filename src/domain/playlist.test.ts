import { describe, expect, it } from "vitest";
import { clampLine, IDLE, lineCounter, nextLine, nextSpeed, playFrom, prevLine } from "./playlist";

describe("player bar rules", () => {
  it("Play starts at the first line, or again at the paused line", () => {
    expect(playFrom(IDLE, 5)).toBe(0);
    expect(playFrom({ status: "paused", index: 3 }, 5)).toBe(3);
    expect(playFrom({ status: "paused", index: 9 }, 5)).toBe(4);
  });
  it("prev stays on the first line; next ends after the last", () => {
    expect(prevLine({ status: "playing", index: 0 }, 5)).toBe(0);
    expect(prevLine({ status: "playing", index: 3 }, 5)).toBe(2);
    expect(nextLine(IDLE, 5)).toBe(0);
    expect(nextLine({ status: "playing", index: 3 }, 5)).toBe(4);
    expect(nextLine({ status: "playing", index: 4 }, 5)).toBeNull();
  });
  it("speed toggles 1× ↔ 0.75×", () => {
    expect(nextSpeed(1)).toBe(0.75);
    expect(nextSpeed(0.75)).toBe(1);
  });
  it("counter is 1-based and empty when idle", () => {
    expect(lineCounter(IDLE, 5)).toBeNull();
    expect(lineCounter({ status: "playing", index: 2 }, 5)).toEqual({ line: 3, of: 5 });
    expect(clampLine(-3, 0)).toBe(0);
  });
});
