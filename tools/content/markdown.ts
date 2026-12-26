/**
 * Course content → Markdown (llms-full.txt, MCP resources). German | English | Arabic.
 * Pure string building; no private content ever passes through here.
 */
import type { Entry, Exercise, Text } from "../../src/content/types";
import type { LoadedLesson, LoadedLevel } from "./load";

const L = (t: Text | undefined, lang: "en" | "ar" = "en") => (t == null ? "" : typeof t === "string" ? t : t[lang] || t.en);
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function entryTable(entries: Entry[]): string {
  if (!entries.length) return "";
  return ["| German | English | العربية |", "|---|---|---|", ...entries.map((e) => `| ${cell(e.de)} | ${cell(e.en)} | ${cell(e.ar)} |`)].join("\n");
}

/** A practice question and its answer, as text. */
export function exerciseText(ex: Exercise): { question: string; answer: string } {
  switch (ex.type) {
    case "choice": return { question: `${L(ex.prompt)} — options: ${ex.options.map((o) => L(o)).join(" / ")}`, answer: L(ex.options[ex.answer]) };
    case "listen": return { question: `Listen: “${ex.audio}” — which one did you hear? ${ex.options.map((o) => L(o)).join(" / ")}`, answer: L(ex.options[ex.answer]) };
    case "fill": return { question: `Fill the gap: ${L(ex.prompt)}`, answer: ex.accept[0] };
    case "order": return { question: `Put in order: ${ex.words.filter((w) => !/^[.?!,;:]$/.test(w)).sort().join(" · ")}${ex.translation ? ` (${ex.translation.en})` : ""}`, answer: ex.words.join(" ").replace(/ ([.?!,])/g, "$1") };
    case "match": return { question: `Match: ${ex.pairs.map((p) => p.de).join(", ")}`, answer: ex.pairs.map((p) => `${p.de} = ${p.en}`).join("; ") };
    case "speak": return { question: `Say: ${ex.text}`, answer: ex.translation?.en ?? "" };
    case "dictation": return { question: "Listen and write the sentence.", answer: ex.text };
    case "pairs": return { question: `Listen: which word do you hear? ${ex.options.join(" / ")}`, answer: ex.options[ex.answer] };
    case "sort": return { question: `Sort into der / die / das: ${ex.nouns.map((n) => n.replace(/^(der|die|das)\s+/, "")).join(", ")}`, answer: ex.nouns.join(", ") };
    case "mistake": return { question: `Find the mistake: ${ex.words.join(" ").replace(/ ([.?!,;:])/g, "$1")}`, answer: ex.correct };
    case "conjugate": return { question: `Conjugate: ${ex.verb}`, answer: ex.rows.map((r) => `${r.person} ${r.form}`).join(", ") };
    case "picture": return { question: `${ex.visual.value} — ${ex.options.join(" / ")}`, answer: ex.options[ex.answer] };
    case "dialogue": return { question: `Dialogue: ${ex.lines.map((l) => `${l.speaker}: ${l.de}`).join(" ")} — ${ex.questions.map((q) => L(q.prompt)).join(" ")}`, answer: ex.questions.map((q) => L(q.options[q.answer])).join("; ") };
    case "write": return { question: `Write: ${L(ex.task)}`, answer: ex.model };
  }
}

export function lessonMarkdown(level: LoadedLevel, l: LoadedLesson, opts: { practice?: boolean } = {}): string {
  const { lesson } = l;
  const unitName = l.unit.number == null ? L(l.unit.name) : `Stunde ${l.unit.number} – ${L(l.unit.name)}`;
  const parts = [
    `## Lesson ${l.index}: ${lesson.title} (${level.level.id}, ${unitName})`,
    `${L(lesson.subtitle)} — ${lesson.subtitle.ar}`,
    `**Goal:** ${lesson.goal.en} — ${lesson.goal.ar}`,
  ];
  if (lesson.words.length) parts.push("### Words", entryTable(lesson.words));
  if (lesson.phrases.length) parts.push("### Phrases", entryTable(lesson.phrases));
  for (const g of lesson.grammar) {
    parts.push(`### Grammar: ${g.heading.en} — ${g.heading.ar}`, g.body.en, g.body.ar);
    if (g.table) {
      const [head, ...rows] = g.table.rows;
      parts.push([`| ${head.map(cell).join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n"));
    }
  }
  if (opts.practice !== false && lesson.exercises.length) {
    parts.push("### Practice (answers after the arrow)");
    lesson.exercises.forEach((ex, i) => { const { question, answer } = exerciseText(ex); parts.push(`${i + 1}. ${question} → **${answer}**`); });
  }
  return parts.filter(Boolean).join("\n\n");
}

export function vocabularyMarkdown(level: LoadedLevel): string {
  return level.topics.map((t) => `### ${t.name.en} — ${t.name.ar}\n\n${entryTable(t.words)}`).join("\n\n");
}
