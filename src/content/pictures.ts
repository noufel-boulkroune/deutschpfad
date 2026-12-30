/** Real pictures for concrete words (owner feedback 2026-12-29): a photo when fetched, else a Mulberry symbol, else our drawing. */
import data from "./pictures.json";
import type { Entry, Lesson } from "./types";

export interface PictureInfo { symbol?: string; drawing?: string; wiki?: string; /** false = rejected by the owner: keep the drawing. */
  photo?: string | false; credit?: { author: string; license: string; url: string } }
export const pictures = data.words as Record<string, PictureInfo>;

/** File under public/pictures/ for a German entry ("der Tisch – die Tische" uses "der Tisch"), or null. */
export function pictureFile(de: string): string | null {
  const p = pictures[de.split(" – ")[0]];
  if (!p) return null;
  return p.photo ? `photo/${p.photo}` : p.symbol ? `symbols/${p.symbol}.svg` : p.drawing ? `drawings/${p.drawing}.svg` : null;
}

export function withPicture<T extends Entry>(e: T): T {
  const file = pictureFile(e.de);
  return file ? { ...e, visual: { kind: "image", value: file } } : e;
}

export const withPictures = <T extends Pick<Lesson, "words">>(lesson: T): T => ({ ...lesson, words: lesson.words.map(withPicture) });
