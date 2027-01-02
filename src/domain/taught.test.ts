import { describe, expect, it } from "vitest";
import { isTaught, reachedIndex } from "./taught";

const order = ["a", "b", "c"];

describe("taught", () => {
  it("reach is the furthest touched lesson", () => {
    expect(reachedIndex(order, {})).toBe(0);
    expect(reachedIndex(order, { a: { done: true }, b: { check: {} } })).toBe(1);
  });
  it("allows earlier lessons, met words and the answer's topic only", () => {
    const ctx = { order, reach: 0, cards: { "w:met": { stage: 1 } } };
    const at = (group: string, id = "w:x") => ({ id, group });
    expect(isTaught(at("a"), ctx)).toBe(false); // drills: nothing until a lesson is finished
    expect(isTaught(at("a"), { ...ctx, finished: new Set(["a"]) })).toBe(true);
    expect(isTaught(at("c"), ctx)).toBe(false);
    expect(isTaught(at("b"), ctx, at("b", "w:answer"))).toBe(true);
    expect(isTaught(at("topic:food", "w:met"), ctx)).toBe(true);
    expect(isTaught(at("topic:food"), ctx)).toBe(false);
    expect(isTaught(at("topic:food"), ctx, at("topic:food", "w:answer"))).toBe(true);
  });
});
