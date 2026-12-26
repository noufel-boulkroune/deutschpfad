import { describe, expect, it } from "vitest";
import { getLessons } from "../content";
import { clash, generatePool, mixedReview, practiceSet, PRACTICE_SET_SIZE, seededRandom, WEEKLY_TEST_SIZE } from "./exercisePool";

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

describe("new exercise types in the pool (U3.2)", () => {
  const all = lessons.flatMap((l) => generatePool(l, seededRandom(5)).map((q) => ({ l, q })));
  const of = (t: string) => all.filter((x) => x.q.ex.type === t);
  it("every new type appears somewhere in the course", () => {
    for (const t of ["dictation", "pairs", "sort", "mistake", "conjugate", "picture", "dialogue", "write"]) expect(of(t).length, t).toBeGreaterThan(0);
  });
  it("sorting mixes at least two genders; mistakes change exactly one word to another article", () => {
    for (const { q } of of("sort")) if (q.ex.type === "sort") expect(new Set(q.ex.nouns.map((n) => n.split(" ")[0])).size).toBeGreaterThan(1);
    for (const { q } of of("mistake")) {
      const ex = q.ex;
      if (ex.type !== "mistake") continue;
      const right = ex.correct.replace(/([.,!?;:])/g, " $1").split(/\s+/).filter(Boolean);
      expect(right.length).toBe(ex.words.length);
      expect(right.filter((w, i) => w !== ex.words[i])).toEqual([ex.fix]);
      expect(ex.words[ex.wrong].toLowerCase()).not.toBe(ex.fix.toLowerCase());
    }
  });
  it("pictures have unique options with the answer; conjugation tables have 3 blanks", () => {
    for (const { q } of of("picture")) if (q.ex.type === "picture") { expect(q.ex.options[q.ex.answer]).toBeTruthy(); expect(new Set(q.ex.options).size).toBe(q.ex.options.length); }
    for (const { q } of of("conjugate")) if (q.ex.type === "conjugate") expect(q.ex.rows.filter((r) => !r.given)).toHaveLength(3);
  });
  it("minimal pairs: which word is heard varies", () => {
    const l = lessons.find((x) => x.id === "a11-01")!;
    const heard = new Set(Array.from({ length: 12 }, (_, s) => generatePool(l, seededRandom(s + 1)).filter((q) => q.ex.type === "pairs").map((q) => (q.ex.type === "pairs" ? q.ex.answer : -1)).join("")));
    expect(heard.size).toBeGreaterThan(1);
  });
  it("every lesson with extras (dialogue + writing) gets them", () => {
    for (const l of lessons.filter((x) => /^a11-(0[2-9]|1[0-7]|19|2[0-8])$/.test(x.id))) {
      const types = (l.extra ?? []).map((e) => e.type);
      expect(types, l.id).toContain("dialogue");
      expect(types, l.id).toContain("write");
    }
  });
});

describe("mixed review + weekly test (U3.3)", () => {
  const stunde3 = ["a11-05", "a11-06", "a11-08"].map((id) => lessons.find((l) => l.id === id)!);
  it("draws from every lesson of a Stunde, no writing, fair share per lesson", () => {
    const q = mixedReview(stunde3, { size: 12, speaking: false, seed: 4 });
    expect(q).toHaveLength(12);
    const by = (id: string) => q.filter((x) => x.key.startsWith(id + "#")).length;
    for (const l of stunde3) { expect(by(l.id), l.id).toBeGreaterThan(0); expect(by(l.id)).toBeLessThanOrEqual(6); }
    expect(q.some((x) => x.ex.type === "write" || x.ex.type === "speak")).toBe(false);
  });
  it("leans toward mistakes: a lesson and items with many mistakes take more of the test", () => {
    let hot = 0, total = 0;
    for (let s = 1; s <= 20; s++) {
      const q = mixedReview(stunde3, { size: WEEKLY_TEST_SIZE, speaking: false, seed: s, lessonWeight: (id) => (id === "a11-06" ? 4 : 1) });
      hot += q.filter((x) => x.key.startsWith("a11-06#")).length; total += q.length;
    }
    expect(hot / total).toBeGreaterThan(0.4);
    expect(mixedReview([], { size: 5, speaking: false })).toEqual([]);
  });
});

describe("review U3: no unfair generated items", () => {
  const pools = lessons.map((l) => ({ l, pool: Array.from({ length: 30 }, (_, s) => generatePool(l, seededRandom(s + 1))).flat() }));
  it("no option pair a learner can't tell apart (sie/Sie, you/you (formal)), no same-words sentences", () => {
    for (const { l, pool } of pools) {
      const entries = [...l.words, ...l.phrases];
      for (const { ex, key } of pool) {
        if (ex.type !== "listen" && ex.type !== "choice") continue;
        const ents = ex.options.map((o) => entries.find((e) => (typeof o === "string" ? e.de === o : e.en === o.en))).filter(Boolean) as typeof entries;
        for (let i = 0; i < ents.length; i++) for (let j = i + 1; j < ents.length; j++) expect(clash(ents[i], ents[j]), `${key}: ${ents[i].de} / ${ents[j].de}`).toBe(false);
      }
    }
  });
  it("find the mistake never turns a der/das noun into a valid plural (die Fenster)", () => {
    for (const { pool } of pools) for (const { ex, key } of pool) {
      if (ex.type !== "mistake") continue;
      const noun = ex.words[ex.wrong + 1] ?? "";
      if (ex.words[ex.wrong].toLowerCase() === "die") expect(/(er|el|en|chen|lein)$/.test(noun), key).toBe(false);
    }
  });
  it("no gap-filled Sie/sie, no dictation with digits, no conjugation before the Präsens lesson", () => {
    for (const { l, pool } of pools) for (const { ex, key } of pool) {
      if (ex.type === "fill" && ex.accept[0].toLowerCase() === "sie") expect((typeof ex.prompt === "string" ? ex.prompt : ex.prompt.en).startsWith("___"), key).toBe(false);
      if (ex.type === "dictation") expect(/\d/.test(ex.text), key).toBe(false);
      if (ex.type === "conjugate") expect(["a11-01", "a11-02", "a11-05", "a11-06"], key).not.toContain(l.id);
    }
  });
});
