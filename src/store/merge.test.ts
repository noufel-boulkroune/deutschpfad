import { beforeAll, describe, expect, it } from "vitest";
import { initSrs, newCard, review } from "../domain/srs";
import type { WordCard } from "../domain/ladder";
import { mergeCard, mergeDay, mergeLesson, mergeMistake, mergeProgress, mergeSkill } from "./merge";
import { defaultData, type PersistedData } from "./types";

beforeAll(() => initSrs());
const card = (t: number, reps = 0): WordCard => ({ ...newCard(t), stage: 1, reps, lastReview: t, updatedAt: t } as WordCard);
const data = (patch: Partial<PersistedData>, at = 1, device = "dev-a"): PersistedData => ({ ...defaultData(at), meta: { deviceId: device, createdAt: at, updatedAt: at }, ...patch });

describe("lessons", () => {
  it("furthest step, best score, done anywhere, blocks united, earliest completion", () => {
    const m = mergeLesson({ step: 3, done: false, best: 60, blocks: ["phrases:0"], updatedAt: 5 }, { step: 1, done: true, best: 80, blocks: ["grammar"], completedAt: 4, updatedAt: 3 });
    expect(m).toMatchObject({ step: 3, best: 80, done: true, completedAt: 4, updatedAt: 5 });
    expect(m.blocks?.sort()).toEqual(["grammar", "phrases:0"]);
  });
  it("skipped follows the copy changed last; done wins over skipped", () => {
    const skippedOld = { step: 0, done: false, best: 0, skipped: 2, updatedAt: 2 };
    const unskippedNew = { step: 0, done: false, best: 0, updatedAt: 9 };
    expect(mergeLesson(skippedOld, unskippedNew).skipped).toBeUndefined();
    expect(mergeLesson({ ...skippedOld, updatedAt: 10 }, unskippedNew).skipped).toBe(2);
    expect(mergeLesson(skippedOld, { step: 4, done: true, best: 90, updatedAt: 1 }).skipped).toBeUndefined();
  });
  it("part scores keep the best per part", () => {
    expect(mergeLesson({ step: 0, done: false, best: 0, partScores: { "practice:0": 50 } }, { step: 0, done: false, best: 0, partScores: { "practice:0": 70, "practice:1": 40 } }).partScores).toEqual({ "practice:0": 70, "practice:1": 40 });
  });
});

describe("cards: the latest review wins", () => {
  it("by lastReview, then reps, then updatedAt", () => {
    const old = card(100, 3), fresh = card(200, 1);
    expect(mergeCard(old, fresh)).toBe(fresh);
    expect(mergeCard(fresh, old)).toBe(fresh);
    const sameTime = { ...card(100, 2), updatedAt: 5 } as WordCard;
    expect(mergeCard(card(100, 1), sameTime)).toBe(sameTime);
    expect(mergeCard(undefined, old)).toBe(old);
  });
  it("a real FSRS review beats an older one", () => {
    const base = newCard(1000);
    const a = { ...review(base, "good", 2000), stage: 3 } as WordCard;
    const b = { ...review(a, "again", 9000), stage: 2 } as WordCard;
    expect(mergeCard(a, b)).toBe(b);
  });
});

describe("mistakes, skills, days: union by id without double counting", () => {
  it("mistakes keep the larger counts and the newer streak", () => {
    expect(mergeMistake({ count: 2, last: 5, right: 1, streak: 0 }, { count: 1, last: 9, right: 4, streak: 3 })).toEqual({ count: 2, last: 9, right: 4, streak: 3 });
  });
  it("skills and days take the larger value per field", () => {
    expect(mergeSkill({ wrong: 3, right: 1, last: 1 }, { wrong: 1, right: 5, last: 2 })).toEqual({ wrong: 3, right: 5, last: 2 });
    expect(mergeDay({ blocks: 2, answers: 10, correct: 8, newCards: 3, seconds: 300 }, { blocks: 1, answers: 12, correct: 7, newCards: 0, seconds: 100, listened: 40 })).toMatchObject({ blocks: 2, answers: 12, correct: 8, newCards: 3, seconds: 300, listened: 40 });
  });
});

describe("whole progress", () => {
  const phone = data({
    lessons: { "a11-02": { step: 4, done: true, best: 90, updatedAt: 10 } },
    cards: { "w:rot": card(500, 2) },
    mistakes: { "a11-02#1": { count: 1, last: 10 } },
    days: { "2026-12-25": { blocks: 2, answers: 10, correct: 9, newCards: 3, seconds: 200 } },
    settings: { ...defaultData().settings, lang: "ar", updatedAt: 18 },
  }, 20, "phone");
  const laptop = data({
    lessons: { "a11-03": { step: 2, done: false, best: 0, updatedAt: 15 }, "a11-02": { step: 1, done: false, best: 40, updatedAt: 5 } },
    cards: { "w:rot": card(100, 1), "w:blau": card(300, 1) },
    days: { "2026-12-26": { blocks: 1, answers: 5, correct: 4, newCards: 2, seconds: 100 } },
    skills: { "sound:w": { wrong: 2, right: 1, last: 3 } },
    links: [{ title: "x", url: "https://example.com" }],
  }, 10, "laptop");

  it("nothing is lost: every lesson, card, day, mistake and skill from both devices", () => {
    const m = mergeProgress(laptop, phone);
    expect(Object.keys(m.lessons).sort()).toEqual(["a11-02", "a11-03"]);
    expect(m.lessons["a11-02"]).toMatchObject({ done: true, best: 90, step: 4 });
    expect(m.cards["w:rot"].reps).toBe(2);
    expect(Object.keys(m.cards).sort()).toEqual(["w:blau", "w:rot"]);
    expect(Object.keys(m.days).sort()).toEqual(["2026-12-25", "2026-12-26"]);
    expect(m.mistakes["a11-02#1"]).toBeDefined();
    expect(m.skills["sound:w"]).toBeDefined();
    expect(m.links).toHaveLength(1);
  });
  it("keeps this device's id; settings: last write wins", () => {
    expect(mergeProgress(laptop, phone).meta.deviceId).toBe("laptop");
    expect(mergeProgress(laptop, phone).settings.lang).toBe("ar"); // the phone changed last
    expect(mergeProgress(phone, laptop).settings.lang).toBe("ar"); // the phone (local) is newer
    // a brand-new device (defaults, never changed a setting) never overwrites the account's settings
    const fresh = data({}, 999, "new-laptop");
    expect(mergeProgress(fresh, phone).settings.lang).toBe("ar");
    // the first visit done on one device counts on all of them
    const welcomed = data({}, 5, "phone2"); welcomed.settings = { ...welcomed.settings, welcomed: true };
    expect(mergeProgress(fresh, welcomed).settings.welcomed).toBe(true);
  });
  it("is idempotent and symmetric (apart from the device id)", () => {
    const ab = mergeProgress(laptop, phone);
    expect(mergeProgress(ab, phone)).toEqual(ab);
    const ba = mergeProgress(phone, laptop);
    expect({ ...ab, meta: { ...ab.meta, deviceId: "x" } }).toEqual({ ...ba, meta: { ...ba.meta, deviceId: "x" } });
  });
  it("merging with an empty account changes nothing (first sign-in uploads the local progress)", () => {
    const empty = data({}, 0, "server");
    const m = mergeProgress(phone, empty);
    expect(m.lessons).toEqual(phone.lessons);
    expect(m.cards).toEqual(phone.cards);
    expect(m.settings.lang).toBe("ar");
  });
});

describe("deletions survive a sync (review U6)", () => {
  const before = data({
    lessons: { "a11-02": { step: 4, done: true, best: 90, updatedAt: 10 } },
    cards: { "w:rot": card(10, 2), "w:blau": card(10, 1) },
    days: { "2026-12-25": { blocks: 2, answers: 10, correct: 9, newCards: 3, seconds: 200, updatedAt: 10 } },
    mistakes: { "a11-02#1": { count: 1, last: 10 } },
    plan: { days: [1, 3], minutes: 15, updatedAt: 10 } as PersistedData["plan"],
    links: [{ title: "x", url: "https://a" }],
  }, 10, "server");
  it("reset progress isn't undone by the account copy", () => {
    const reset = data({ cards: { "w:gelb": card(50, 1) } }, 50, "phone");
    reset.meta.resetAt = 40;
    const m = mergeProgress(reset, before);
    expect(Object.keys(m.lessons)).toEqual([]);
    expect(Object.keys(m.cards)).toEqual(["w:gelb"]);
    expect(m.days).toEqual({});
    expect(m.mistakes).toEqual({});
    expect(m.plan).toBeNull();
    expect(m.meta.resetAt).toBe(40);
    expect(mergeProgress(before, reset).cards).toEqual(m.cards); // either side
  });
  it("removed cards, a removed plan and a removed link stay removed", () => {
    const local = data({ ...before, cards: { "w:rot": before.cards["w:rot"] }, plan: null, links: [] }, 30, "phone");
    local.meta.removedCards = { "w:blau": 20 };
    local.meta.planClearedAt = 20;
    local.meta.linksAt = 20;
    const m = mergeProgress(local, before);
    expect(Object.keys(m.cards)).toEqual(["w:rot"]);
    expect(m.plan).toBeNull();
    expect(m.links).toEqual([]);
    // …but a card reviewed again after its removal comes back
    const later = data({ cards: { "w:blau": card(25, 3) } }, 25, "laptop");
    expect(Object.keys(mergeProgress(local, later).cards)).toContain("w:blau");
  });
  it("the class code never leaves the device", () => {
    // without times (data from before 2026-12-28): this device's code is kept
    expect(mergeProgress(data({ classCode: null }, 1, "a"), data({ classCode: "SECRET" }, 2, "b")).classCode).toBeNull();
    expect(mergeProgress(data({ classCode: "MINE" }, 1, "a"), data({ classCode: null }, 2, "b")).classCode).toBe("MINE");
    // with times: the newer choice wins — a new device gets the account's code, "Forget" stays forgotten
    const at = (code: string | null, t: number) => { const d = data({ classCode: code }, 1, "x"); return { ...d, meta: { ...d.meta, classCodeAt: t } }; };
    expect(mergeProgress(at(null, 0), at("CODE", 5)).classCode).toBe("CODE");
    expect(mergeProgress(at(null, 9), at("CODE", 5)).classCode).toBeNull();
    expect(mergeProgress(at("NEW", 9), at("OLD", 5)).classCode).toBe("NEW");
  });
});
