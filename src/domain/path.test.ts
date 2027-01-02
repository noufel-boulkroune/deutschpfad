import { describe, expect, it } from "vitest";
import { completesLesson, courseShare, lessonBlockIds, lessonStep, nextBlock, remainingBlocks, reviewOrder, type PathLesson, type PathState, lessonParts } from "./path";

const L1: PathLesson = { id: "l1", words: ["w:a", "w:b", "w:c", "w:d", "w:e", "w:f"], phrases: ["p:A.", "p:B.", "p:C.", "p:D."], hasGrammar: true, practiceParts: 2 };
const L2: PathLesson = { id: "l2", words: ["w:x"], phrases: [], hasGrammar: false, practiceParts: 1 };
const base = (patch: Partial<PathState> = {}): PathState => ({
  lessons: [L1, L2], packs: [{ id: "pack", after: "l1" }], topics: [{ id: "t", words: ["w:t1", "w:t2"] }],
  progress: {}, packsDone: {}, cards: {}, due: [], known: [], batch: 4, last: null, ...patch,
});
const met = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { stage: 1 }]));
const checked = { check: { at: 1, skipped: true } };

describe("guided path", () => {
  it("each topic starts with 'Can I do this?'", () => {
    expect(nextBlock(base())).toEqual({ kind: "check", lessonId: "l1" });
  });
  it("then new words in batches of the chosen size, then phrases, grammar, practice", () => {
    expect(nextBlock(base({ progress: { l1: checked } }))).toEqual({ kind: "learn", lessonId: "l1", ids: ["w:a", "w:b", "w:c", "w:d"] });
    expect(nextBlock(base({ progress: { l1: checked }, batch: 2 }))).toMatchObject({ ids: ["w:a", "w:b"] });
    const allMet = met(...L1.words);
    expect(nextBlock(base({ progress: { l1: checked }, cards: allMet }))).toEqual({ kind: "phrases", lessonId: "l1", part: 0, ids: ["p:A.", "p:B.", "p:C."] });
    expect(nextBlock(base({ progress: { l1: { ...checked, blocks: ["phrases:0"] } }, cards: allMet }))).toMatchObject({ kind: "phrases", part: 1, ids: ["p:D."] });
    expect(nextBlock(base({ progress: { l1: { ...checked, blocks: ["phrases:0", "phrases:1"] } }, cards: allMet })).kind).toBe("grammar");
    expect(nextBlock(base({ progress: { l1: { ...checked, blocks: ["phrases:0", "phrases:1", "grammar", "practice:0"] } }, cards: allMet }))).toEqual({ kind: "practice", lessonId: "l1", part: 1, parts: 2 });
  });
  it("a finished lesson's pack comes right after it, then the next lesson", () => {
    const cards = met(...L1.words, ...L1.phrases);
    expect(nextBlock(base({ progress: { l1: { done: true } }, cards }))).toEqual({ kind: "pack", packId: "pack" });
    expect(nextBlock(base({ progress: { l1: { done: true } }, packsDone: { pack: { done: true } }, cards }))).toEqual({ kind: "check", lessonId: "l2" });
  });
  it("a lesson finished by browsing still teaches its words not met yet", () => {
    expect(nextBlock(base({ progress: { l1: { done: true } }, cards: met("w:a") }))).toMatchObject({ kind: "learn", lessonId: "l1", ids: ["w:b", "w:c", "w:d", "w:e"] });
  });
  it("extra topics come after the course; with nothing left, free practice", () => {
    const cards = met(...L1.words, ...L1.phrases, "w:x");
    const done = { l1: { done: true }, l2: { done: true } };
    expect(nextBlock(base({ progress: done, packsDone: { pack: { done: true } }, cards }))).toEqual({ kind: "learn", topicId: "t", ids: ["w:t1", "w:t2"] });
    const all = { ...cards, ...met("w:t1", "w:t2") };
    expect(nextBlock(base({ progress: done, packsDone: { pack: { done: true } }, cards: all, known: ["w:x"] }))).toEqual({ kind: "free", ids: ["w:x"] });
  });
});

describe("reviews are mixed in, never piled up", () => {
  const due = Array.from({ length: 40 }, (_, i) => `w:d${i}`);
  it("old words before new ones, at most 8 per block", () => {
    const b = nextBlock(base({ progress: { l1: checked }, due }));
    expect(b).toEqual({ kind: "review", ids: due.slice(0, 8) });
  });
  it("never two review blocks in a row while there is something new", () => {
    expect(nextBlock(base({ progress: { l1: checked }, due, last: "review" })).kind).toBe("learn");
  });
  it("one or two words waiting don't interrupt phrases/grammar/practice", () => {
    const cards = met(...L1.words);
    expect(nextBlock(base({ progress: { l1: checked }, cards, due: ["w:a"] })).kind).toBe("phrases");
    expect(nextBlock(base({ progress: { l1: checked }, due: ["w:a"] })).kind).toBe("review");
  });
  it("weakest and most overdue first", () => {
    const info: Record<string, { strength: number; due: number; stage: number }> = { a: { strength: 0.9, due: 1, stage: 4 }, b: { strength: 0.2, due: 5, stage: 4 }, c: { strength: 0.5, due: 2, stage: 1 } };
    expect(reviewOrder(["a", "b", "c"], (id) => info[id])).toEqual(["c", "b", "a"]);
  });
});

describe("estimate", () => {
  it("counts the blocks left and the share done", () => {
    expect(remainingBlocks(base())).toBe(2 + 2 + 1 + 2 + 1 + 1 + 1); // l1: 6 words/4, 2 phrase parts, grammar, 2 practice · l2: 1 learn + 1 practice · pack
    expect(courseShare(base())).toBe(0);
    const doneAll = base({ progress: { l1: { done: true }, l2: { done: true } }, packsDone: { pack: { done: true } }, cards: met(...L1.words, ...L1.phrases, "w:x") });
    expect(remainingBlocks(doneAll)).toBe(0);
    expect(courseShare(doneAll)).toBe(1);
  });
  it("knows the lesson's blocks and when the last one completes it", () => {
    expect(lessonBlockIds(L1)).toEqual(["phrases:0", "phrases:1", "grammar", "practice:0", "practice:1"]);
    expect(completesLesson(L1, ["phrases:0", "phrases:1", "grammar", "practice:0"], "practice:1")).toBe(true);
    expect(completesLesson(L1, ["phrases:0"], "practice:1")).toBe(false);
  });
  it("skipped lessons count as finished: nothing taught, no pack, no remaining blocks", () => {
    const s = base({ progress: { l1: { skipped: 1 } } });
    expect(nextBlock(s)).toEqual({ kind: "check", lessonId: "l2" });
    expect(remainingBlocks(s)).toBe(remainingBlocks(base({ lessons: [L2], packs: [] })));
    expect(courseShare(s)).toBeGreaterThan(0.5);
    const all = base({ progress: { l1: { skipped: 1 }, l2: { skipped: 1 } } });
    expect(remainingBlocks(all)).toBe(0);
    expect(courseShare(all)).toBe(1);
    expect(nextBlock(all)).toMatchObject({ kind: "learn", topicId: "t" });
  });
  it("a lesson done by the quick check (known) isn't taught again", () => {
    const s = base({ progress: { l1: { done: true, known: true } }, packsDone: { pack: { done: true } } });
    expect(nextBlock(s)).toEqual({ kind: "check", lessonId: "l2" });
  });
  it("a skipped lesson studied later is simply done (done wins)", () => {
    const cards = met(...L1.words, ...L1.phrases);
    expect(nextBlock(base({ progress: { l1: { skipped: 1, done: true } }, cards }))).toEqual({ kind: "pack", packId: "pack" });
  });
});

describe("lessonStep (Today: step x of y)", () => {
  const l = { id: "x", words: ["w:a", "w:b"], phrases: ["p:1", "p:2", "p:3", "p:4"], hasGrammar: true, practiceParts: 2 };
  it("a new lesson is step 1 of words + phrase parts + grammar + practice parts", () => {
    expect(lessonStep(l, undefined, () => false)).toEqual({ step: 1, of: 6, started: false });
  });
  it("counts the words once all are met, then every finished block", () => {
    expect(lessonStep(l, undefined, (id) => id === "w:a")).toEqual({ step: 1, of: 6, started: true });
    expect(lessonStep(l, { blocks: ["phrases:0"] }, () => true)).toEqual({ step: 3, of: 6, started: true });
  });
  it("never goes past the last step", () => {
    const all = ["phrases:0", "phrases:1", "grammar", "practice:0", "practice:1"];
    expect(lessonStep(l, { blocks: all }, () => true).step).toBe(6);
  });
});

describe("lessonParts (rings and the part bar)", () => {
  const l = { id: "x", words: ["w:a", "w:b"], phrases: ["p:1", "p:2", "p:3", "p:4"], hasGrammar: true, practiceParts: 1 };
  it("counts parts, moves the percentage while words are learned, and fills when done", () => {
    expect(lessonParts(l, undefined, () => false)).toEqual({ done: 0, of: 5, percent: 0 });
    expect(lessonParts(l, undefined, (id) => id === "w:a")).toEqual({ done: 0, of: 5, percent: 10 });
    expect(lessonParts(l, { blocks: ["phrases:0", "seen:words"] }, () => true)).toEqual({ done: 2, of: 5, percent: 40 });
    expect(lessonParts(l, { done: true }, () => false)).toEqual({ done: 5, of: 5, percent: 100 });
  });
});
