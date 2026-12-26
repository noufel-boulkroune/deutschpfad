import { describe, expect, it } from "vitest";
import { parseTurn, speakable, talkSystem, wasCorrected, type TalkContext } from "./conversation";

const ctx: TalkContext = { lang: "ar", topic: "Stunde 3 · Origin", known: ["Woher kommst du?", "Ich komme aus Algerien."], weak: { items: ["den Schlüssel"], sounds: ["w"], grammar: ["akkusativ"] } };

describe("voice conversation (U4.2)", () => {
  it("system prompt: format, topic, known words, recurring mistakes, learner's language for the reason", () => {
    const s = talkSystem("guided", ctx);
    expect(s).toContain("✔");
    expect(s).toContain("❓");
    expect(s).toContain("Stunde 3");
    expect(s).toContain("Woher kommst du?");
    expect(s).toContain("den Schlüssel");
    expect(s).toContain("akkusativ");
    expect(s).toContain("Arabic");
    expect(talkSystem("free", { ...ctx, lang: "en" })).toContain("simple English");
  });
  it("parses the three lines; reads only German: correction (if any) + question, never the reason", () => {
    const t = parseTurn("✔ Ich komme aus Algerien.\n💬 بعد aus نستعمل اسم البلد مباشرة.\n❓ Wo wohnst du?");
    expect(t).toMatchObject({ corrected: "Ich komme aus Algerien.", question: "Wo wohnst du?" });
    expect(speakable(t)).toEqual(["Ich komme aus Algerien.", "Wo wohnst du?"]);
    expect(wasCorrected(t)).toBe(true);
    const ok = parseTurn("✔ Richtig!\n❓ Wie alt bist du?");
    expect(speakable(ok)).toEqual(["Wie alt bist du?"]);
    expect(wasCorrected(ok)).toBe(false);
  });
  it("never reads a reason or English aloud, whatever the reply looks like", () => {
    expect(speakable(parseTurn("💬 After 'aus' use the country.\nWo wohnst du?"))).toEqual(["Wo wohnst du?"]);
    expect(speakable(parseTurn("✔ Ich komme aus Algerien. 💬 After aus, use the country."))).toEqual(["Ich komme aus Algerien."]);
    expect(speakable(parseTurn("Sorry, you are right, please answer again."))).toEqual([]);
    expect(parseTurn("✔ Ich komme aus Algerien. 💬 After aus").reason).toBe("After aus");
  });
  it("a reply without the format still works (whole text = question); non-German isn't read", () => {
    expect(parseTurn("Woher kommst du?").question).toBe("Woher kommst du?");
    expect(speakable(parseTurn("❓ ما اسمك؟"))).toEqual([]);
  });
});
