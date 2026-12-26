import { useEffect, useRef } from "react";

/**
 * Keyboard shortcuts for desktop learners: { Enter: fn, " ": fn, "1": fn … }.
 * Ignored while typing in a text field (except Enter, which forms handle).
 */
export function useKeys(map: Record<string, (() => void) | undefined | false>, active = true) {
  const ref = useRef(map);
  useEffect(() => { ref.current = map; });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (typing) return;
      // A dialog is open (e.g. "Explain this" over the feedback sheet): page shortcuts must not fire behind it.
      if (document.body.classList.contains("modal-open")) return;
      if (e.target instanceof HTMLButtonElement && (e.key === "Enter" || e.key === " ")) return; // the focused button handles it
      const f = ref.current[e.key];
      if (f) { e.preventDefault(); f(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}
