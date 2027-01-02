/**
 * Every playable item says what the screen shows (bug 2026-12-19: "X" played "neun").
 * Checks what is sent to the voice (recorded packs: spokenForm; Worker/browser: germanize)
 * and the pack index. The audio itself is compared by `npm run audio:check`.
 */
import { describe, expect, it } from "vitest";
import { allListening, getLessons, getPacks, getTopics } from ".";
import { LETTER_NAMES, numberToGerman, spokenForm } from "../domain/german";
import { germanize } from "../domain/germanSpeech";
import { manifest } from "../services/audio/manifest";
import { audioKey, collectAudioTexts } from "./audioTexts";

/** German letter names, as a German voice must read them (X → "iks", J → "jott", V → "fau", W → "weh", Y → "üpsilon", Z → "tsett"). */
const EXPECTED: Record<string, string> = {
  A: "Ah", B: "Beh", C: "Zeh", D: "Deh", E: "Eh", F: "Eff", G: "Geh", H: "Hah", I: "Ih", J: "Jott", K: "Kah", L: "Ell", M: "Emm",
  N: "Enn", O: "Oh", P: "Peh", Q: "Kuh", R: "Err", S: "Ess", T: "Teh", U: "Uh", V: "Fau", W: "Weh", X: "Iks", Y: "Ypsilon", Z: "Zett",
  Ä: "Äh", Ö: "Öh", Ü: "Üh", ß: "Eszett",
};
/** A token a voice may read as a Roman numeral (only capitalised tokens are at risk; "mi" in "ma – me – mi" is a syllable). */
const ROMAN = /^(?=[MDCLXVI])M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/i;
const capitalisedRoman = (s: string) => s.split(/[^\p{L}]+/u).filter((t) => t && t[0] === t[0].toUpperCase() && ROMAN.test(t));

const all = collectAudioTexts([...getLessons().map((l) => l.lesson), ...getPacks().filter((p) => !p.audioPending)], getTopics(), allListening());
const items = [...new Set(all.map((x) => x.text))];

describe("every playable item says what is displayed", () => {
  it("letters A–Z, Ä Ö Ü ß are spoken by their German names, by every provider", () => {
    expect(LETTER_NAMES).toEqual(EXPECTED);
    for (const [letter, name] of Object.entries(EXPECTED)) {
      expect(spokenForm(letter), letter).toBe(name); // recorded packs
      expect(germanize(letter), letter).toBe(name); // Worker / Claude / browser voice
    }
  });
  it("lone syllables and syllable rows are spelled so no voice reads them as words or abbreviations", () => {
    expect(spokenForm("mo")).toBe("moh"); // was recorded as "Montag"
    expect(spokenForm("we")).toBe("weh"); // was recorded as "wie"
    expect(spokenForm("ma – me – mi – mo – mu")).toBe("mah, meh, mih, moh, muh");
    expect(germanize("wa – we – wi – wo – wu")).toBe("wah – weh – wih – woh – wuh");
    expect(spokenForm("ei – ie – eu")).toBe("ei, ie, eu"); // vowels only: unchanged
    expect(spokenForm("sch")).toBe("sch");
    expect(spokenForm("Wo wohnst du?")).toBe("Wo wohnst du?"); // sentences never change
    expect(germanize("Ich bin da.")).toBe("Ich bin da.");
  });
  it("numbers are spoken as German number words", () => {
    for (let n = 0; n <= 100; n++) expect(germanize(String(n))).toBe(numberToGerman(n));
  });
  it("nothing sent to a voice can be read as a Roman numeral (Ix → neun)", () => {
    const bad = items.flatMap((t) => [...capitalisedRoman(spokenForm(t)), ...capitalisedRoman(germanize(t))].map((tok) => `${t} → ${tok}`));
    expect(bad).toEqual([]);
  });
  it("every item has its own recording, looked up by exactly the displayed text", () => {
    if (!Object.keys(manifest.clips).length) return; // audio not generated yet
    for (const t of all) expect(manifest.clips[audioKey(t)], audioKey(t)).toBeDefined();
    // no two displayed items share one clip, and clips in a pack never overlap
    const byPack = new Map<string, [string, number, number][]>();
    for (const [text, [pack, start, dur, sStart, sDur]] of Object.entries(manifest.clips)) {
      byPack.set(pack, [...(byPack.get(pack) ?? []), [text + " (normal)", start, dur], [text + " (slow)", sStart, sDur]]);
    }
    for (const [pack, clips] of byPack) {
      clips.sort((a, b) => a[1] - b[1]);
      for (let i = 1; i < clips.length; i++) expect(clips[i][1], `${pack}: "${clips[i][0]}" overlaps "${clips[i - 1][0]}"`).toBeGreaterThanOrEqual(clips[i - 1][1] + clips[i - 1][2] - 0.001);
    }
  });
});
