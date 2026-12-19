import { beforeAll, expect, it } from "vitest";
import { distractors, styleFor } from "./review";
import { initSrs, newCard, review } from "./srs";

beforeAll(() => initSrs());

it("new cards are recognised by ear, known cards recalled by speaking", () => {
  const now = Date.UTC(2026, 11, 15);
  const c = newCard(now);
  expect(styleFor(c, now)).toBe("listen");
  const known = review(review(c, "good", now), "good", now + 3 * 86_400_000);
  expect(styleFor(known, known.lastReview!)).toBe("recall");
});

it("distractors never include the answer", () => {
  const d = distractors("a", ["a", "b", "c", "d", "e"], 3, (x, y) => x === y, () => 0);
  expect(d).toEqual(["b", "c", "d"]);
});
