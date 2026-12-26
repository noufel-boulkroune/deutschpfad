import { describe, expect, it } from "vitest";
import { isFinished, lessonCounts, lessonsBefore, lessonStatus, untouchedBefore } from "./lessonStatus";

describe("lesson status", () => {
  it("todo / doing / done / skipped; done wins over skipped", () => {
    expect(lessonStatus(undefined)).toBe("todo");
    expect(lessonStatus({ step: 0, done: false, skipAsked: true } as never)).toBe("todo");
    expect(lessonStatus({ step: 2 })).toBe("doing");
    expect(lessonStatus({ blocks: ["phrases:0"] })).toBe("doing");
    expect(lessonStatus({ check: { at: 1, skipped: true } })).toBe("doing");
    expect(lessonStatus({ done: true })).toBe("done");
    expect(lessonStatus({ skipped: 5 })).toBe("skipped");
    expect(lessonStatus({ skipped: 5, done: true })).toBe("done");
  });
  it("skipped and done both count as finished", () => {
    expect(isFinished({ skipped: 1 })).toBe(true);
    expect(isFinished({ done: true })).toBe(true);
    expect(isFinished({ step: 3 })).toBe(false);
    expect(isFinished(undefined)).toBe(false);
  });
  it("earlier untouched lessons (offered as known when opening a later one)", () => {
    const order = ["a", "b", "c", "d"];
    expect(untouchedBefore(order, {}, "a")).toEqual([]);
    expect(untouchedBefore(order, { b: { step: 1 } }, "d")).toEqual(["a", "c"]);
    expect(untouchedBefore(order, { a: { done: true }, b: { skipped: 1 }, c: { step: 0 } }, "d")).toEqual(["c"]);
    expect(untouchedBefore(order, {}, "zzz")).toEqual([]);
  });
  it("onboarding start: every lesson of the units before the chosen one", () => {
    const units = [{ id: "u0", lessons: [{ id: "a" }, { id: "b" }] }, { id: "u1", lessons: [{ id: "c" }] }, { id: "u2", lessons: [{ id: "d" }] }];
    expect(lessonsBefore(units, "u0")).toEqual([]);
    expect(lessonsBefore(units, "u2")).toEqual(["a", "b", "c"]);
    expect(lessonsBefore(units, "nope")).toEqual([]);
  });
  it("counts: finished includes skipped", () => {
    expect(lessonCounts(["a", "b", "c"], { a: { done: true }, b: { skipped: 1 }, c: { step: 2 } })).toEqual({ finished: 2, skipped: 1, total: 3 });
  });
});
