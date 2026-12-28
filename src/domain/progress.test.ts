import { describe, expect, it } from "vitest";
import { daysThisWeek, longestRun, nextPlanStep, planMinutes, todayPlan, totalMinutes, totalSpoken, wordTimings } from "./progress";

describe("gentle streak (U5.3)", () => {
  const days = { "2026-12-20": { blocks: 1 }, "2026-12-21": { answers: 3 }, "2026-12-22": { listened: 60 }, "2026-12-24": { spoken: 2 }, "2026-12-26": { blocks: 2 }, "2026-12-25": { listened: 10 } };
  it("days studied this week + the longest run; tiny activity (10 s listening) doesn't count", () => {
    expect(daysThisWeek(days, "2026-12-26")).toBe(5);
    expect(longestRun(days)).toBe(3);
    expect(longestRun({})).toBe(0);
  });
  it("totals", () => {
    expect(totalMinutes({ a: { seconds: 90 }, b: { seconds: 30 } }, "seconds")).toBe(2);
    expect(totalMinutes({ a: { listened: 600 } }, "listened")).toBe(10);
    expect(totalSpoken({ a: { spoken: 3 }, b: {} })).toBe(3);
  });
});

describe("today's plan (U5.4)", () => {
  it("Learn → Listen → Speak → Review, 15–20 minutes; the next step is the first not done", () => {
    const plan = todayPlan({ today: undefined, listenUnit: "s3", reviewDue: true });
    expect(plan.map((s) => s.id)).toEqual(["learn", "listen", "speak", "review"]);
    expect(planMinutes(plan)).toBeGreaterThanOrEqual(15);
    expect(planMinutes(plan)).toBeLessThanOrEqual(20);
    expect(nextPlanStep(plan)?.href).toBe("/continue");
    const later = todayPlan({ today: { blocks: 1, learned: 1, listened: 120 }, listenUnit: "s3", reviewDue: true });
    expect(nextPlanStep(later)?.id).toBe("speak");
    const done = todayPlan({ today: { blocks: 1, learned: 1, listened: 120, spoken: 3, answers: 8 }, listenUnit: "s3", reviewDue: false });
    expect(nextPlanStep(done)).toBeNull();
    // a review block isn't "learn"; answers in a learning block aren't "review"
    const reviewOnly = todayPlan({ today: { blocks: 1, answers: 12 }, listenUnit: "s3", reviewDue: true });
    expect(reviewOnly.find((s) => s.id === "learn")!.done).toBe(false);
    // one review block done today counts, even if missed words are due again (no endless "Go to review")
    expect(reviewOnly.find((s) => s.id === "review")!.done).toBe(true);
    const learnOnly = todayPlan({ today: { blocks: 1, learned: 1, answers: 12 }, listenUnit: "s3", reviewDue: true });
    expect(learnOnly.find((s) => s.id === "review")!.done).toBe(false);
    // a step finished on its own page (Listen questions, a drill without a microphone) counts for the whole day
    const page = todayPlan({ today: { planDone: ["listen", "speak"] }, listenUnit: "s3", reviewDue: true });
    expect(page.filter((s) => s.done).map((s) => s.id)).toEqual(["listen", "speak"]);
  });
  it("no listening content → no listen step; nothing to review → review counts as done", () => {
    const plan = todayPlan({ today: { blocks: 1, learned: 1, spoken: 4 }, listenUnit: null, reviewDue: false });
    expect(plan.map((s) => s.id)).toEqual(["learn", "speak", "review"]);
    expect(nextPlanStep(plan)).toBeNull();
  });
});

it("karaoke timings cover the clip, longer words take longer", () => {
  const t = wordTimings(["Ich", "heiße", "Karim."], 3);
  expect(t[0].start).toBe(0);
  expect(t[2].end).toBeCloseTo(3);
  expect(t[1].end - t[1].start).toBeGreaterThan(t[0].end - t[0].start);
});
