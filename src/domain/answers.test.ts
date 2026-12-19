import { describe, expect, it } from "vitest";
import { checkTyped, joinSentence } from "./answers";

describe("checkTyped", () => {
  it("accepts exact answers, ignoring punctuation and spaces", () => {
    expect(checkTyped(" heiße ", ["heiße"])).toEqual({ ok: true });
    expect(checkTyped("Ich heiße Karim", ["Ich heiße Karim."])).toEqual({ ok: true });
  });
  it("accepts wrong capitals with a note", () => {
    expect(checkTyped("haus", ["Haus"])).toEqual({ ok: true, note: "case" });
  });
  it("accepts ae/oe/ue/ss with a spelling note", () => {
    expect(checkTyped("heisse", ["heiße"])).toEqual({ ok: true, note: "umlaut" });
    expect(checkTyped("Tuer", ["Tür"])).toEqual({ ok: true, note: "umlaut" });
  });
  it("rejects wrong or empty answers", () => {
    expect(checkTyped("heißt", ["heiße"]).ok).toBe(false);
    expect(checkTyped("  ", ["heiße"]).ok).toBe(false);
  });
});

it("joins order-exercise words with punctuation attached", () => {
  expect(joinSentence(["Wie", "schreibt", "man", "das", "?"])).toBe("Wie schreibt man das?");
});
