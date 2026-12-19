import { describe, expect, it } from "vitest";
import { assessmentParams, assessmentToResult, normalizeAzure, weakestPhoneme, type Assessment } from "./assessment";

const azureJson = {
  RecognitionStatus: "Success",
  NBest: [{
    Display: "Die Straße ist schon.", AccuracyScore: 78, FluencyScore: 90, CompletenessScore: 100, PronScore: 82,
    Words: [
      { Word: "die", AccuracyScore: 98, ErrorType: "None", Phonemes: [{ Phoneme: "d", AccuracyScore: 99 }, { Phoneme: "iː", AccuracyScore: 97 }] },
      { Word: "straße", AccuracyScore: 92, ErrorType: "None", Phonemes: [] },
      { Word: "ist", AccuracyScore: 95, ErrorType: "None", Phonemes: [] },
      { Word: "schön", AccuracyScore: 64, ErrorType: "Mispronunciation", Phonemes: [{ Phoneme: "ʃ", AccuracyScore: 95 }, { Phoneme: "ø", AccuracyScore: 31 }, { Phoneme: "n", AccuracyScore: 90 }] },
    ],
  }],
};

describe("normalizeAzure", () => {
  it("keeps scores, words, errors and phonemes", () => {
    const a = normalizeAzure(azureJson)!;
    expect(a.scores).toEqual({ accuracy: 78, fluency: 90, completeness: 100, pron: 82 });
    expect(a.words[3]).toEqual({ word: "schön", accuracy: 64, error: "Mispronunciation", phonemes: [{ phoneme: "ʃ", accuracy: 95 }, { phoneme: "ø", accuracy: 31 }, { phoneme: "n", accuracy: 90 }] });
  });
  it("also reads the SDK-style nested PronunciationAssessment fields", () => {
    const a = normalizeAzure({ RecognitionStatus: "Success", NBest: [{ PronunciationAssessment: { AccuracyScore: 70, FluencyScore: 80, CompletenessScore: 90, PronScore: 75 }, Words: [{ Word: "ja", PronunciationAssessment: { AccuracyScore: 70, ErrorType: "None" } }] }] })!;
    expect(a.scores.pron).toBe(75);
    expect(a.words[0]).toMatchObject({ accuracy: 70, error: "None" });
  });
  it("nothing recognised → null", () => {
    expect(normalizeAzure({ RecognitionStatus: "NoMatch" })).toBeNull();
    expect(normalizeAzure(null)).toBeNull();
  });
});

describe("assessmentToResult", () => {
  const a = normalizeAzure(azureJson)!;
  it("colours words by Azure's accuracy and names the weak sound", () => {
    const r = assessmentToResult("Die Straße ist schön.", a, null);
    expect(r.source).toBe("azure");
    expect(r.words.map((w) => w.status)).toEqual(["ok", "ok", "ok", "close"]);
    expect(r.words[3]).toMatchObject({ word: "schön", weakSound: "ø", weakScore: 31 });
    expect(r.verdict).toBe("close");
    expect(r.score).toBeCloseTo(0.82);
  });
  it("all words good → great; omitted ending → incomplete; insertions are extra", () => {
    const good: Assessment = { recognized: "ja", scores: { accuracy: 95, fluency: 95, completeness: 100, pron: 95 }, words: [{ word: "Ich", accuracy: 95, error: "None", phonemes: [] }, { word: "heiße", accuracy: 90, error: "None", phonemes: [] }, { word: "Karim", accuracy: 92, error: "None", phonemes: [] }] };
    expect(assessmentToResult("Ich heiße Karim.", good, null).verdict).toBe("great");
    const early = { ...good, words: [good.words[0], good.words[1], { word: "Karim", accuracy: 0, error: "Omission" as const, phonemes: [] }] };
    expect(assessmentToResult("Ich heiße Karim.", early, null).verdict).toBe("incomplete");
    const ins = { ...good, words: [...good.words, { word: "äh", accuracy: 0, error: "Insertion" as const, phonemes: [] }, { word: "hm", accuracy: 0, error: "Insertion" as const, phonemes: [] }] };
    const r = assessmentToResult("Ich heiße Karim.", ins, null);
    expect(r.extra).toEqual(["äh", "hm"]);
    expect(r.verdict).not.toBe("great");
  });
  it("keeps the browser transcript for “I heard”", () => {
    expect(assessmentToResult("Die Straße ist schön.", a, { score: 1, verdict: "great", words: [], extra: [], transcript: "die Straße ist schön" }).transcript).toBe("die Straße ist schön");
  });
});

it("weakestPhoneme only reports clearly weak, named sounds", () => {
  expect(weakestPhoneme({ word: "x", accuracy: 90, error: "None", phonemes: [{ phoneme: "a", accuracy: 85 }] })).toBeNull();
  expect(weakestPhoneme({ word: "x", accuracy: 50, error: "None", phonemes: [{ accuracy: 20 }] })).toBeNull();
});

it("assessment parameters ask for phoneme detail and miscues", () => {
  expect(assessmentParams("Hallo")).toMatchObject({ ReferenceText: "Hallo", Granularity: "Phoneme", EnableMiscue: "True", GradingSystem: "HundredMark" });
});

it("aligns in order and never maps two target words to one Azure word", () => {
  const a: Assessment = { recognized: "", scores: { accuracy: 80, fluency: 80, completeness: 100, pron: 80 }, words: [
    { word: "ich", accuracy: 95, error: "None", phonemes: [] },
    { word: "bin", accuracy: 95, error: "None", phonemes: [] },
    { word: "fünfundzwanzig", accuracy: 50, error: "Mispronunciation", phonemes: [{ phoneme: "ʏ", accuracy: 20 }] },
  ] };
  const r = assessmentToResult("Ich bin 25.", a, null);
  expect(r.words.map((w) => w.status)).toEqual(["ok", "ok", "missed"]);
  expect(r.words[2].heard).toBe("fünfundzwanzig"); // "25" matched by position, used once
  const rep: Assessment = { ...a, words: [{ word: "ja", accuracy: 95, error: "None", phonemes: [] }, { word: "ja", accuracy: 40, error: "Mispronunciation", phonemes: [] }] };
  expect(assessmentToResult("Ja, ja.", rep, null).words.map((w) => w.status)).toEqual(["ok", "missed"]);
});
