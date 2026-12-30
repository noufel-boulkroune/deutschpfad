import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { allEntries, getLessons } from ".";
import { pictureFile, pictures } from "./pictures";

describe("pictures", () => {
  it("every listed picture file exists and belongs to a course word", () => {
    const words = new Set(allEntries().map((e) => e.de.split(" – ")[0]));
    for (const de of Object.keys(pictures)) {
      expect(words.has(de), de).toBe(true);
      const f = pictureFile(de);
      expect(f && existsSync(resolve("public/pictures", f)), de).toBeTruthy();
    }
  });
  it("lesson words carry their picture", () => {
    const chair = getLessons().flatMap((l) => l.lesson.words).find((w) => w.de === "der Stuhl");
    expect(chair?.visual).toEqual({ kind: "image", value: pictureFile("der Stuhl") });
  });
});
