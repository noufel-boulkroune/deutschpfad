import { describe, expect, it } from "vitest";
import { getLesson, getUnit } from "../content";
import { buildUnitQueue, sentenceTiles } from "./unitPractice";

const unit = getUnit("s1")!;
const lessons = unit.lessons.map((l) => getLesson(l.id)!.lesson);

describe("Stunde practice", () => {
  it("mixes words, speaking and sentence building", () => {
    const q = buildUnitQueue("s1", lessons, { speaking: true, rnd: () => 0.3 });
    const types = q.map((i) => i.ex.type);
    expect(types.filter((t) => t === "listen")).toHaveLength(5);
    expect(types.filter((t) => t === "speak")).toHaveLength(3);
    expect(types.filter((t) => t === "order")).toHaveLength(4);
    expect(types.slice(0, 4)).toEqual(["listen", "listen", "speak", "order"]);
    expect(new Set(q.map((i) => i.key)).size).toBe(q.length);
  });
  it("listen questions always contain the right meaning", () => {
    for (const item of buildUnitQueue("s1", lessons, { speaking: false })) {
      if (item.ex.type !== "listen") continue;
      const w = lessons.flatMap((l) => l.words).find((x) => x.de === (item.ex as { audio: string }).audio)!;
      const opt = item.ex.options[item.ex.answer] as { en: string };
      expect(opt.en).toBe(w.en);
    }
  });
  it("no speaking when the device can't listen", () => {
    expect(buildUnitQueue("s1", lessons, { speaking: false }).some((i) => i.ex.type === "speak")).toBe(false);
  });
  it("splits sentences into tiles with punctuation", () => {
    expect(sentenceTiles("Hallo! Ich heiße Karim.")).toEqual(["Hallo", "!", "Ich", "heiße", "Karim", "."]);
  });
});
