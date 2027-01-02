import { describe, expect, it } from "vitest";
import { isDrillable } from "../domain/drill";
import { gloss, splitWords } from "./glossary";
import { getLessons, getLevel, getListening } from "./index";

const words = (de: string) => splitWords(de).filter((_, i) => i % 2 === 1);

describe("glossary (tap a word)", () => {
  const sentences = new Set<string>();
  for (const { lesson } of getLessons()) for (const p of lesson.phrases) if (isDrillable(p.de)) sentences.add(p.de);
  for (const u of getLevel(getLessons()[0]!.level)!.units) {
    const l = getListening(u.id);
    for (const line of [...(l?.dialogue.lines ?? []), ...(l?.story.sentences ?? [])]) sentences.add(line.de);
  }
  const names = /^(Ahmed|Ahmeds|Ali|Amina|Amira|Anna|Becker|Benali|Haddad|Karim|Lina|Lindenstraße|Lyon|Malik|Marco|Max|Meriem|Nadia|Paul|Samir|Sara|Saras|Tom|Weber|Yanis|Yasmina)$/;

  it("explains every word of every course sentence (names excepted)", () => {
    const missing = new Set<string>();
    for (const s of sentences) for (const w of words(s)) if (w.length > 1 && !names.test(w) && !gloss(w)) missing.add(w);
    expect([...missing]).toEqual([]);
  });
  it("keeps the exact spelling apart and rebuilds the sentence", () => {
    expect(gloss("Sie")!.en).not.toBe(gloss("sie")!.en);
    expect(gloss("Ich")!.base).toBe("ich");
    expect(splitWords("Wie geht’s? – Gut!").join("")).toBe("Wie geht’s? – Gut!");
  });
});
