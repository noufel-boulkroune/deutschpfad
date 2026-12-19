import { expect, it } from "vitest";
import { shadowPause } from "./shadowing";

it("gives time to repeat, longer for longer phrases, within 1.5–9 s", () => {
  expect(shadowPause(1, 2)).toBe(2200);
  expect(shadowPause(3, 6)).toBeGreaterThan(shadowPause(1, 2));
  expect(shadowPause(0.2, 1)).toBe(1500);
  expect(shadowPause(20, 30)).toBe(9000);
});

it("estimates from the word count when there is no recording", () => {
  expect(shadowPause(undefined, 4)).toBe(Math.round((0.45 * 4 * 1.4 + 0.8) * 1000));
  expect(shadowPause(undefined, 0)).toBe(1500);
});
