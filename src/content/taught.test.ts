/** Nothing is asked before it was shown: the German of every right answer comes from this lesson or an earlier one. */
import { describe, expect, it } from "vitest";
import { getLessons } from ".";
import type { Exercise, Lesson } from "./types";

const tokens = (s: string) => (s.match(/\p{L}+/gu) ?? []).map((t) => t.toLowerCase());
const shown = (l: Lesson) => [
  ...[...l.words, ...l.phrases].map((e) => e.de),
  ...l.grammar.flatMap((g) => (g.table ? g.table.rows.slice(1).flatMap((r) => g.table!.germanColumns.map((c) => r[c] ?? "")) : [])),
  ...l.grammar.flatMap((g) => [g.heading.en, g.body.en]),
].flatMap(tokens);

/** The German a learner has to understand or produce to be right. */
function asked(x: Exercise): string[] {
  if (x.type === "listen") return [x.audio];
  if (x.type === "speak") return [x.text];
  if (x.type === "order") return x.words;
  if (x.type === "fill") return [x.accept[0], typeof x.prompt === "string" ? x.prompt : ""];
  if (x.type === "choice") { const o = x.options[x.answer]; return typeof o === "string" ? [o] : []; }
  if (x.type === "match") return x.pairs.map((p) => p.de);
  return [];
}

/** Names and places need no teaching; "sch" is a sound shown as a chunk. */
const NAMES = new Set("benali oran marco anna sara hanna hannas annaba sch".split(" "));
const NUMBER = /^(\p{L}*und)?\p{L}*(zehn|zig|ßig|hundert|tausend)$/u;
const IRREGULAR: Record<string, string> = { liest: "lesen" };
/** A present-tense form of a verb already shown (the endings are the grammar being practised). */
const formOf = (t: string, seen: ReadonlySet<string>) => {
  if (IRREGULAR[t]) return seen.has(IRREGULAR[t]);
  const stem = t.replace(/(st|e|t)$/, "");
  return stem !== t && seen.has(`${stem}en`);
};

describe("learn before you are tested", () => {
  it("no right answer uses a word the learner hasn't been shown", () => {
    const seen = new Set<string>();
    const problems: string[] = [];
    for (const { lesson, unit } of getLessons()) {
      shown(lesson).forEach((t) => seen.add(t));
      if (unit.optional) continue;
      lesson.exercises.forEach((x, i) => {
        const unknown = [...new Set(asked(x).flatMap(tokens))].filter((t) => !seen.has(t) && !NAMES.has(t) && !NUMBER.test(t) && !formOf(t, seen));
        // a sentence with its meaning on screen may carry a helper word ("im", "Café")
        if (unknown.length && !(x.type === "fill" && x.translation)) problems.push(`${lesson.id}#${i} ${x.type}: ${unknown.join(", ")}`);
      });
    }
    expect(problems).toEqual([]);
  });
});
