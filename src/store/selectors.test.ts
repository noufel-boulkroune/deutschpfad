import { beforeAll, describe, expect, it } from "vitest";
import { levelBank } from "../content";
import { pickNext } from "../domain/session";
import { initSrs, newCard, review } from "../domain/srs";
import type { WordCard } from "../domain/ladder";
import { dueCardIds, liveCards, newCandidates, weakCardIds } from "./selectors";
import type { PersistedData } from "./types";

const now = Date.now();
const real = levelBank()[0].id;
let reviewedDue: WordCard;
const fresh = (t: number): WordCard => ({ ...newCard(t), stage: 0 });
beforeAll(async () => {
  await initSrs();
  reviewedDue = { ...review(newCard(now - 864e5 * 30), "good", now - 864e5 * 30), due: now - 1000, stage: 3 };
});
function state(cards: PersistedData["cards"]) {
  return { lessons: {}, cards, days: {}, streak: { days: [] }, settings: { newPerDay: 5 }, mistakes: {} } as unknown as PersistedData;
}

describe("Daily words selectors", () => {
  it("only reviewed cards count as 'to repeat' — new words don't (Home and Daily words agree)", () => {
    const s = state({ [real]: fresh(now - 1000) });
    expect(dueCardIds(s, now)).toEqual([]);
    expect(newCandidates(s)).toContain(real);
  });
  it("met words at stage 1–2 are 'to repeat' even before their first spaced review", () => {
    const s = state({ [real]: { ...fresh(now - 1000), stage: 2, metOn: "2026-12-17" } });
    expect(dueCardIds(s, now)).toEqual([real]);
    expect(newCandidates(s)).not.toContain(real);
  });
  it("cards whose word left the content are never scheduled (no freeze, no stuck count)", () => {
    const s = state({ "w:Gibtesnichtmehr": reviewedDue, "p:Auch weg.": fresh(now - 1000), [real]: reviewedDue });
    expect(dueCardIds(s, now)).toEqual([real]);
    expect(newCandidates(s)).not.toContain("p:Auch weg.");
    expect(Object.keys(liveCards(s))).toEqual([real]);
    expect(weakCardIds(s, 20, now)).not.toContain("w:Gibtesnichtmehr");
    // The session never picks an orphan
    let history: { id: string; kind: "review" | "new" | "check" | "practice" }[] = [];
    for (let k = 0; k < 10; k++) {
      const it = pickNext({ cards: liveCards(s), newCandidates: newCandidates(s), newLeft: 0, history, mode: "daily", now });
      if (!it) break;
      expect(it.id.startsWith("w:Gibt") || it.id === "p:Auch weg.").toBe(false);
      history = [...history, it];
      if (it.id === real) break;
    }
  });
});
