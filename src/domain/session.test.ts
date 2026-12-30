import { describe, expect, it } from "vitest";
import { getLessons } from "../content";
import { generatePool, seededRandom } from "./exercisePool";
import { buildPartQueue, buildQueue, practiceParts } from "./practice";
import { gapPool, noTyping, SESSION_SIZE, shortSession } from "./session";

const lessons = getLessons().map((l) => l.lesson);
const cafe = lessons.find((l) => l.id === "a11-10")!;
const session = (l = cafe, speaking = true, seed = 1) => shortSession(l, buildQueue(l, { speaking: false }), { speaking, seed: seededRandom(seed) });
const count = (s: ReturnType<typeof session>, ...types: string[]) => s.filter((q) => types.includes(q.ex.type)).length;

describe("short practice session", () => {
  it("is about 12 questions: half listening, a third speaking, the rest reading", () => {
    const s = session();
    expect(s.length).toBe(SESSION_SIZE);
    expect(count(s, "listen", "pairs")).toBe(6);
    expect(count(s, "speak")).toBe(4);
  });
  it("never asks to type a sentence, and at most one gap is typed", () => {
    for (const l of lessons) {
      for (let part = 0; part < practiceParts(l); part++) {
        const s = shortSession(l, buildPartQueue(l, part, { speaking: false }), { speaking: true, seed: seededRandom(3) });
        expect(count(s, "dictation", "write", "conjugate"), l.id).toBe(0);
        expect(count(s, "fill"), l.id).toBeLessThanOrEqual(1);
        expect(s.length, l.id).toBeLessThanOrEqual(14);
        expect(new Set(s.map((q) => q.key)).size, l.id).toBe(s.length);
      }
    }
  });
  it("leaves speaking out when the device can't listen", () => {
    expect(count(session(cafe, false), "speak")).toBe(0);
  });
  it("turns further gaps into taps with the right answer marked", () => {
    const fills = lessons.flatMap((l) => l.exercises.flatMap((ex, i) => (ex.type === "fill" ? [{ key: `${l.id}#${i}`, ex }] : [])));
    const out = noTyping(fills, gapPool(lessons), seededRandom(1));
    expect(out[0].ex.type).toBe("fill");
    out.slice(1).forEach((q, k) => {
      const source = fills[k + 1].ex;
      if (q.ex.type !== "choice" || source.type !== "fill") throw new Error(q.key);
      expect(q.ex.options[q.ex.answer]).toBe(source.accept[0]);
      expect(q.ex.options.length).toBe(3);
    });
  });
  it("is reproducible for one seed, rotates, and draws mistakes more often", () => {
    expect(session(cafe, true, 1).map((q) => q.key)).toEqual(session(cafe, true, 1).map((q) => q.key));
    expect(session(cafe, true, 1).map((q) => q.key)).not.toEqual(session(cafe, true, 2).map((q) => q.key));
    const hot = generatePool(cafe, seededRandom(1)).find((q) => q.ex.type === "listen")!.key;
    let n = 0;
    for (let s = 1; s <= 40; s++) if (shortSession(cafe, [], { speaking: false, seed: seededRandom(s), weight: (k) => (k === hot ? 50 : 1) }).some((q) => q.key === hot)) n++;
    expect(n).toBeGreaterThan(35);
  });
});
