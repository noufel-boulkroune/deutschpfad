import { describe, expect, it } from "vitest";
import { compareSpeech } from "./speech";
import { soundTips } from "./soundTips";

const tips = (target: string, heard: string) => soundTips(compareSpeech(target, [heard]));

describe("soundTips", () => {
  it.each([
    ["Wir wohnen in Wien.", "wir wohnen in Wein", "ei_ie"],
    ["Das ist die Tür.", "das ist dei Tür", "ei_ie"],
    ["Ich bin neun.", "ich bin nein", "ei_eu"],
    ["Die Straße ist schön.", "die Straße ist schon", "umlaut_o"],
    ["Das ist die Tür.", "das ist die Tour", "umlaut_u"],
    ["Ich bin müde.", "ich bin mode", "umlaut_u"],
    ["Das Mädchen lernt.", "das Madchen lernt", "umlaut_a"],
    ["Ich lerne Deutsch.", "isch lerne Deutsch", "ch"],
    ["Ich habe acht Euro.", "ich habe akt Euro", "ch"],
    ["Mein Vater kommt.", "mein Water kommt", "wvf"],
    ["Ich bin zehn.", "ich bin sehn", "z"],
    ["Ja, gerne.", "gia gerne", "j"],
  ])("%s heard as “%s” → %s", (target, heard, id) => {
    expect(tips(target, heard)).toContain(id);
  });

  it("no tips when everything was right or the learner just stopped early", () => {
    expect(tips("Ich heiße Karim.", "ich heiße Karim")).toEqual([]);
    expect(tips("Ich spreche Arabisch und ein bisschen Deutsch.", "ich spreche Arabisch")).toEqual([]);
  });

  it("no tip for an unrelated word", () => {
    expect(tips("Ich habe einen Hund.", "ich habe einen Bus")).toEqual([]);
    expect(tips("Danke schön.", "danke sehr")).toEqual([]);
    expect(tips("Kommst du aus Algerien?", "kommst du aus allerlei")).toEqual([]);
    expect(tips("Wie heißen Sie?", "wie heißen seine")).toEqual([]);
  });

  it("at most two tips, no duplicates", () => {
    const t = tips("Wir wohnen in Wien und ich bin neun und schön.", "wir wohnen in Wein und isch bin nein und schon");
    expect(t.length).toBeLessThanOrEqual(2);
    expect(new Set(t).size).toBe(t.length);
  });
});
