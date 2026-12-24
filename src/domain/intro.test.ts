import { expect, it } from "vitest";
import { cleanName, INTRO_COUNTRIES, INTRO_JOBS, introSentences, joinUnd } from "./intro";

it("builds a correct German introduction from the learner's choices", () => {
  const iraq = INTRO_COUNTRIES.findIndex((c) => c.en === "Iraq");
  expect(introSentences({ name: "Karim", country: iraq, city: "Köln", languages: ["Arabisch", "Englisch"], job: 0 })).toEqual([
    "Hallo!", "Ich heiße Karim.", "Ich komme aus dem Irak.", "Ich wohne in Köln.", "Ich spreche Arabisch, Englisch und ein bisschen Deutsch.", INTRO_JOBS[0].de,
  ]);
  expect(introSentences({ name: "", country: -1, city: "", languages: [], job: -1 })).toEqual(["Hallo!", "Ich spreche ein bisschen Deutsch."]);
});

it("names in Latin letters only (the German voice must read them)", () => {
  expect(cleanName("  Anne-Marie  O'Neil ")).toBe("Anne-Marie O'Neil");
  expect(cleanName("كريم")).toBe("");
  expect(cleanName("Zoë")).toBe("Zoë");
});

it("joins lists the German way", () => {
  expect(joinUnd(["A"])).toBe("A");
  expect(joinUnd(["A", "B"])).toBe("A und B");
  expect(joinUnd(["A", "B", "C"])).toBe("A, B und C");
});

it("every country uses the 'aus …' form", () => {
  for (const c of INTRO_COUNTRIES) expect(c.de).toMatch(/^aus (dem |der |den )?[A-ZÄÖÜ]/);
});
