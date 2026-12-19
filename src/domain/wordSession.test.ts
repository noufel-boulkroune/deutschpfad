import { beforeAll, describe, expect, it } from "vitest";
import { answer, exerciseFor, isDueWord, meet, type LadderExercise, type WordCard } from "./ladder";
import { initSrs } from "./srs";
import { answerStep, BATCH_MAX, buildBatch, current, GAP, planSession, type WordSession } from "./wordSession";

beforeAll(() => initSrs());
const NOW = Date.UTC(2026, 11, 18, 9);
const TODAY = "2026-12-18";
const colours = ["w:rot", "w:blau", "w:grün", "w:gelb", "w:schwarz", "w:weiß"];
const cand = [...colours.map((id) => ({ id, group: "topic:colors" })), { id: "w:Brot", group: "topic:food" }];
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("batches", () => {
  it("3–5 words from ONE topic, never more than allowed today", () => {
    expect(buildBatch(cand, 10)).toEqual(colours.slice(0, BATCH_MAX));
    expect(buildBatch(cand, 3)).toEqual(colours.slice(0, 3));
    expect(buildBatch(cand, 0)).toEqual([]);
    // only two colours left: still not mixed with food
    expect(buildBatch(cand.slice(4), 5)).toEqual(["w:schwarz", "w:weiß"]);
  });
});

/** Play a whole session like a learner: `wrong(id, exercise, n)` decides mistakes. */
function play(cards: Record<string, WordCard>, s: WordSession, wrong: (id: string, ex: LadderExercise, n: number) => boolean = () => false) {
  const shown: { id: string; ex: LadderExercise | "match" }[] = [];
  for (let n = 0; n < 200 && current(s); n++) {
    const st = current(s)!;
    if (st.kind === "match") { shown.push({ id: "", ex: "match" }); s = answerStep(s, { ok: true, stillDue: false }); continue; }
    const card = cards[st.id];
    const ex: LadderExercise = st.meet || !card || card.stage === 0 ? "meet" : exerciseFor(card.stage, { style: "beginner", metToday: card.metOn === TODAY });
    shown.push({ id: st.id, ex });
    let ok = true;
    if (ex === "meet") cards[st.id] = meet(card, TODAY, NOW);
    else {
      ok = !wrong(st.id, ex, n);
      cards[st.id] = answer(card, ok ? "good" : "again", { now: NOW, id: st.id });
    }
    s = answerStep(s, { ok, stillDue: isDueWord(cards[st.id], NOW) });
  }
  expect(current(s), "session ends").toBeNull();
  return shown;
}

describe("a new learner's first batch (colours)", () => {
  it("meet all → listen → read → choose German → match; never build or recall on day 1", () => {
    const cards: Record<string, WordCard> = {};
    const batch = buildBatch(cand, 5);
    const shown = play(cards, planSession({ due: [], batch, rnd: seeded() }));
    expect(shown.slice(0, 5).map((x) => x.ex)).toEqual(["meet", "meet", "meet", "meet", "meet"]);
    expect(shown.slice(5, 10).every((x) => x.ex === "listen")).toBe(true);
    expect(shown.slice(10, 15).every((x) => x.ex === "read")).toBe(true);
    expect(shown.slice(15, 20).every((x) => x.ex === "chooseDe")).toBe(true);
    expect(shown.at(-1)!.ex).toBe("match");
    expect(shown.some((x) => x.ex === "build" || x.ex === "recall")).toBe(false);
    for (const id of batch) expect(cards[id].stage).toBe(4); // passed choose-German: first real review done
    for (const id of batch) expect(isDueWord(cards[id], NOW)).toBe(false); // nothing left "to repeat" today
    // the same word is never asked twice in a row
    for (let k = 1; k < shown.length; k++) if (shown[k].ex !== "meet" && shown[k].id) expect(shown[k].id, `step ${k}`).not.toBe(shown[k - 1].id);
  });

  it("a mistake brings the MEET card back next, drops a stage, and retries the word later", () => {
    const cards: Record<string, WordCard> = {};
    let failed = false;
    const shown = play(cards, planSession({ due: [], batch: colours.slice(0, 4), rnd: seeded(3) }), (id, ex) => {
      if (!failed && id === "w:blau" && ex === "read") { failed = true; return true; }
      return false;
    });
    const k = shown.findIndex((x) => x.id === "w:blau" && x.ex === "read");
    expect(shown[k + 1]).toEqual({ id: "w:blau", ex: "meet" }); // MEET comes back right away
    const retry = shown.findIndex((x, j) => j > k + 1 && x.id === "w:blau");
    expect(retry - (k + 1)).toBeGreaterThanOrEqual(GAP - 1); // later, not immediately
    expect(shown[retry].ex).toBe("listen"); // stage dropped 2 → 1: the easier exercise
    expect(cards["w:blau"].stage).toBe(4); // and it still made it through the ladder
    expect(shown.some((x) => x.ex === "build" || x.ex === "recall")).toBe(false);
  });

  it("retries and next stages always come before the match game that ends the batch", () => {
    const cards: Record<string, WordCard> = {};
    let n = 0;
    const shown = play(cards, planSession({ due: [], batch: colours.slice(0, 3), rnd: seeded(9) }), (_id, ex) => ex === "chooseDe" && n++ < 2);
    expect(shown.at(-1)!.ex).toBe("match");
    expect(shown.filter((x) => x.ex === "match")).toHaveLength(1);
  });

  it("reviews come first and use the card's current stage", () => {
    const cards: Record<string, WordCard> = {
      "w:Brot": { ...meet(undefined, "2026-12-10", NOW - 8 * 864e5), stage: 2 },
    };
    const shown = play(cards, planSession({ due: ["w:Brot"], batch: colours.slice(0, 3), rnd: seeded(5) }));
    expect(shown[0]).toEqual({ id: "w:Brot", ex: "read" });
    // still due after a correct read (no real review yet) → comes back as choose-German later
    expect(shown.find((x, j) => j > 0 && x.id === "w:Brot")?.ex).toBe("chooseDe");
  });

  it("a word answered wrong forever still lets the session end", () => {
    const cards: Record<string, WordCard> = {};
    let s = planSession({ due: [], batch: colours.slice(0, 3), rnd: seeded(7) });
    const shown = play(cards, s, (id) => id === "w:rot");
    expect(shown.length).toBeLessThan(60);
    // and it is flagged to rest until tomorrow (otherwise a re-plan would start the loop again)
    s = planSession({ due: ["w:rot"], batch: [] });
    for (let k = 0; k < 20 && current(s); k++) s = answerStep(s, { ok: false, stillDue: true });
    expect(s.rest).toEqual(["w:rot"]);
  });
});
