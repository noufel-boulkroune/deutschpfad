/**
 * Hands-free speaking (owner feedback 2026-12-30): open the microphone by itself once nothing is
 * playing. The browser already stops listening after a pause. Gives up after MAX_AUTO quiet or failed
 * turns, so it never loops; the mic button still works.
 */
import { useEffect, useRef } from "react";
import { useAudioState } from "../../services/audio";
import { useDevice } from "../../services/device";

export const MAX_AUTO = 3;
/** Longer than the pause between the normal and the slow playback. */
const QUIET_MS = 900;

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
    const id = setTimeout(() => { if (!document.hidden) { count.current.n++; run.current(); } }, QUIET_MS);
    return () => clearTimeout(id);
  }, [on, wanted, playing, key]);
}
