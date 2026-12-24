import { expect, it } from "vitest";
import { distractors } from "./review";

it("distractors never include the answer", () => {
  const d = distractors("a", ["a", "b", "c", "d", "e"], 3, (x, y) => x === y, () => 0);
  expect(d).toEqual(["b", "c", "d"]);
});
