import { describe, expect, it } from "vitest";
import { canCheckSpeech, compareSpeech } from "./speech";

describe("compareSpeech", () => {
  it("perfect sentence → great", () => {
    const r = compareSpeech("Ich heiße Karim.", ["ich heiße Karim"]);
    expect(r.verdict).toBe("great");
    expect(r.words.map((w) => w.status)).toEqual(["ok", "ok", "ok"]);
  });
  it("picks the best recogniser alternative", () => {
    const r = compareSpeech("Wie heißt du?", ["wie heißt dir", "wie heißt du"]);
    expect(r.verdict).toBe("great");
    expect(r.transcript).toBe("wie heißt du");
  });
  it("umlaut mistakes are 'close', not ok", () => {
    const r = compareSpeech("Die Straße ist schön.", ["die Straße ist schon"]);
    expect(r.words[3]).toMatchObject({ word: "schön", status: "close" });
    expect(r.verdict).not.toBe("great");
  });
  it("missing words are reported", () => {
    const r = compareSpeech("Mein Vater spricht Deutsch.", ["mein Vater Deutsch"]);
    expect(r.words.find((w) => w.word === "spricht")?.status).toBe("missed");
  });
  it("wrong word (W read as English W) is flagged", () => {
    const r = compareSpeech("Wir wohnen in Wien.", ["wir wohnen in"]);
    expect(r.words[3].status).toBe("missed");
  });
  it("numbers said as digits match number words", () => {
    expect(compareSpeech("Ich bin achtundzwanzig Jahre alt.", ["ich bin 28 Jahre alt"]).verdict).toBe("great");
  });
  it("compounds split by the recogniser still match", () => {
    expect(compareSpeech("das Kinderzimmer", ["das Kinder Zimmer"]).verdict).toBe("great");
  });
  it("spelled letters", () => {
    expect(compareSpeech("K – A – R – I – M", ["k a r i m"]).verdict).toBe("great");
    expect(compareSpeech("A, B, C", ["ABC"]).verdict).toBe("great");
  });
  it("extra words lower the score", () => {
    const r = compareSpeech("Danke schön.", ["danke schön danke schön ja ja"]);
    expect(r.extra.length).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(1);
  });
  it("nothing heard → retry", () => {
    expect(compareSpeech("Guten Tag!", [""]).verdict).toBe("retry");
  });
});

describe("stopping early", () => {
  it("a right start with the end missing is 'incomplete', not wrong", () => {
    expect(compareSpeech("Ich spreche Arabisch und ein bisschen Deutsch.", ["ich spreche Arabisch"]).verdict).toBe("incomplete");
  });
  it("a wrong start is still a mistake", () => {
    expect(compareSpeech("Ich spreche Arabisch und ein bisschen Deutsch.", ["ich sprache"]).verdict).not.toBe("incomplete");
  });
  it("a missing word in the middle is not 'incomplete'", () => {
    expect(compareSpeech("Mein Vater spricht Deutsch.", ["mein Vater Deutsch"]).verdict).not.toBe("incomplete");
  });
});

describe("canCheckSpeech", () => {
  it("skips letters, spelled names and sound patterns", () => {
    for (const t of ["A", "ß", "A, B, C, D, E, F, G", "Karim: K – A – R – I – M.", "ma – me – mi – mo – mu", "ei – ie – eu"]) expect(canCheckSpeech(t)).toBe(false);
  });
  it("keeps real words and sentences", () => {
    for (const t of ["Wasser", "du", "Ei", "Ich heiße Karim.", "Wie schreibt man das?"]) expect(canCheckSpeech(t)).toBe(true);
    // real sentences that happen to use a dash stay checkable
    for (const t of ["der Tisch – die Tische", "Bist du verheiratet? – Nein, ich bin ledig.", "Kommst du aus Algerien? – Ja.", "Freut mich! – Freut mich auch!"]) expect(canCheckSpeech(t), t).toBe(true);
  });
});
