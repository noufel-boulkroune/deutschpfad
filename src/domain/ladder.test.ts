import { beforeAll, describe, expect, it } from "vitest";
import { answer, effectiveStyle, exerciseFor, isDueWord, meet, nextStage, stageFromHistory, type WordCard } from "./ladder";
import { initSrs } from "./srs";

beforeAll(() => initSrs());
const now = Date.UTC(2026, 11, 18, 10);
const today = "2026-12-18";

describe("ladder stages", () => {
  it("success climbs one stage, up to 5", () => {
    expect(nextStage(0, true)).toBe(1);
    expect(nextStage(4, true)).toBe(5);
    expect(nextStage(5, true)).toBe(5);
  });
  it("a mistake drops one stage, never below 1 once met", () => {
    expect(nextStage(4, false)).toBe(3);
    expect(nextStage(1, false)).toBe(1);
    expect(nextStage(0, false)).toBe(0);
  });
});

describe("exercise for a stage", () => {
  const b = { style: "beginner" as const, metToday: false };
  it("beginner: meet → listen → read → choose German → build → recall", () => {
    expect([0, 1, 2, 3, 4, 5].map((s) => exerciseFor(s as 0, b))).toEqual(["meet", "listen", "read", "chooseDe", "build", "recall"]);
  });
  it("never recall on the day the word was met", () => {
    expect(exerciseFor(5, { ...b, metToday: true })).toBe("build");
  });
  it("advanced: meet, then recall first", () => {
    expect(exerciseFor(0, { style: "advanced", metToday: false })).toBe("meet");
    expect(exerciseFor(1, { style: "advanced", metToday: true })).toBe("recall");
  });
  it("style follows the level unless chosen", () => {
    expect(effectiveStyle("auto", "A1.1")).toBe("beginner");
    expect(effectiveStyle(undefined, "A2")).toBe("beginner");
    expect(effectiveStyle("auto", "B1")).toBe("advanced");
    expect(effectiveStyle("advanced", "A1.1")).toBe("advanced");
    expect(effectiveStyle("beginner", "B2")).toBe("beginner");
  });
});

describe("meet and answer", () => {
  it("meeting creates the card at stage 1 and remembers the day", () => {
    const c = meet(undefined, today, now);
    expect(c).toMatchObject({ stage: 1, metOn: today, reps: 0 });
    expect(isDueWord(c, now)).toBe(true);
    // re-meeting after a mistake keeps the stage and the first day
    expect(meet({ ...c, stage: 3 }, "2026-12-20", now)).toMatchObject({ stage: 3, metOn: today });
    // a word from before the ladder (no metOn) doesn't become "met today" when re-met
    const { metOn: _drop, ...old } = { ...c, stage: 3 as const }; void _drop;
    expect(meet(old, "2026-12-20", now).metOn).toBeUndefined();
  });
  it("stages 1–2 are not spaced-repetition reviews; from 3 up they are", () => {
    let c = meet(undefined, today, now);
    c = answer(c, "good", { now });
    expect(c).toMatchObject({ stage: 2, reps: 0 });
    c = answer(c, "good", { now });
    expect(c).toMatchObject({ stage: 3, reps: 0 });
    expect(isDueWord(c, now)).toBe(true); // still due until the first real review
    c = answer(c, "good", { now });
    expect(c.stage).toBe(4);
    expect(c.reps).toBe(1);
    expect(c.metOn).toBe(today);
    expect(isDueWord(c, now)).toBe(false); // scheduled in the future
  });
  it("a mistake at stage 3+ is a lapse and drops the stage", () => {
    let c: WordCard = { ...meet(undefined, today, now), stage: 3 };
    c = answer(c, "good", { now }); // stage 4, first real review
    c = answer(c, "good", { now: c.due }); // stage 5
    const d = answer(c, "again", { now: c.due });
    expect(d.stage).toBe(4);
    expect(d.lapses).toBe(1);
    expect(d.due - c.due).toBeLessThan(864e5); // relearning: back soon
  });
  it("a mistake at CHOOSE-GERMAN on a brand-new word doesn't trap it in FSRS learning (no build later the same day)", () => {
    let c = meet(undefined, today, now);
    c = answer(c, "good", { now }); // listen
    c = answer(c, "good", { now }); // read → stage 3
    c = answer(c, "again", { now }); // choose German wrong → stage 2, FSRS again
    expect(c.stage).toBe(2);
    let t = now + 60_000;
    c = answer(c, "good", { now: t }); // read again → stage 3
    t += 60_000;
    c = answer(c, "good", { now: t }); // choose German right → stage 4, real review
    expect(c.stage).toBe(4);
    expect(c.state).toBe(2); // Review
    expect(c.due - t).toBeGreaterThanOrEqual(864e5 - 60_000); // not before tomorrow
    // and the next answer (tomorrow, BUILD) keeps it in Review with a growing interval
    const d = answer(c, "good", { now: c.due });
    expect(d.state).toBe(2);
    expect(d.due - c.due).toBeGreaterThan(864e5);
  });
  it("a mistake that drops a word below stage 3 keeps it due today", () => {
    const c: WordCard = { ...meet(undefined, today, now), stage: 3 };
    const d = answer(c, "again", { now });
    expect(d.stage).toBe(2);
    expect(isDueWord(d, now)).toBe(true);
  });
});

it("cards from before the ladder get a stage from their history", () => {
  expect(stageFromHistory({ reps: 0, lapses: 0 })).toBe(0);
  expect(stageFromHistory({ reps: 1, lapses: 0 })).toBe(1);
  expect(stageFromHistory({ reps: 3, lapses: 2 })).toBe(1);
  expect(stageFromHistory({ reps: 2, lapses: 0 })).toBe(3);
  expect(stageFromHistory({ reps: 7, lapses: 1 })).toBe(3);
});
