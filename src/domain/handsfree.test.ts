import { describe, expect, it } from "vitest";
import { commandOf, handsKey, pickRound } from "./handsfree";

const p = (de: string) => ({ de, en: de, ar: de });

describe("hands-free", () => {
  it("knows the command words, only as a whole utterance", () => {
    expect(commandOf(["Weiter!"])).toBe("next");
    expect(commandOf(["vas", "Was?"])).toBe("meaning");
    expect(commandOf(["langsam bitte"])).toBe("slow");
    expect(commandOf(["Was machst du?"])).toBeNull();
    expect(commandOf([])).toBeNull();
  });
  it("picks only sentences already shown, missed ones first", () => {
    const lessons = [
      { id: "a", phrases: [p("Guten Tag."), p("Hallo!")] },
      { id: "b", phrases: [p("Ich bin Sara.")] },
      { id: "c", phrases: [p("Noch nicht gelernt.")] },
    ];
    const met = (_: string, id: string) => id !== "c";
    expect(pickRound(lessons, met, {}).map((x) => x.de)).toEqual(["Ich bin Sara.", "Guten Tag."]);
    expect(pickRound(lessons, met, { [handsKey("Guten Tag.")]: true })[0].de).toBe("Guten Tag.");
  });
});
