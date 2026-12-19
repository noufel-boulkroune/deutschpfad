import { beforeAll, describe, expect, it } from "vitest";
import { initSrs, newCard } from "../domain/srs";
import { exportEnvelope, fromLegacyV1, importAny, migrate } from "./migrations";
import { defaultData } from "./types";

beforeAll(() => initSrs());

const OLD = {
  lang: "ar", rate: 0.8, voice: "Anna", welcomed: true,
  lessons: { "a11-00": { step: 4, done: true, best: 90 }, "a11-01": { step: 2, done: false, best: 0 } },
  srs: { "Hallo!": { box: 3, due: "2026-12-20" }, ja: { box: 0, due: "2026-12-10" } },
  streak: { last: "2026-12-14", count: 5 },
  links: [{ title: "Session 3", url: "https://example.com" }],
};

describe("migrations", () => {
  it("keeps everything from the old site", () => {
    const d = fromLegacyV1(OLD, "secret");
    expect(d.settings).toMatchObject({ lang: "ar", rate: 0.8, voice: "Anna", welcomed: true });
    expect(d.lessons["a11-00"]).toEqual({ step: 4, done: true, best: 90 });
    expect(Object.keys(d.cards).sort()).toEqual(["w:Hallo!", "w:ja"]);
    expect(d.cards["w:Hallo!"].reps).toBe(3);
    expect(d.streak).toEqual({ last: "2026-12-14", count: 5 });
    expect(d.links).toHaveLength(1);
    expect(d.classCode).toBe("secret");
  });
  it("imports both old exports and new exports", () => {
    expect(importAny(OLD).lessons["a11-00"].done).toBe(true);
    const data = { ...defaultData(), lessons: { x: { step: 1, done: false, best: 0 } } };
    expect(importAny(JSON.parse(JSON.stringify(exportEnvelope(data)))).lessons.x.step).toBe(1);
  });
  it("refuses files that aren't DeutschPfad progress (would wipe progress)", () => {
    for (const bad of [{}, [], null, 42, "x", { app: "other" }, { app: "deutschpfad", version: 2 }, { lessons: [] }]) {
      expect(() => importAny(bad), JSON.stringify(bad)).toThrow();
    }
  });
  it("fills in new settings for older saved data", () => {
    const d = migrate({ settings: { lang: "en" } }, 2);
    expect(d.settings.dailyGoal).toBe(30);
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
    expect(d.settings.learningStyle).toBe("auto");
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
});
