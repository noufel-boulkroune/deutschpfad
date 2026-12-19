/**
 * The store reads saved data while the app is still starting, before the
 * FSRS scheduler is ready. Converting old-site progress must work then too.
 * (This file deliberately never calls initSrs.)
 */
import { expect, it } from "vitest";
import { fromLegacyV1 } from "./migrations";

it("imports old-site progress before the scheduler is initialised", () => {
  const d = fromLegacyV1({ lessons: { "a11-02": { step: 4, done: true, best: 80 } }, srs: { "Hallo!": { box: 2, due: "2026-12-20" }, ja: { box: 0, due: "2026-12-01" } } });
  expect(d.lessons["a11-02"].done).toBe(true);
  expect(d.cards["w:Hallo!"].reps).toBe(2);
  expect(d.cards["w:ja"].reps).toBe(0);
});
