/** A picture for a concrete word: one consistent 3D set (Microsoft Fluent Emoji), or none. */
import data from "./pictures.json";
import type { Entry, Lesson } from "./types";

export interface PictureInfo { icon: string }
export const pictures = data.words as Record<string, PictureInfo>;

/** File under public/pictures/ for a German entry ("der Tisch – die Tische" uses "der Tisch"), or null. */
export function pictureFile(de: string): string | null {
  const p = pictures[de.split(" – ")[0]];
  return p ? `icons/${p.icon}.webp` : null;
}

export function withPicture<T extends Entry>(e: T): T {
  const file = pictureFile(e.de);
  return file ? { ...e, visual: { kind: "image", value: file } } : e;
}

export const withPictures = <T extends Pick<Lesson, "words">>(lesson: T): T => ({ ...lesson, words: lesson.words.map(withPicture) });
