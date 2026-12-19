import { expect, it } from "vitest";
import { levelSlug, slugify, uniqueSlugs } from "./slug";

it("turns German titles into readable ASCII slugs", () => {
  expect(slugify("Hallo! Ich heiße …")).toBe("hallo-ich-heisse");
  expect(slugify("Woher kommst du?")).toBe("woher-kommst-du");
  expect(slugify("Länder & Sprachen")).toBe("laender-und-sprachen");
  expect(slugify("Grüße, Größe, Straße")).toBe("gruesse-groesse-strasse");
  expect(slugify("Café")).toBe("cafe");
  expect(slugify("Zahlen 0–100")).toBe("zahlen-0-100");
});

it("keeps slugs unique and short", () => {
  expect(uniqueSlugs(["Das Alphabet", "Das Alphabet", "Laute"])).toEqual(["das-alphabet", "das-alphabet-2", "laute"]);
  expect(slugify("a".repeat(100)).length).toBeLessThanOrEqual(60);
  expect(uniqueSlugs(["…"])).toEqual(["lesson"]);
});

it("level slugs", () => {
  expect(levelSlug("A1.1")).toBe("a1-1");
});
