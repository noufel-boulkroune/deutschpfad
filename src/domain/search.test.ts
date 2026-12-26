import { describe, expect, it } from "vitest";
import { searchDocs } from "../content";
import { askTeacherRequest, buildIndex, fold, hitHref, queryTerms, search, type SearchDoc } from "./search";

const idx = buildIndex(searchDocs());
const first = (q: string) => search(idx, q)[0]?.doc;

describe("search: folding", () => {
  it("German umlauts / ß and Arabic variants meet their plain spellings", () => {
    expect(fold("Mädchen")).toBe(fold("Maedchen"));
    expect(fold("Straße")).toBe(fold("strasse"));
    expect(fold("الماءُ")).toBe(fold("الماء"));
    expect(fold("إسم")).toBe(fold("اسم"));
    expect(fold("\u200fIch")).toBe("ich");
    expect(queryTerms("الطاولة كبيرة")).toEqual(["طاوله", "كبيره"]);
  });
});

describe("search: the course", () => {
  it("finds the same word from German, English or Arabic", () => {
    expect(first("Wasser")?.de).toMatch(/Wasser/);
    expect(first("water")?.de).toMatch(/Wasser/);
    expect(search(idx, "ماء").some((h) => /Wasser/.test(h.doc.de))).toBe(true);
  });
  it("forgives umlauts and capitals; every query word must match", () => {
    expect(search(idx, "madchen").some((h) => h.doc.de.includes("Mädchen"))).toBe(true);
    expect(search(idx, "wie spat ist es").some((h) => h.doc.de === "Wie spät ist es?")).toBe(true);
    expect(search(idx, "Wasser xyzzy")).toEqual([]);
    expect(search(idx, "   ")).toEqual([]);
  });
  it("finds grammar and the Grundlagen, and links to the right lesson step", () => {
    const g = search(idx, "Akkusativ").find((h) => h.doc.kind === "grammar");
    expect(g).toBeTruthy();
    expect(hitHref(g!.doc)).toMatch(/^\/lesson\/a11-[a-z0-9]+\/grammar$/);
    expect(search(idx, "der die das").some((h) => h.doc.lessonId === "a11-g01")).toBe(true);
  });
  it("one result per German text (a word in a lesson and in a topic)", () => {
    const des = search(idx, "rot", 50).filter((h) => h.doc.kind === "word").map((h) => h.doc.de);
    expect(new Set(des).size).toBe(des.length);
  });
  it("grammar sections are never merged as duplicates", () => {
    const all = searchDocs().filter((d) => d.kind === "grammar" && /\bnicht\b/i.test(`${d.en} ${d.more}`)).length;
    expect(search(idx, "nicht", 200).filter((h) => h.doc.kind === "grammar").length).toBe(all);
  });
  it("an Arabic query with ال ranks the plain word first", () => {
    expect(first("القهوة")?.de).toBe("der Kaffee");
    expect(first("الكتاب")?.de).toBe("das Buch");
  });
  it("topic words link to the word list", () => {
    const d: SearchDoc = { id: "x", kind: "word", de: "beige", en: "beige", ar: "بيج", topicId: "colors", where: "Colours" };
    expect(hitHref(d)).toBe("/words");
  });
});

describe("Ask the teacher", () => {
  it("is grounded in the numbered top results and asks for citations, in the learner's language", () => {
    const hits = search(idx, "Akkusativ");
    const en = askTeacherRequest("Wann sage ich den?", hits, "en");
    expect(en.system).toContain("[1]");
    expect(en.system).toContain("Never invent grammar");
    expect(en.question).toBe("Wann sage ich den?");
    expect(askTeacherRequest("?", hits, "ar").system).toContain("لا تخترع");
  });
});
