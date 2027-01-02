/**
 * Hands-free speaking (owner feedback 2026-12-30): open the microphone by itself once nothing is
 * playing. The browser already stops listening after a pause. Gives up after MAX_AUTO quiet or failed
 * turns, so it never loops; the mic button still works.
 */
import { useEffect, useRef } from "react";
import { useAudioState } from "../../services/audio";
import { sfx } from "../../services/audio/sfx";
import { useDevice } from "../../services/device";

export const MAX_AUTO = 3;
/** Short, but longer than the delay before a replay after a miss. */
const QUIET_MS = 250;
/** Lets the beep end before the microphone opens. */
const BEEP_MS = 150;

export const useHandsFree = () => useDevice((s) => s.handsFree !== false);

export function useAutoMic(wanted: boolean, key: string, start: () => void) {
  const on = useHandsFree();
  const playing = useAudioState((s) => s.playing);
  const count = useRef({ key, n: 0 });
  const run = useRef(start);
  useEffect(() => { run.current = start; });
  useEffect(() => {
    if (count.current.key !== key) count.current = { key, n: 0 };
    if (!on || !wanted || playing || count.current.n >= MAX_AUTO) return;
    let open: ReturnType<typeof setTimeout> | undefined;
    const id = setTimeout(() => {
      if (document.hidden) return;
      sfx.ready();
      open = setTimeout(() => { count.current.n++; run.current(); }, BEEP_MS);
    }, QUIET_MS);
    return () => { clearTimeout(id); clearTimeout(open); };
  }, [on, wanted, playing, key]);
}
