import { expect, it } from "vitest";
import table from "../../src/content/syllables.json";
import { loadCourse } from "./load";
import { syllabify, syllableTable } from "./syllables";
import vocab from "../../src/content/levels/a1.1/vocabulary.json";

it("the syllable list is up to date (run `npm run syllables`)", () => {
  const words = [
    ...loadCourse().flatMap((lv) => lv.lessons.flatMap((l) => l.lesson.words.map((w) => w.de))),
    ...vocab.topics.flatMap((t) => t.words.map((w) => w.de)),
  ];
  expect(table, "run `npm run syllables`").toEqual(syllableTable(words));
});

it("German patterns split compounds correctly", () => {
  expect(syllabify("der Kühlschrank")).toBe("der Kühl·schrank");
  expect(syllabify("Schlafzimmer")).toBe("Schlaf·zim·mer");
  expect(syllabify("Fenster")).toBe("Fens·ter");
  expect(syllabify("Zucker")).toBe("Zu·cker");
  expect(syllabify("rot")).toBe("rot");
});

it("spoken syllables: single first vowel, i·e endings, a few overrides", () => {
  expect(syllabify("die Oma")).toBe("die O·ma");
  expect(syllabify("Abend")).toBe("A·bend");
  expect(syllabify("die Universität")).toBe("die U·ni·ver·si·tät");
  expect(syllabify("die Orange")).toBe("die O·ran·ge");
  expect(syllabify("die Familie")).toBe("die Fa·mi·li·e");
  expect(syllabify("Italien")).toBe("I·ta·li·en");
  expect(syllabify("der Pullover")).toBe("der Pul·lo·ver");
  expect(syllabify("das Abendessen")).toBe("das A·bend·es·sen");
  // no change where the first vowel is followed by two consonants, h, or another vowel
  expect(syllabify("arbeiten")).toBe("ar·bei·ten");
  expect(syllabify("der Euro")).not.toMatch(/^der E·u/);
  expect(syllabify("die Spiele")).not.toContain("i·e");
  expect(syllabify("nie")).toBe("nie");
  expect(syllabify("das Knie")).toBe("das Knie");
});
