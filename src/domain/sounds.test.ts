import { describe, expect, it } from "vitest";
import { buildTiles, similarDistractors, soundSpans, soundTip, type SoundId } from "./sounds";

const marks = (de: string) => soundSpans(de).filter((s) => s.sound).map((s) => `${s.text}:${s.sound}`);
const joined = (de: string) => soundSpans(de).map((s) => s.text).join("");

describe("tricky German sounds", () => {
  it("marks W, V, ei, ie, eu/äu, umlauts, ß, z, j", () => {
    expect(marks("Wasser")).toEqual(["W:w"]);
    expect(marks("vier")).toEqual(["v:v", "ie:ie"]);
    expect(marks("nein")).toEqual(["ei:ei"]);
    expect(marks("neun")).toEqual(["eu:eu"]);
    expect(marks("Häuser")).toEqual(["äu:eu"]);
    expect(marks("grün")).toEqual(["ü:ue"]);
    expect(marks("schön")).toEqual(["sch:sch", "ö:oe"]);
    expect(marks("Käse")).toEqual(["ä:ae"]);
    expect(marks("weiß")).toEqual(["w:w", "ei:ei", "ß:ss"]);
    expect(marks("zehn")).toEqual(["z:z"]);
    expect(marks("Katze")).toEqual(["tz:z"]);
    expect(marks("ja")).toEqual(["j:j"]);
  });
  it("ch: back sound after a/o/u/au, soft sound otherwise; chs = ks; -ig = ich", () => {
    expect(marks("Buch")).toEqual(["ch:ch_ach"]);
    expect(marks("auch")).toEqual(["ch:ch_ach"]);
    expect(marks("ich")).toEqual(["ch:ch_ich"]);
    expect(marks("Milch")).toEqual(["ch:ch_ich"]);
    expect(marks("sechs")).toEqual(["chs:chs"]);
    expect(marks("billig")).toEqual(["ig:ig"]);
    expect(marks("Chef")).toEqual([]); // not the German ch
  });
  it("loanwords with a real V, and Ingenieur, get no misleading tip", () => {
    for (const w of ["November", "der Pullover", "die Universität", "Videospiele", "die Vase"]) expect(marks(w).filter((m) => m.endsWith(":v")), w).toEqual([]);
    expect(marks("der Vater")).toContain("V:v");
    expect(marks("der Ingenieur")).not.toContain("ie:ie");
    expect(soundTip("der Ingenieur")).not.toBe("ie");
  });
  it("sp/st only at the start of a word", () => {
    expect(marks("Sport")).toEqual(["Sp:sp"]);
    expect(marks("der Stuhl")).toEqual(["St:st"]);
    expect(marks("Fenster")).toEqual([]);
  });
  it("Familie / Italien are not a long ie", () => {
    expect(marks("die Familie")).toEqual(["ie:ie"]); // only "die"
    expect(marks("Italien")).toEqual([]);
    expect(marks("der Spiegel")).toEqual(["Sp:sp", "ie:ie"]);
  });
  it("spans always rebuild the original text", () => {
    for (const w of ["das Brötchen", "Kühlschrank", "Wie heißt du?", "Ägypten", "die U-Bahn"]) expect(joined(w)).toBe(w);
  });
  it("one tip per word, hardest sound first, article ignored", () => {
    const tips: [string, SoundId | null][] = [["Wasser", "w"], ["vier", "v"], ["die Farbe", null], ["drei", "ei"], ["die Milch", "ch_ich"], ["rot", null], ["Schule", "sch"]];
    for (const [w, t] of tips) expect(soundTip(w), w).toBe(t);
  });
});

describe("build tiles", () => {
  const rnd = () => 0.5;
  it("short words: article and first letter given, letters to build", () => {
    const b = buildTiles("das Bett", { rnd });
    expect(b.given).toBe("das B");
    expect(b.rest).toBe("ett");
    expect([...b.tiles].sort()).toEqual(["e", "t", "t"]);
    expect(b.tiles.join("")).not.toBe("ett");
    expect(buildTiles("rot", { rnd }).given).toBe("r");
  });
  it("long words: syllable chunks", () => {
    const b = buildTiles("der Kühlschrank", { syllables: "Kühl·schrank", rnd });
    expect(b.given).toBe("der K");
    expect(b.tiles.join("").length).toBe("ühlschrank".length);
    expect(b.tiles.length).toBeGreaterThanOrEqual(3);
    expect([...b.tiles].sort()).toEqual(["ank", "schr", "ühl"]);
  });
  it("phrases: words as tiles, first word given", () => {
    const b = buildTiles("Ich habe Hunger.", { rnd });
    expect(b).toMatchObject({ target: "Ich habe Hunger.", given: "Ich ", rest: "habe Hunger.", joiner: " " });
    expect([...b.tiles].sort()).toEqual(["Hunger.", "habe"]);
  });
  it("slash pairs build the first form; punctuation is never a tile; two-word entries build the last word", () => {
    const a = buildTiles("der Lehrer / die Lehrerin", { rnd });
    expect(a).toMatchObject({ target: "der Lehrer", given: "der L", rest: "ehrer", joiner: "" });
    expect(buildTiles("kein / keine", { rnd }).target).toBe("kein");
    const d = buildTiles("Sind Sie Lehrerin? – Nein, ich bin Studentin.", { rnd });
    expect(d.tiles).not.toContain("–");
    expect(d.target).toBe("Sind Sie Lehrerin? Nein, ich bin Studentin.");
    const v = buildTiles("Videospiele spielen", { rnd });
    expect(v).toMatchObject({ target: "Videospiele spielen", given: "Videospiele s", rest: "pielen" });
    expect(v.tiles.length).toBe(6);
  });
});

it("distractors look like the answer", () => {
  const pool = ["blau", "braun", "grau", "gelb", "rot", "lila", "rosa"];
  const d = similarDistractors("grau", pool, 3);
  expect(d).not.toContain("grau");
  expect(d.slice(0, 2).sort()).toEqual(["blau", "braun"]); // the look-alikes come first
  expect(similarDistractors("der Tisch", ["der Fisch", "die Lampe", "der Tisch"], 2)).toEqual(["der Fisch", "die Lampe"]);
});
