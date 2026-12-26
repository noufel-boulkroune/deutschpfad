import { describe, expect, it } from "vitest";
import { allEntries } from "../content";
import { mockAssessment, assessmentToResult } from "./assessment";
import { coachingRequest, dailyDrill, DRILLS, drillItems, hasDrillSound, keySoundWords, strictPass } from "./pronunciation";
import { recordSkills } from "./skills";
import { compareSpeech } from "./speech";

describe("pronunciation loop (U4.1)", () => {
  it("key-sound words: the drill's sounds, or any tricky sound", () => {
    expect(keySoundWords("Wir wohnen in Wien.", "w_v")).toEqual([0, 1, 3]);
    expect(keySoundWords("Ich trinke Wasser.", "w_v")).toEqual([2]);
    expect(keySoundWords("Ich trinke Wasser.")).toContain(0); // ch in "ich"
    expect(hasDrillSound("rot", "r")).toBe(true);
    expect(hasDrillSound("Tür", "r")).toBe(false);
  });
  it("strict pass: everything right AND the key words pass (Azure score ≥ 80)", () => {
    const good = compareSpeech("Ich trinke Wasser.", ["ich trinke wasser"]);
    expect(strictPass(good, keySoundWords("Ich trinke Wasser.", "w_v"))).toBe(true);
    const wrongKey = compareSpeech("Ich trinke Wasser.", ["ich trinke vater"]);
    expect(strictPass(wrongKey, [2])).toBe(false);
    // detailed score: the word is recognised but its score is low → not good
    const scored = assessmentToResult("Ich trinke Wasser.", { ...mockAssessment("Ich trinke Wasser.", good), words: mockAssessment("Ich trinke Wasser.", good).words.map((w, i) => (i === 2 ? { ...w, accuracy: 55 } : w)) }, good);
    expect(strictPass(scored, [2])).toBe(false);
  });
  it("drill items: short course words first, then short sentences, all with the sound, no digits or slashes", () => {
    for (const d of DRILLS) {
      const items = drillItems(d.id, allEntries());
      expect(items.length, d.id).toBeGreaterThanOrEqual(4);
      for (const e of items) { expect(hasDrillSound(e.de, d.id), `${d.id}: ${e.de}`).toBe(true); expect(/[\d/–]/.test(e.de)).toBe(false); expect(e.de.replace(/[^\p{L}]/gu, "").length, e.de).toBeGreaterThanOrEqual(3); }
    }
  });
  it("today's drill = the weakest sound group; none without enough data", () => {
    expect(dailyDrill({})).toBeNull();
    let s = {};
    for (let i = 0; i < 4; i++) s = recordSkills(s, ["sound:ue"], false, i);
    for (let i = 0; i < 4; i++) s = recordSkills(s, ["sound:w"], i > 0, i);
    expect(dailyDrill(s)).toBe("ue");
  });
  it("demo scores follow the browser check; coaching prompt in the learner's language", () => {
    const r = compareSpeech("Wie heißt du?", ["wie heißt du"]);
    expect(mockAssessment("Wie heißt du?", r).scores.pron).toBeGreaterThanOrEqual(90);
    expect(coachingRequest("Wie heißt du?", r, "ei_ie", "ar").system).toContain("بالعربية");
    expect(coachingRequest("Wie heißt du?", r, undefined, "en").question).toContain("Wie heißt du?");
  });
});
