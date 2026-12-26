import { describe, expect, it } from "vitest";
import type { Exercise } from "../content/types";
import { exerciseTags, itemWeight, MASTERED_STREAK, recordItem, recordSkills, weakSkills, weakSounds } from "./skills";

describe("item log and weights (U3.4)", () => {
  it("wrong → comes back sooner; right in a row → mastered and rare", () => {
    let m = recordItem(undefined, false, 1);
    expect(m).toMatchObject({ count: 1, streak: 0 });
    expect(itemWeight(m)).toBeGreaterThan(3);
    m = recordItem(m, false, 2);
    expect(itemWeight(m)).toBeGreaterThan(itemWeight(recordItem(undefined, false, 1)));
    m = recordItem(m, true, 3);
    expect(itemWeight(m)).toBe(1.5);
    for (let i = 0; i < MASTERED_STREAK; i++) m = recordItem(m, true, 4 + i);
    expect(itemWeight(m)).toBeLessThan(1);
    expect(m.count).toBe(2); // mistakes are never forgotten
    expect(itemWeight(undefined)).toBe(1);
  });
});

describe("skill tags", () => {
  it("type, grammar point and tricky sounds", () => {
    const ex: Exercise = { type: "listen", audio: "Wir wohnen in Wien.", options: [{ en: "a", ar: "a" }], answer: 0 };
    const tags = exerciseTags(ex, "a11-25");
    expect(tags).toContain("type:listen");
    expect(tags).toContain("grammar:akkusativ");
    expect(tags).toContain("sound:w");
    expect(tags).toContain("sound:ie");
    // a wrong word in a dictation, sort or meaning question isn't a sound mistake
    expect(exerciseTags({ type: "dictation", text: "Wir wohnen in Wien." }).some((t) => t.startsWith("sound:"))).toBe(false);
    expect(exerciseTags({ type: "sort", nouns: ["der Tisch"] })).toContain("grammar:artikel");
  });
  it("weakest sounds first (enough answers, highest error rate)", () => {
    let s = {};
    for (let i = 0; i < 4; i++) s = recordSkills(s, ["sound:w", "sound:ch_ich"], i === 0, i);
    for (let i = 0; i < 4; i++) s = recordSkills(s, ["sound:ue"], i < 3, i);
    s = recordSkills(s, ["sound:z"], false, 9); // one answer only: not enough data
    const weak = weakSounds(s);
    expect(new Set(weak.slice(0, 2))).toEqual(new Set(["w", "ch_ich"])); // 3 of 4 wrong (tied)
    expect(weak[2]).toBe("ue"); // 1 of 4 wrong
    expect(weakSkills(s, "sound:").map((w) => w.id)).not.toContain("z");
  });
});
