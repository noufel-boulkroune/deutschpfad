/**
 * Guards for course content. Run on every build (npm test), so a broken
 * lesson file never reaches learners.
 */
import { describe, expect, it } from "vitest";
import { allListening, getLessons, getLevel, getPacks, getTopics, LEVELS } from ".";
import { numberToGerman } from "../domain/german";
import type { Entry } from "./types";
import { manifest } from "../services/audio/manifest";
import { audioKey, collectAudioTexts, storyWords } from "./audioTexts";
import type { Text } from "./types";

const lessons = getLessons();

/** Heuristic: English instruction text that should carry an Arabic translation. */
const looksEnglish = (s: string) => /\b(the|you|which|what|how|your|is|are|say|means?|word|correct|like)\b/i.test(s) && !/[äöüß]/i.test(s);

describe("course content", () => {
  it("every ready level has lessons and every unit lesson exists", () => {
    for (const lv of LEVELS.filter((l) => l.ready)) {
      const level = getLevel(lv.id);
      expect(level, lv.id).toBeDefined();
      for (const u of level!.units) for (const { id } of u.lessons) expect(lessons.some((l) => l.lesson.id === id), `${u.id} → ${id}`).toBe(true);
    }
  });

  it("extra packs follow a real lesson, have unique ids and every exercise explains itself", () => {
    const packs = getPacks();
    expect(packs.map((p) => p.id).sort()).toEqual(["pack-classroom", "pack-du-er-ihr", "pack-intro", "pack-pay", "pack-way", "pack-wv"]);
    for (const p of packs) {
      expect(lessons.some((l) => l.lesson.id === p.after), p.id).toBe(true);
      expect(lessons.some((l) => l.lesson.id === p.id), "pack ids must not clash with lesson ids").toBe(false);
      for (const ex of p.exercises) expect(ex.explain, p.id).toBeDefined();
    }
  });

  it.each([...lessons.map((l) => [l.lesson.id, l.lesson] as const), ...getPacks().map((p) => [p.id, p] as const)])("%s is well-formed", (_, lesson) => {
    expect(lesson.title).toBeTruthy();
    expect(lesson.goal.en && lesson.goal.ar).toBeTruthy();
    for (const e of [...lesson.words, ...lesson.phrases]) expect(e.de && e.en && e.ar, e.de).toBeTruthy();
    for (const g of lesson.grammar) {
      expect(g.heading.en && g.heading.ar && g.body.en && g.body.ar).toBeTruthy();
      if (g.table) for (const c of g.table.germanColumns) expect(c).toBeLessThan(g.table.rows[0].length);
    }
    const english: string[] = [];
    const check = (t: Text) => { if (typeof t === "string" && looksEnglish(t)) english.push(t); };
    lesson.exercises.forEach((ex, i) => {
      const where = `${lesson.id} exercise ${i}`;
      if (ex.explain) expect(ex.explain.en && ex.explain.ar, where).toBeTruthy();
      switch (ex.type) {
        case "choice":
        case "listen":
          expect(ex.answer, where).toBeGreaterThanOrEqual(0);
          expect(ex.answer, where).toBeLessThan(ex.options.length);
          ex.options.forEach(check);
          if (ex.type === "choice") check(ex.prompt);
          break;
        case "fill":
          expect(ex.accept.length, where).toBeGreaterThan(0);
          check(ex.prompt);
          break;
        case "order":
          expect(ex.words.length, where).toBeGreaterThan(1);
          break;
        case "match":
          expect(ex.pairs.length, where).toBeGreaterThan(1);
          break;
      }
    });
    expect(english, "English text without Arabic (use {en, ar})").toEqual([]);
  });

  it("no German word or phrase appears twice in one lesson (one card, one meaning)", () => {
    for (const { lesson } of getLessons()) {
      const seen = new Set<string>();
      for (const e of [...lesson.words, ...lesson.phrases]) {
        expect(seen.has(e.de), `${lesson.id}: "${e.de}" twice — merge the meanings ("she / they")`).toBe(false);
        seen.add(e.de);
      }
    }
  });
  it("visual cues are valid, unique inside a lesson/topic, and cover colours and numbers", () => {
    const groups = [
      ...getLessons().map(({ lesson }) => ({ id: lesson.id, entries: [...lesson.words, ...lesson.phrases] as Entry[] })),
      ...getTopics().map((t) => ({ id: "topic:" + t.id, entries: t.words as Entry[] })),
    ];
    const colours = new Set(getTopics().find((t) => t.id === "colors")!.words.map((w) => w.de).filter((d) => d !== "die Farbe"));
    const numbers = new Map(Array.from({ length: 101 }, (_, n) => [numberToGerman(n), String(n)]));
    for (const g of groups) {
      const seen = new Set<string>();
      for (const e of g.entries) {
        if (colours.has(e.de)) expect(e.visual?.kind, `${g.id}: colour "${e.de}" needs a swatch`).toBe("color");
        if (numbers.has(e.de)) expect(e.visual, `${g.id}: number "${e.de}" needs digits`).toEqual({ kind: "digits", value: numbers.get(e.de) });
        if (!e.visual) continue;
        if (e.visual.kind === "color") expect(e.visual.value, e.de).toMatch(/^#[0-9a-f]{6}$/);
        if (e.visual.kind === "digits") expect(e.visual.value, e.de).toMatch(/^\d+$/);
        if (e.visual.kind === "emoji") expect(e.visual.value.length, e.de).toBeGreaterThan(0);
        const key = `${e.visual.kind}:${e.visual.value}`;
        expect(seen.has(key), `${g.id}: two words share the cue ${e.visual.value} ("${e.de}")`).toBe(false);
        seen.add(key);
      }
    }
  });
  it("vocabulary bank entries are complete and unique", () => {
    const topics = getTopics();
    expect(topics.length).toBeGreaterThan(0);
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
    const seen = new Set<string>();
    for (const tp of topics) {
      expect(tp.name.en && tp.name.ar, tp.id).toBeTruthy();
      for (const w of tp.words) {
        expect(w.de && w.en && w.ar, `${tp.id}: ${w.de}`).toBeTruthy();
        expect(seen.has(w.de), `duplicate ${w.de}`).toBe(false);
        seen.add(w.de);
      }
    }
  });

  it("every German text has natural recorded audio", () => {
    if (!Object.keys(manifest.clips).length) return; // audio not generated yet
    const missing = collectAudioTexts([...lessons.map((l) => l.lesson), ...getPacks().filter((p) => !p.audioPending)], getTopics(), allListening()).filter((x) => !manifest.clips[audioKey(x)]).map((x) => audioKey(x));
    expect(missing, "run `npm run audio`").toEqual([]);
  });
});

it("MEET example sentences come from the course and have recorded audio", async () => {
  const { allEntries, exampleSentence } = await import(".");
  const words = allEntries().filter((e) => e.kind === "word");
  const withExample = words.map((e) => exampleSentence(e)).filter((x): x is string => !!x);
  expect(withExample.length).toBeGreaterThan(40);
  for (const ex of withExample) expect(manifest.clips[ex], ex).toBeDefined();
  expect(exampleSentence({ de: "das Wasser", group: "a11-10" })).toBe("Ein Glas Wasser, bitte.");
  expect(exampleSentence({ de: "wo", group: "a11-01" })).not.toMatch(/–/);
});

describe("listening content (U5)", () => {
  const units = allListening();
  it("one dialogue + story per Stunde 1–9, valid questions, dictation lines, both languages", () => {
    expect(units.map((u) => u.unitId).sort()).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"]);
    for (const u of units) {
      const qs = [...u.dialogue.questions, ...u.story.questions];
      for (const q of qs) {
        expect(q.prompt.en && q.prompt.ar, u.unitId).toBeTruthy();
        expect(q.answer, u.unitId).toBeGreaterThanOrEqual(0);
        expect(q.answer, u.unitId).toBeLessThan(q.options.length);
        expect(new Set(q.options.map((o) => o.en)).size, u.unitId).toBe(q.options.length);
      }
      for (const i of u.dialogue.dictation) expect(u.dialogue.lines[i], `${u.unitId} dictation ${i}`).toBeDefined();
      for (const l of [...u.dialogue.lines, ...u.story.sentences]) { expect(l.en && l.ar, l.de).toBeTruthy(); expect(/\d/.test(l.de), l.de).toBe(false); }
      expect(new Set(u.dialogue.lines.map((l) => l.speaker))).toEqual(new Set(["A", "B"]));
    }
  });
  it("every story word can be tapped: it has a meaning (geht's → geht)", () => {
    for (const u of units) for (const s of u.story.sentences) for (const w of storyWords(s.de)) {
      const k = w.toLowerCase();
      expect(u.story.glossary[k] ?? u.story.glossary[k.replace(/['’]s$/, "")], `${u.unitId}: ${w}`).toBeDefined();
    }
  });
});
