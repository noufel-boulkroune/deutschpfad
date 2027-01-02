/** A picture for a concrete word: one line-icon set (Phosphor), or none. No emojis (owner 2027-01-02). */
import data from "./pictures.json";
import type { Entry, Lesson } from "./types";

export interface PictureInfo { icon: string }
export const pictures = data.words as Record<string, PictureInfo>;

/** File under public/pictures/ for a German entry ("der Tisch – die Tische" uses "der Tisch"), or null. */
export function pictureFile(de: string): string | null {
  const p = pictures[de.split(" – ")[0]];
  return p ? `icons/${p.icon}.svg` : null;
}

export function withPicture<T extends Entry>(e: T): T {
  const file = pictureFile(e.de);
  if (file) return { ...e, visual: { kind: "image", value: file } };
  return e.visual?.kind === "emoji" ? { ...e, visual: undefined } : e;
}

export const withPictures = <T extends Pick<Lesson, "words">>(lesson: T): T => ({ ...lesson, words: lesson.words.map(withPicture) });
