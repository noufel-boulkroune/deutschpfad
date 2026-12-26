import { describe, expect, it } from "vitest";
import { getLessons } from "../content";
import { generatePool, practiceSet, PRACTICE_SET_SIZE, seededRandom } from "./exercisePool";

const lessons = getLessons().map((l) => l.lesson);
const cafe = lessons.find((l) => l.id === "a11-10")!;

describe("exercise pool (U3.1)", () => {
  it("every generated exercise is answerable: answer among the options, options unique, gap in the sentence", () => {
    for (const lesson of lessons) {
      const pool = generatePool(lesson, seededRandom(7));
      expect(new Set(pool.map((q) => q.key)).size, lesson.id).toBe(pool.length);
      for (const { ex, key } of pool) {
        expect(ex.explain, key).toBeTruthy();
        if (ex.type === "listen" || ex.type === "choice") {
          expect(ex.answer, key).toBeGreaterThanOrEqual(0);
          const texts = ex.options.map((o) => (typeof o === "string" ? o : o.en));
          expect(new Set(texts).size, key).toBe(texts.length);
        }
        if (ex.type === "fill") {
          const p = typeof ex.prompt === "string" ? ex.prompt : ex.prompt.en;
          expect(p, key).toContain("___");
          expect(lesson.phrases.some((ph) => ph.de.split(/\s+/).some((t) => t.replace(/[.,!?;:]+$/, "") === ex.accept[0])), key).toBe(true);
        }
        if (ex.type === "match") expect(ex.pairs.length, key).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("lessons with words get 20–30 practice items, hand-written first, speaking last", () => {
    const set = practiceSet(cafe, { speaking: true, seed: 1 });
    expect(set.length).toBeGreaterThanOrEqual(20);
    expect(set.length).toBeLessThanOrEqual(30);
    cafe.exercises.filter((e) => e.type !== "speak").forEach((ex, i) => expect(set[i].ex).toBe(ex));
    const lastOwnSpeak = set.findIndex((q) => q.key.includes("#say:") || (q.ex.type === "speak" && !q.key.includes("#gen:")));
    if (lastOwnSpeak >= 0) expect(set.slice(lastOwnSpeak).every((q) => q.ex.type === "speak")).toBe(true);
    // letters and syllable rows (a11-00, a11-01) aren't vocabulary
    for (const l of lessons.filter((x) => x.words.length >= 8 && !["a11-00", "a11-01"].includes(x.id))) expect(practiceSet(l, { speaking: false, seed: 3 }).length, l.id).toBeGreaterThanOrEqual(Math.min(PRACTICE_SET_SIZE, 20));
  });
  it("rotates between sessions and is reproducible for one seed", () => {
    const a = practiceSet(cafe, { speaking: false, seed: 1 }).map((q) => q.key);
    const b = practiceSet(cafe, { speaking: false, seed: 2 }).map((q) => q.key);
    expect(practiceSet(cafe, { speaking: false, seed: 1 }).map((q) => q.key)).toEqual(a);
    expect(a).not.toEqual(b);
  });
  it("weights: an item with a high weight is almost always drawn, one with a tiny weight rarely", () => {
    const pool = generatePool(cafe, seededRandom(1)).map((q) => q.key);
    const hot = pool[pool.length - 1], cold = pool[0];
    let hotN = 0, coldN = 0;
    for (let s = 1; s <= 40; s++) {
      const keys = practiceSet(cafe, { speaking: false, seed: s, weight: (k) => (k === hot ? 20 : k === cold ? 0.05 : 1) }).map((q) => q.key);
      if (keys.includes(hot)) hotN++;
      if (keys.includes(cold)) coldN++;
    }
    expect(hotN).toBeGreaterThan(35);
    expect(coldN).toBeLessThan(hotN / 2);
  });
});
