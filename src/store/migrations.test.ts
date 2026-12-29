import { beforeAll, describe, expect, it } from "vitest";
import { initSrs, newCard } from "../domain/srs";
import { exportEnvelope, fromLegacyV1, importAny, migrate } from "./migrations";
import { defaultData, FOUNDATION_LESSON_IDS, STORE_VERSION } from "./types";

beforeAll(() => initSrs());

const OLD = {
  lang: "ar", rate: 0.8, voice: "Anna", welcomed: true,
  lessons: { "a11-00": { step: 4, done: true, best: 90 }, "a11-01": { step: 2, done: false, best: 0 } },
  srs: { "Hallo!": { box: 3, due: "2026-12-20" }, ja: { box: 0, due: "2026-12-10" } },
  streak: { last: "2026-12-14", count: 5 },
  links: [{ title: "Session 3", url: "https://example.com" }],
};

describe("migrations", () => {
  it("keeps everything from the old site (v1)", () => {
    const d = fromLegacyV1(OLD, 1_000);
    expect(d.settings).toMatchObject({ lang: "ar", rate: 0.8, voice: "Anna", welcomed: true });
    expect(d.lessons["a11-00"]).toMatchObject({ step: 4, done: true, best: 90 });
    expect(Object.keys(d.cards).sort()).toEqual(["w:Hallo!", "w:ja"]);
    expect(d.cards["w:Hallo!"].reps).toBe(3);
    expect(d.links).toHaveLength(1);
    expect(d.meta.deviceId).toBeTruthy();
    expect("streak" in d).toBe(false);
  });
  it("imports both old exports and new exports", () => {
    expect(importAny(OLD).lessons["a11-00"].done).toBe(true);
    const data = { ...defaultData(), lessons: { x: { step: 1, done: false, best: 0 } } };
    const back = importAny(JSON.parse(JSON.stringify(exportEnvelope(data))));
    expect(back.lessons.x.step).toBe(1);
    expect(back.meta.deviceId).toBe(data.meta.deviceId);
  });
  it("refuses files that aren't DeutschPfad progress (would wipe progress)", () => {
    for (const bad of [{}, [], null, 42, "x", { app: "other" }, { app: "deutschpfad", version: 2 }, { lessons: [] }]) {
      expect(() => importAny(bad), JSON.stringify(bad)).toThrow();
    }
  });
  it("fills in new settings for older saved data", () => {
    const d = migrate({ settings: { lang: "en" } }, 2);
    expect(d.settings.newWords).toBeNull();
    expect(d.plan).toBeNull();
    expect(d.packs).toEqual({});
  });
});

describe("v4: flexible pace, backend-ready", () => {
  const v3 = {
    settings: { lang: "ar", rate: 0.85, voice: "", welcomed: true, sfx: false, pronScoring: true, dailyGoal: 50, newPerDay: 8, newPerDayChosen: true, learningStyle: "advanced" },
    lessons: { "a11-02": { step: 4, done: true, best: 88, completedAt: 1_700_000_000_000 } },
    units: { s1: { watched: 1_700_000_000_000, practised: 1_700_000_100_000, best: 70, sessions: 2 } },
    cards: { "w:rot": { ...newCard(0), reps: 3, lapses: 0, due: 1_900_000_000_000, state: 2, stage: 4, metOn: "2026-12-18" } },
    days: { "2026-12-18": { xp: 40, reviews: 12, lessons: 1, spoken: 2, newCards: 5, bonusNew: 5 } },
    streak: { last: "2026-12-18", count: 3 },
    mistakes: { "a11-02#1": { count: 2, last: 5 } },
    links: [{ title: "Notes", url: "https://example.com/n" }],
    classCode: "secret-code",
  };
  const d = migrate(JSON.parse(JSON.stringify(v3)), 3, 2_000_000_000_000);

  it("keeps all progress: lessons, cards (stage + due), Stunde practice, mistakes, links", () => {
    expect(d.lessons["a11-02"]).toMatchObject({ done: true, best: 88, completedAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000 });
    expect(d.cards["w:rot"]).toMatchObject({ stage: 4, due: 1_900_000_000_000, metOn: "2026-12-18" });
    expect(d.units.s1).toMatchObject({ practised: 1_700_000_100_000, best: 70, sessions: 2 });
    expect(d.mistakes["a11-02#1"].count).toBe(2);
    expect(d.links).toEqual(v3.links);
  });
  it("keeps the learner's settings and class code, drops streak / XP / daily goal / daily limit / style", () => {
    expect(d.settings).toEqual({ lang: "ar", rate: 0.85, voice: "", welcomed: true, sfx: false, pronScoring: true, newWords: null });
    expect(d.classCode).toBe("secret-code");
    expect("streak" in d).toBe(false);
    expect(d.days["2026-12-18"]).toEqual({ blocks: 0, answers: 0, correct: 0, newCards: 5, seconds: 0 });
    expect("watched" in d.units.s1).toBe(false); // "watched" isn't used any more
  });
  it("adds meta for syncing later and is idempotent", () => {
    expect(d.meta).toMatchObject({ createdAt: 2_000_000_000_000 });
    expect(migrate(JSON.parse(JSON.stringify(d)), STORE_VERSION)).toEqual(d);
  });
});

describe("v3: learning ladder stages", () => {
  const card = (reps: number, lapses: number, due = 1_900_000_000_000) => ({ ...newCard(0), reps, lapses, due, state: reps ? 2 : 0 });
  it("≥ 2 successful reviews → stage 3, other reviewed → 1, never reviewed → 0; due dates kept", () => {
    const v2 = { ...defaultData(), cards: { "w:rot": card(3, 0), "w:blau": card(2, 1), "w:grün": card(1, 0), "w:gelb": card(0, 0) } };
    for (const c of Object.values(v2.cards)) delete (c as { stage?: number }).stage;
    const d = migrate(JSON.parse(JSON.stringify(v2)), 2);
    expect(d.cards["w:rot"]).toMatchObject({ stage: 3, due: 1_900_000_000_000 });
    expect(d.cards["w:blau"].stage).toBe(1);
    expect(d.cards["w:grün"].stage).toBe(1);
    expect(d.cards["w:gelb"].stage).toBe(0);
  });
  it("is idempotent and keeps stages that already exist", () => {
    const v3 = { ...defaultData(), cards: { "w:rot": { ...card(0, 0), stage: 2, metOn: "2026-12-18" } } };
    expect(migrate(v3, 3).cards["w:rot"]).toMatchObject({ stage: 2, metOn: "2026-12-18" });
  });
  it("old-site imports get stages too", () => {
    const d = importAny({ srs: { rot: { box: 3, due: "2026-12-30" }, blau: { box: 0 } } });
    expect(d.cards["w:rot"].stage).toBe(3);
    expect(d.cards["w:blau"].stage).toBe(0);
  });
  it("v4 → v5: lessons keep everything; a valid skip mark is kept, anything else dropped", () => {
    const d = migrate({ lessons: { a: { step: 2, done: false, best: 10 }, b: { step: 0, done: false, best: 0, skipped: 123, skipAsked: true }, c: { step: 0, skipped: "x", skipAsked: "yes" } } }, 4);
    expect(d.lessons.a).toMatchObject({ step: 2, best: 10 });
    expect("skipped" in d.lessons.a).toBe(false);
    expect(d.lessons.b).toMatchObject({ skipped: 123, skipAsked: true });
    expect("skipped" in d.lessons.c || "skipAsked" in d.lessons.c).toBe(false);
    expect(STORE_VERSION).toBeGreaterThanOrEqual(5);
    const back = importAny(JSON.parse(JSON.stringify(exportEnvelope(d))));
    expect(back.lessons.b.skipped).toBe(123);
  });
});

describe("v6: Grundlagen for learners who already started", () => {
  it("skips the new foundations unit only for learners with progress, keeping everything else", () => {
    const started = migrate({ lessons: { "a11-05": { step: 2, done: false, best: 0 } } }, 5, 7);
    for (const id of FOUNDATION_LESSON_IDS) expect(started.lessons[id]).toMatchObject({ skipped: 7, done: false });
    expect(started.lessons["a11-05"]).toMatchObject({ step: 2 });
    const cardsOnly = migrate({ cards: { "w:rot": { ...newCard(1), stage: 1 } } }, 4, 7);
    expect(cardsOnly.lessons["a11-g01"]?.skipped).toBe(7);
    const fresh = migrate({ settings: { lang: "ar" } }, 5, 7);
    expect(Object.keys(fresh.lessons)).toHaveLength(0);
    // already v6: untouched
    expect(migrate({ lessons: { "a11-05": { step: 1, done: false, best: 0 } } }, 6, 7).lessons["a11-g01"]).toBeUndefined();
    expect(STORE_VERSION).toBeGreaterThanOrEqual(6);
  });
});

describe("v7: skill log", () => {
  it("older data gets an empty skill log; mistakes are kept", () => {
    const d = migrate({ mistakes: { "a11-02#1": { count: 2, last: 5 } } }, 6, 7);
    expect(d.skills).toEqual({});
    expect(d.mistakes["a11-02#1"]).toEqual({ count: 2, last: 5 });
    expect(migrate({ skills: { "sound:w": { wrong: 1, right: 2, last: 3 } } }, 7, 9).skills["sound:w"]).toEqual({ wrong: 1, right: 2, last: 3 });
  });
  it("keeps a minutes daily goal (5/10/15/20) but never turns the old XP goal into minutes", () => {
    const mk = (dailyGoal: number) => migrate({ ...defaultData(1), settings: { lang: "en", dailyGoal } }, STORE_VERSION);
    expect((mk(10) as { settings: { dailyGoal?: number } }).settings.dailyGoal).toBe(10);
    expect((mk(50) as { settings: { dailyGoal?: number } }).settings.dailyGoal).toBeUndefined();
  });
});
