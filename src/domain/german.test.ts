import { describe, expect, it } from "vitest";
import { numberToGerman, spokenForm } from "./german";

describe("spokenForm", () => {
  it("reads single letters by their German names", () => {
    expect(spokenForm("A")).toBe("Ah");
    expect(spokenForm("J")).toBe("Jott");
    expect(spokenForm("V")).toBe("Fau");
    expect(spokenForm("ß")).toBe("Eszett");
    expect(spokenForm("A, B, C, D, E, F, G")).toBe("Ah, Beh, Zeh, Deh, Eh, Eff, Geh");
  });
  it("spells names letter by letter", () => {
    expect(spokenForm("Karim: K – A – R – I – M.")).toBe("Karim: Kah, Ah, Err, Ih, Emm.");
  });
  it("names a letter inside a sentence", () => {
    expect(spokenForm("Das schreibt man mit W.")).toBe("Das schreibt man mit Weh.");
  });
  it("leaves words, abbreviations with hyphens and lowercase alone", () => {
    expect(spokenForm("Ich heiße Karim.")).toBe("Ich heiße Karim.");
    expect(spokenForm("E-Mail")).toBe("E-Mail");
    expect(spokenForm("ein Ei")).toBe("ein Ei");
  });
  it("turns dashes and slashes into pauses", () => {
    expect(spokenForm("ma – me – mi")).toBe("mah, meh, mih"); // syllables spelled long so voices never read "mo" as Montag
    expect(spokenForm("Freut mich! – Freut mich auch!")).toBe("Freut mich!, Freut mich auch!");
    expect(spokenForm("der / die")).toBe("der, die");
  });
});

describe("numberToGerman", () => {
  it.each([
    [0, "null"], [1, "eins"], [7, "sieben"], [12, "zwölf"], [16, "sechzehn"], [21, "einundzwanzig"],
    [30, "dreißig"], [45, "fünfundvierzig"], [99, "neunundneunzig"], [100, "einhundert"], [101, "einhunderteins"], [2026, "zweitausendsechsundzwanzig"],
  ])("%i → %s", (n, w) => expect(numberToGerman(n)).toBe(w));
});
