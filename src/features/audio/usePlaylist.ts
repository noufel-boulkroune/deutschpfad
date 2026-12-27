/**
 * One player for everything longer than one line (dialogues, stories, Play all, Listen → repeat):
 * Play/Pause, Stop, previous/next line, replay the line, speed 1× / 0.75×. Built on the one audio
 * service (audio.playSequence), so anything else that plays — or audio.stop() on Next, route change,
 * hidden tab — ends it too: there are never two sounds at once.
 * Rules (where Play starts, prev/next) are pure: domain/playlist.ts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { IDLE, nextLine, nextSpeed, playFrom, prevLine, type PlayerPos, type Speed } from "../../domain/playlist";
import { audio } from "../../services/audio";

export interface PlaylistItem {
  text: string;
  male?: boolean;
  /** Silence after the line (ms). Default 450. */
  gapAfterMs?: number;
}

export interface PlaylistEvents {
  /** A line starts (highlight, karaoke, scroll). */
  onLine?: (i: number, speed: Speed) => void;
  /** A line was heard to the end (listening time). */
  onHeard?: (i: number, speed: Speed) => void;
  /** The whole list (not a single line) was heard to the end. */
  onEnd?: () => void;
  /** Playback stopped for any reason (clear karaoke timers). */
  onHalt?: () => void;
  /** Interrupted by other audio / the mic: end (idle) instead of pausing on the line (Listen → repeat). */
  endOnInterrupt?: boolean;
}

export interface Playlist {
  pos: PlayerPos;
  speed: Speed;
  count: number;
  /** Play from line `from` (default: where it was paused) to the end. */
  play: (from?: number) => void;
  /** Play only line i, then wait (line by line). */
  playLine: (i: number) => void;
  pause: () => void;
  stop: () => void;
  prev: () => void;
  next: () => void;
  replay: () => void;
  toggleSpeed: () => void;
}

export function usePlaylist(items: PlaylistItem[], events: PlaylistEvents = {}): Playlist {
  const [pos, setPos] = useState<PlayerPos>(IDLE);
  const [speed, setSpeed] = useState<Speed>(1);
  const ref = useRef({ items, events, pos, speed });
  useEffect(() => { ref.current = { items, events, pos, speed }; });
  const cancel = useRef<(() => void) | null>(null);
  /** True while we cancel our own sequence (so onCancel doesn't overwrite the new state). */
  const quiet = useRef(false);

  const halt = useCallback(() => {
    quiet.current = true;
    cancel.current?.();
    cancel.current = null;
    quiet.current = false;
    ref.current.events.onHalt?.();
  }, []);

  const run = useCallback((from: number, only: boolean, sp: Speed = ref.current.speed) => {
    halt();
    const list = ref.current.items;
    if (!list.length) return;
    const slice = only ? [list[from]] : list.slice(from);
    setPos({ status: "playing", index: from });
    cancel.current = audio.playSequence(
      slice.map((x) => ({ text: x.text, male: x.male, rate: sp, gapAfterMs: x.gapAfterMs ?? 450 })),
      {
        onItem: (i, phase) => {
          if (phase === "play") { setPos({ status: "playing", index: from + i }); ref.current.events.onLine?.(from + i, sp); }
          else ref.current.events.onHeard?.(from + i, sp);
        },
        onDone: () => {
          cancel.current = null;
          ref.current.events.onHalt?.();
          if (only) setPos({ status: "paused", index: from }); // line by line: wait on this line
          else { setPos(IDLE); ref.current.events.onEnd?.(); }
        },
        // Something else played or audio.stop() ran (Next, route change, hidden tab): show "paused" on that line.
        onCancel: () => {
          if (quiet.current) return;
          cancel.current = null;
          ref.current.events.onHalt?.();
          setPos((p) => (p.index == null || ref.current.events.endOnInterrupt ? IDLE : { status: "paused", index: p.index }));
        },
      },
    );
  }, [halt]);

  useEffect(() => () => { quiet.current = true; cancel.current?.(); }, []);

  const n = items.length;
  const playing = pos.status === "playing";
  return {
    pos, speed, count: n,
    play: (from) => run(from ?? playFrom(ref.current.pos, n), false),
    playLine: (i) => run(i, true),
    pause: () => { halt(); setPos((p) => (p.index == null ? IDLE : { status: "paused", index: p.index })); },
    stop: () => { halt(); setPos(IDLE); },
    prev: () => run(prevLine(pos, n), !playing),
    next: () => { const i = nextLine(pos, n); if (i == null) { halt(); setPos(IDLE); return; } run(i, !playing); },
    replay: () => run(playFrom(pos, n), true),
    toggleSpeed: () => {
      const s = nextSpeed(speed);
      setSpeed(s);
      if (playing && pos.index != null) run(pos.index, false, s); // hear the change at once
    },
  };
}
