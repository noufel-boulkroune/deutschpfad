/** URL slugs for study pages: "Hallo! Ich heiße …" → "hallo-ich-heisse". Pure, unit tested. */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "") // é → e
    .replace(/&/g, " und ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/** Slugs for a list of titles, unique within the list (duplicates get -2, -3 …). */
export function uniqueSlugs(titles: string[]): string[] {
  const seen = new Map<string, number>();
  return titles.map((t) => {
    const base = slugify(t) || "lesson";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  });
}

/** "A1.1" → "a1-1" (level part of study-page URLs). */
export const levelSlug = (levelId: string) => slugify(levelId.replace(".", "-"));
