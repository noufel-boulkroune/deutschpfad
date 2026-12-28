import { describe, expect, it } from "vitest";
import { allLessonsFinished, isNextSet, nextStep, unitLeftovers, unitSteps } from "./nextStep";
import type { PlanStep } from "./progress";

const plan = (done: Partial<Record<PlanStep["id"], boolean>>): PlanStep[] => [
  { id: "learn", minutes: 6, done: !!done.learn, href: "/continue" },
  { id: "listen", minutes: 4, done: !!done.listen, href: "/listen/s1" },
  { id: "speak", minutes: 4, done: !!done.speak, href: "/speak?start=today" },
  { id: "review", minutes: 4, done: !!done.review, href: "/practice/review" },
];

describe("nextStep", () => {
  it("goes straight on to the next set of the same lesson", () => {
    const finished = { kind: "practice", lessonId: "a11-02", part: 0, parts: 3 } as const;
    const upNext = { kind: "practice", lessonId: "a11-02", part: 1, parts: 3 } as const;
    expect(nextStep({ plan: plan({}), finished, upNext })).toEqual({ kind: "auto", block: upNext });
  });
  it("not straight on across lessons or block kinds", () => {
    expect(isNextSet({ kind: "practice", lessonId: "a", part: 0, parts: 2 }, { kind: "practice", lessonId: "b", part: 1, parts: 2 })).toBe(false);
    expect(isNextSet({ kind: "phrases", lessonId: "a", part: 0, ids: [] }, { kind: "grammar", lessonId: "a" })).toBe(false);
    expect(isNextSet({ kind: "phrases", lessonId: "a", part: 0, ids: [] }, { kind: "phrases", lessonId: "a", part: 1, ids: [] })).toBe(true);
    expect(isNextSet({ kind: "review", ids: [] }, { kind: "review", ids: [] })).toBe(false);
  });
  it("a finished Stunde comes before today's plan", () => {
    expect(nextStep({ plan: plan({ learn: true }), unitCompleted: { unitId: "s1", nextUnitId: "s2" } })).toEqual({ kind: "unitDone", unitId: "s1", nextUnitId: "s2" });
  });
  it("today's plan in order Learn → Listen → Speak → Review, with the reason", () => {
    expect(nextStep({ plan: plan({}) })).toMatchObject({ kind: "plan", step: "learn", href: "/continue", reason: "learnNext" });
    expect(nextStep({ plan: plan({ learn: true }) })).toMatchObject({ step: "listen", href: "/listen/s1", reason: "listenWaiting" });
    expect(nextStep({ plan: plan({ learn: true, listen: true }) })).toMatchObject({ step: "speak" });
    expect(nextStep({ plan: plan({ learn: true, listen: true, speak: true }) })).toMatchObject({ step: "review", reason: "reviewWaiting" });
    // an earlier step not done still comes first (order is fixed)
    expect(nextStep({ plan: plan({ listen: true, speak: true }) })).toMatchObject({ step: "learn" });
  });
  it("all done → today done", () => {
    expect(nextStep({ plan: plan({ learn: true, listen: true, speak: true, review: true }) })).toEqual({ kind: "todayDone" });
  });
});

describe("unitSteps (Where am I?)", () => {
  const base = { unitId: "s3", hasListening: true, listened: false, practised: false };
  it("lessons → listen → practise; the first unfinished step is current", () => {
    const steps = unitSteps({ ...base, lessons: [{ id: "a", status: "done" }, { id: "b", status: "skipped" }, { id: "c", status: "doing" }, { id: "d", status: "todo" }] });
    expect(steps.map((s) => `${s.kind}:${s.status}`)).toEqual(["lesson:done", "lesson:skipped", "lesson:current", "lesson:left", "listen:left", "practise:left"]);
    expect(steps[4].href).toBe("/listen/s3");
    expect(steps[5].href).toBe("/session/s3?step=practise");
  });
  it("all lessons finished → listen is current; leftovers list skipped + not done", () => {
    const u = { ...base, lessons: [{ id: "a", status: "done" as const }, { id: "b", status: "skipped" as const }] };
    expect(allLessonsFinished(u)).toBe(true);
    const steps = unitSteps(u);
    expect(steps.find((s) => s.status === "current")?.kind).toBe("listen");
    expect(unitLeftovers(steps).map((s) => s.id)).toEqual(["b", "s3", "s3"]);
  });
  it("no listening → no listen step; everything done → nothing current", () => {
    const steps = unitSteps({ ...base, hasListening: false, practised: true, lessons: [{ id: "a", status: "done" }] });
    expect(steps.map((s) => s.kind)).toEqual(["lesson", "practise"]);
    expect(steps.some((s) => s.status === "current")).toBe(false);
    expect(allLessonsFinished({ lessons: [] })).toBe(false);
  });
});
