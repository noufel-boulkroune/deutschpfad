import { describe, expect, it } from "vitest";
import { allEntries } from "../content";
import { byKind, fillOptions, isDrillable, kindOfWord } from "./drill";

describe("drill rules", () => {
  it("letters and sound rows are not quiz words", () => {
    for (const x of ["N", "ß", "A, B, C, D, E, F, G", "wa – we – wi – wo – wu", "ei – ie – eu"]) expect(isDrillable(x), x).toBe(false);
    for (const x of ["Ei", "da", "wo?", "der Tisch – die Tische", "Ja, das ist gut."]) expect(isDrillable(x), x).toBe(true);
  });
  it("the course has no single letter left to quiz", () => {
    expect(allEntries().filter((e) => e.de.length === 1)).toEqual([]);
  });
  it("knows kinds and puts same-kind options first", () => {
    expect(kindOfWord("Frankreich")).toBe("country");
    expect(kindOfWord("dreiundsiebzig")).toBe("number");
    expect(byKind("Französisch", ["drei", "Frankreich", "Englisch", "Arabisch"], (x) => x).slice(0, 2)).toEqual(["Englisch", "Arabisch"]);
  });
  it("never offers a word that would also be right", () => {
    expect(fillOptions(["nicht"], ["auch", "noch", "bin", "die"])).not.toContain("auch");
    expect(fillOptions(["keine"], ["deine", "meine", "kein", "eine"])).toEqual(expect.not.arrayContaining(["deine", "meine"]));
  });
  it("gap options: the answer and two fair words", () => {
    const pool = ["drei", "Englisch", "Spanisch", "Frankreich", "spricht", "sprichst", "spreche", "und"];
    expect(fillOptions(["Französisch", "Franzoesisch"], pool)).toEqual(["Französisch", expect.stringMatching(/isch$/), expect.stringMatching(/isch$/)]);
    expect(fillOptions(["sprichst"], pool).slice(1).sort()).toEqual(["spreche", "spricht"]);
  });
});
