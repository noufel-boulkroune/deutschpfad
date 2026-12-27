/**
 * Rules for the player bar (dialogues, stories, every multi-line audio). Pure, unit tested.
 * The player is either idle (nothing chosen), playing a line, or paused on a line; Play after a
 * pause starts that line again from its beginning (clips are short, mid-clip resume isn't worth it).
 */

export const SPEEDS = [1, 0.75] as const;
export type Speed = (typeof SPEEDS)[number];

export type PlayerStatus = "idle" | "playing" | "paused";

export interface PlayerPos {
  status: PlayerStatus;
  /** The line playing / paused on (null when idle). */
  index: number | null;
}

export const IDLE: PlayerPos = { status: "idle", index: null };

export const clampLine = (i: number, n: number) => Math.max(0, Math.min(Math.max(0, n - 1), i));

/** Where Play starts: the paused line, else the first line. */
export const playFrom = (p: PlayerPos, n: number) => clampLine(p.index ?? 0, n);

/** ⏮ goes to the line before the current one (stays on the first). */
export const prevLine = (p: PlayerPos, n: number) => clampLine((p.index ?? 0) - 1, n);

/** ⏭ goes to the line after the current one; null past the last line (nothing left). */
export const nextLine = (p: PlayerPos, n: number) => {
  const i = p.index == null ? 0 : p.index + 1;
  return i < n ? i : null;
};

/** 1× ↔ 0.75×. */
export const nextSpeed = (s: Speed): Speed => (s === 1 ? 0.75 : 1);

/** "3 / 8" (1-based) for the line shown, or null when idle. */
export const lineCounter = (p: PlayerPos, n: number) => (p.index == null || !n ? null : { line: p.index + 1, of: n });
