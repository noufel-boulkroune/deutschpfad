import { beforeAll, describe, expect, it } from "vitest";
import { getLessons, levelBank } from "../content";
import { initSrs, newCard, review } from "../domain/srs";
import type { WordCard } from "../domain/ladder";
import { dueCardIds, estimate, introGoal, lessonProgress, liveCards, nextBlockFor, nextLesson, skippableBefore, weakCardIds } from "./selectors";
import { defaultData, type PersistedData } from "./types";

const now = Date.now();
const real = levelBank()[0].id;
let reviewedDue: WordCard;
const fresh = (t: number): WordCard => ({ ...newCard(t), stage: 0 });
beforeAll(async () => {
  await initSrs();
  reviewedDue = { ...review(newCard(now - 864e5 * 30), "good", now - 864e5 * 30), due: now - 1000, stage: 3 };
});
const state = (patch: Partial<PersistedData> = {}): PersistedData => ({ ...defaultData(now), ...patch });

describe("words to repeat", () => {
  it("only met cards count as 'to repeat' — new words don't", () => {
    expect(dueCardIds(state({ cards: { [real]: fresh(now - 1000) } }), now)).toEqual([]);
  });
  it("met words at stage 1–2 are 'to repeat' even before their first spaced review", () => {
    expect(dueCardIds(state({ cards: { [real]: { ...fresh(now - 1000), stage: 2, metOn: "2026-12-17" } } }), now)).toEqual([real]);
  });
  it("cards whose word left the content are never scheduled (no freeze, no stuck count)", () => {
    const s = state({ cards: { "w:Gibtesnichtmehr": reviewedDue, "p:Auch weg.": fresh(now - 1000), [real]: reviewedDue } });
    expect(dueCardIds(s, now)).toEqual([real]);
    expect(Object.keys(liveCards(s))).toEqual([real]);
    expect(weakCardIds(s, 20, now)).not.toContain("w:Gibtesnichtmehr");
  });
});

describe("the Continue button", () => {
  it("a new learner starts at the first topic's check, in the teacher's order", () => {
    const first = getLessons()[0].lesson.id;
    expect(nextBlockFor(state())).toEqual({ kind: "check", lessonId: first });
  });
  it("after the check: new words from that lesson, a few at a time", () => {
    // the alphabet has no quiz words (letters are a chart): the sounds lesson after it does
    const checked = { step: 0, done: false, best: 0, check: { at: 1, skipped: true as const } };
    const b = nextBlockFor(state({ lessons: { "a11-00": { step: 4, done: true, best: 100, known: true }, "a11-g01": { step: 4, done: true, best: 100, known: true }, "a11-01": checked } }));
    expect(b.kind).toBe("learn");
    if (b.kind === "learn") { expect(b.lessonId).toBe("a11-01"); expect(b.ids.length).toBe(4); }
  });
  it("estimates time left and, with a plan, a finish day", () => {
    const e = estimate(state({ plan: { days: [1, 3, 5], minutes: 20, updatedAt: 0 } }));
    expect(e.blocks).toBeGreaterThan(50);
    expect(e.finish).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(estimate(state()).finish).toBeNull();
  });
  it("first goal: introduce yourself", () => {
    expect(introGoal(state())).toMatchObject({ done: 0, complete: false });
    const done = { step: 4, done: true, best: 90 };
    const s = state({ lessons: { "a11-02": done, "a11-04": done, "a11-05": done, "a11-06": done, "a11-08": done }, packs: { "pack-intro": { done: true, best: 90 } } });
    expect(introGoal(s).complete).toBe(true);
  });
});

describe("spacing", () => {
  it("a word practised minutes ago waits before the next review block; Continue moves on to new material", async () => {
    const { reviewReadyIds } = await import("./selectors");
    const justNow = { ...fresh(now), stage: 2 as const, metOn: "2026-12-24", updatedAt: now - 60_000 };
    const s = state({ cards: { [real]: justNow }, lessons: { "a11-00": { step: 4, done: true, best: 100, known: true }, "a11-g01": { step: 4, done: true, best: 100, known: true }, "a11-01": { step: 0, done: false, best: 0, check: { at: 1, skipped: true as const } } } });
    expect(dueCardIds(s, now)).toEqual([real]);
    expect(reviewReadyIds(s, now)).toEqual([]);
    expect(reviewReadyIds(s, now + 11 * 60_000)).toEqual([real]);
    expect(nextBlockFor(s).kind).toBe("learn");
  });
});

describe("skipped lessons", () => {
  it("count as finished everywhere: next lesson, Continue, counts, first goal", () => {
    const ids = getLessons().filter((l) => !l.unit.optional).map((l) => l.lesson.id); // the path: optional "Big ideas" left out
    const lessons = Object.fromEntries(ids.slice(0, 2).map((id) => [id, { step: 0, done: false, best: 0, skipped: now }]));
    const s = state({ lessons });
    expect(nextLesson(s)?.lesson.id).toBe(ids[2]);
    expect(nextBlockFor(s)).toEqual({ kind: "check", lessonId: ids[2] });
    expect(lessonProgress(s)).toEqual({ finished: 2, skipped: 2, total: ids.length });
    expect(estimate(s).share).toBeGreaterThan(0);
    expect(skippableBefore(s, ids[4])).toEqual([ids[2], ids[3]]);
    const goal = state({ lessons: { "a11-02": { step: 0, done: false, best: 0, skipped: now } } });
    expect(introGoal(goal).done).toBe(1);
  });
});

describe("optional units (Big ideas, owner decision 2026-12-28)", () => {
  it("are not on the path, not counted, never 'next', and opening one offers no skips", () => {
    const s = state({});
    const optional = getLessons().filter((l) => l.unit.optional).map((l) => l.lesson.id);
    expect(optional.length).toBeGreaterThan(0);
    expect(nextLesson(s)?.lesson.id).toBe("a11-00"); // beginners start at Stunde 0
    expect(nextBlockFor(s)).toEqual({ kind: "check", lessonId: "a11-00" });
    expect(lessonProgress(s).total).toBe(getLessons().length - optional.length);
    expect(skippableBefore(s, optional[0])).toEqual([]);
    // an Extra lesson (after the optional unit) never offers the Big ideas as "earlier lessons"
    const extra = getLessons().find((l) => l.unit.id === "x1")!.lesson.id;
    expect(skippableBefore(s, extra).some((id) => optional.includes(id))).toBe(false);
  });
});
