import { describe, expect, it } from "vitest";
import { conjugate, conjugatableVerbs, PERSONS } from "./conjugation";
import { gradeDictation } from "./dictation";

describe("dictation grading (gentle)", () => {
  it("ignores case and punctuation; ae/oe/ue/ss count as umlauts and ß", () => {
    expect(gradeDictation("ich trinke kaffee", "Ich trinke Kaffee.").ok).toBe(true);
    expect(gradeDictation("Wie spaet ist es", "Wie spät ist es?").ok).toBe(true);
    expect(gradeDictation("Die Strasse ist schoen", "Die Straße ist schön.").ok).toBe(true);
  });
  it("one typo in a longer word is close (accepted, spelling shown); short words must be exact", () => {
    const r = gradeDictation("Ich trinke Kafee", "Ich trinke Kaffee.");
    expect(r.ok).toBe(true);
    expect(r.close).toBe(true);
    expect(r.words[2].status).toBe("close");
    expect(gradeDictation("Ich bin müd", "Ich bin müde.").ok).toBe(false);
    expect(gradeDictation("Ich bun müde", "Ich bin müde.").ok).toBe(false);
    expect(gradeDictation("Ich trinken Wasser", "Ich trinke Wasser.").ok).toBe(false); // a wrong ending is grammar, not a typo
  });
  it("missing or extra words are wrong", () => {
    const r = gradeDictation("Ich trinke", "Ich trinke Kaffee.");
    expect(r.ok).toBe(false);
    expect(r.words[2].status).toBe("missing");
    expect(gradeDictation("Ich trinke Kaffee heute", "Ich trinke Kaffee.").ok).toBe(false);
  });
});

describe("conjugation", () => {
  it("regular verbs follow the pattern; irregular A1 verbs are listed", () => {
    expect(conjugate("lernen")).toEqual(["lerne", "lernst", "lernt", "lernen", "lernt", "lernen"]);
    expect(conjugate("sein")).toEqual(["bin", "bist", "ist", "sind", "seid", "sind"]);
    expect(conjugate("fahren")![2]).toBe("fährt");
    expect(conjugate("arbeiten")![1]).toBe("arbeitest");
    expect(conjugate("unbekannt")).toBeNull();
  });
  it("every listed verb has six forms", () => {
    for (const v of conjugatableVerbs()) expect(conjugate(v), v).toHaveLength(PERSONS.length);
  });
});
