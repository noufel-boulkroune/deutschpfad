import { describe, expect, it } from "vitest";
import { derange } from "./lib";

describe("derange", () => {
  it("keeps every index and leaves none in its place", () => {
    for (let n = 2; n <= 8; n++) for (let k = 0; k < 200; k++) {
      const d = derange(n);
      expect([...d].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(d.some((v, i) => v === i)).toBe(false);
    }
  });
});
