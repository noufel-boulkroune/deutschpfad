import { beforeAll, describe, expect, it } from "vitest";
import { NO_REPEAT, pickNext, SPACING, type SessionItem } from "./session";
import { initSrs, newCard, review, type SrsCard } from "./srs";

beforeAll(() => initSrs());
const NOW = Date.UTC(2026, 11, 16, 12);
const DAY = 86_400_000;

function known(n: number, dueOffset = -DAY): Record<string, SrsCard> {
  const out: Record<string, SrsCard> = {};
  for (let i = 0; i < n; i++) out["w:k" + i] = { ...review(newCard(NOW - 5 * DAY), "good", NOW - 5 * DAY), due: NOW + dueOffset + i };
  return out;
}

/** Run a session, grading nothing (cards stay as they are). */
function run(input: Omit<Parameters<typeof pickNext>[0], "history">, steps: number, onPick?: (it: SessionItem, h: SessionItem[]) => void) {
  const history: SessionItem[] = [];
  const used = new Set<string>();
  for (let k = 0; k < steps; k++) {
    const it = pickNext({ ...input, newCandidates: input.newCandidates.filter((id) => !used.has(id)), newLeft: input.newLeft - history.filter((h) => h.kind === "new").length, history });
    if (!it) break;
    if (it.kind === "new") used.add(it.id);
    onPick?.(it, history);
    history.push(it);
  }
  return history;
}

describe("session", () => {
  it("never repeats a card within the no-repeat window", () => {
    const h = run({ cards: known(10), newCandidates: [], newLeft: 0, mode: "endless", now: NOW }, 200);
    expect(h).toHaveLength(200);
    for (let k = 1; k < h.length; k++) {
      const window = h.slice(Math.max(0, k - NO_REPEAT), k).map((x) => x.id);
      expect(window).not.toContain(h[k].id);
    }
  });

  it("endless mode never runs out", () => {
    expect(run({ cards: known(3), newCandidates: [], newLeft: 0, mode: "endless", now: NOW }, 50)).toHaveLength(50);
  });

  it("respects the daily new-word limit", () => {
    const fresh = Array.from({ length: 30 }, (_, i) => "w:n" + i);
    const h = run({ cards: {}, newCandidates: fresh, newLeft: 5, mode: "daily", now: NOW }, 100);
    expect(h.filter((x) => x.kind === "new")).toHaveLength(5);
  });

  it("unlimited keeps introducing new words", () => {
    const fresh = Array.from({ length: 300 }, (_, i) => "w:n" + i);
    const h = run({ cards: {}, newCandidates: fresh, newLeft: Infinity, mode: "daily", now: NOW }, 300);
    expect(h).toHaveLength(300);
  });

  it("mixes new words between reviews", () => {
    const cards = known(6);
    // grading a review pushes it into the future
    const h = run({ cards, newCandidates: ["w:a", "w:b"], newLeft: 2, mode: "daily", now: NOW }, 20, (it) => { if (cards[it.id]) cards[it.id] = { ...cards[it.id], due: NOW + DAY }; });
    expect(h.map((x) => x.kind).slice(0, 6)).toEqual(["review", "review", "new", "review", "review", "new"]);
    expect(h).toHaveLength(8);
  });

  it("does not show a forgotten card again right away", () => {
    const cards = known(1);
    const h: SessionItem[] = [{ id: "w:k0", kind: "review" }];
    expect(pickNext({ cards, newCandidates: [], newLeft: 0, history: h, mode: "daily", now: NOW })).toBeNull();
  });

  it("quizzes a new word a few cards after meeting it, not right away", () => {
    const fresh = ["w:a", "w:b", "w:c", "w:d", "w:e"];
    const history: SessionItem[] = [];
    const pending: string[] = [];
    const used = new Set<string>();
    for (let k = 0; k < 10; k++) {
      const it = pickNext({ cards: {}, newCandidates: fresh.filter((id) => !used.has(id)), newLeft: 5, history, pending, mode: "daily", now: NOW });
      if (!it) break;
      if (it.kind === "new") { used.add(it.id); pending.push(it.id); }
      if (it.kind === "check") pending.splice(pending.indexOf(it.id), 1);
      history.push(it);
    }
    const ids = history.map((h) => `${h.kind}:${h.id}`);
    expect(ids).toHaveLength(10);
    const met = ids.indexOf("new:w:a"), quizzed = ids.indexOf("check:w:a");
    expect(quizzed - met).toBeGreaterThanOrEqual(SPACING);
    for (let k = 1; k < history.length; k++) expect(history[k].id).not.toBe(history[k - 1].id);
  });

  it("met words count toward the daily limit", () => {
    const it = pickNext({ cards: {}, newCandidates: ["w:x"], newLeft: 1, history: [{ id: "w:a", kind: "new" }], pending: ["w:a"], mode: "daily", now: NOW });
    expect(it).toEqual({ id: "w:a", kind: "check" });
  });

  it("skips cards that aren't due", () => {
    expect(pickNext({ cards: known(3, DAY), newCandidates: [], newLeft: 0, history: [], mode: "daily", now: NOW })).toBeNull();
  });
});
