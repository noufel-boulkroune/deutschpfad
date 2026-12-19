import { describe, expect, it } from "vitest";
import { exampleFor, headWord } from "./examples";

describe("example sentences", () => {
  const lesson = ["Das Bett ist groß.", "Wo ist das Bad?", "Ich schlafe im Bett, du auf dem Sofa."];
  it("finds the shortest phrase using the noun (article ignored, case-sensitive)", () => {
    expect(headWord("das Bett")).toBe("Bett");
    expect(exampleFor("das Bett", lesson)).toBe("Das Bett ist groß.");
    expect(exampleFor("das Sofa", lesson)).toBe("Ich schlafe im Bett, du auf dem Sofa.");
  });
  it("other words ignore case; same lesson first, then other lessons", () => {
    expect(exampleFor("rot", ["Nein."], ["Das Auto ist rot.", "Rot ist schön, rot!"])).toBe("Das Auto ist rot.");
    expect(exampleFor("ist", lesson)).toBe("Wo ist das Bad?");
  });
  it("letter and syllable rows are not examples; single letters get none", () => {
    expect(exampleFor("wo", ["wa – we – wi – wo – wu", "Wo wohnst du?"])).toBe("Wo wohnst du?");
    expect(exampleFor("Ei", ["ei – ie – eu"])).toBeNull();
    expect(exampleFor("K", ["Karim: K – A – R – I – M."])).toBeNull();
    expect(exampleFor("A", ["A, B, C, D, E, F, G"])).toBeNull();
  });
  it("no example when nothing fits, for phrases and for multi-word entries", () => {
    expect(exampleFor("die Lampe", lesson)).toBeNull();
    expect(exampleFor("Wo ist das Bad?", lesson)).toBeNull();
    expect(exampleFor("Musik hören", ["Ich höre Musik hören gern."])).toBeNull();
    expect(exampleFor("bett", ["Das Bett ist groß."])).toBe("Das Bett ist groß."); // non-noun spelling ignores case
  });
});
