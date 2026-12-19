import { beforeAll, describe, expect, it } from "vitest";
import { fromLegacyBox, initSrs, isDue, newCard, review, strength } from "./srs";

beforeAll(() => initSrs());
const DAY = 86_400_000;

describe("srs", () => {
  it("new cards are due now and unknown", () => {
    const now = Date.UTC(2026, 11, 15);
    const c = newCard(now);
    expect(isDue(c, now)).toBe(true);
    expect(strength(c, now)).toBe(0);
  });
  it("good pushes the card into the future; again brings it back soon", () => {
    const now = Date.UTC(2026, 11, 15);
    const good = review(newCard(now), "good", now);
    expect(good.due).toBeGreaterThan(now);
    expect(good.reps).toBe(1);
    const later = review(good, "good", good.due);
    expect(later.due - good.due).toBeGreaterThan(DAY);
    const forgot = review(later, "again", later.due);
    expect(forgot.lapses).toBe(1);
    expect(forgot.due - later.due).toBeLessThan(DAY);
  });
  it("cards survive a JSON round trip", () => {
    const now = Date.UTC(2026, 11, 15);
    const c = JSON.parse(JSON.stringify(review(newCard(now), "good", now)));
    expect(() => review(c, "hard", now + 3 * DAY)).not.toThrow();
  });
  it("converts old Leitner boxes", () => {
    const now = Date.UTC(2026, 11, 15);
    const c = fromLegacyBox(4, "2026-12-20", now);
    expect(c.reps).toBe(4);
    expect(c.stability).toBe(7);
    expect(c.due).toBeGreaterThan(now);
    expect(fromLegacyBox(0, "2026-12-01", now).reps).toBe(0);
  });
});
