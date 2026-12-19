import { expect, it } from "vitest";
import { HOMOPHONES, SAME, similarity } from "./check-collisions";

it("fingerprint similarity: identical = 1, different length = 0, unrelated < threshold", () => {
  const a = [1, 5, 2, 8, 3, 9, 4];
  expect(similarity(a, a)).toBeCloseTo(1);
  expect(similarity(a, a.slice(1))).toBe(0);
  expect(similarity(a, [9, 1, 8, 2, 7, 3, 6])).toBeLessThan(SAME);
});

it("only real homophones are allowed to sound the same (never X / neun)", () => {
  const flat = HOMOPHONES.flatMap(([a, b]) => [a, b].map((x) => x.toLowerCase()));
  expect(flat).not.toContain("x");
  expect(flat).not.toContain("neun");
  expect(flat).not.toContain("mo");
  for (const [, , why] of HOMOPHONES) expect(why.length).toBeGreaterThan(10);
});

it("a misread a few frames longer or shorter is still caught; a much longer clip is not compared", async () => {
  const { resample } = await import("./check-collisions");
  const fp = Array.from({ length: 40 * 12 }, (_, i) => Math.sin(i / 7) * 3 + (i % 12));
  expect(similarity(fp, resample(fp, 42))).toBeGreaterThan(SAME); // +5 %
  expect(similarity(fp, resample(fp, 50))).toBe(0); // +25 %: different length, not compared
});
