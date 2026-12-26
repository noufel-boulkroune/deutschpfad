import { useEffect, useRef, type ReactNode } from "react";

/**
 * The bottom bar: every control the learner needs (replay, mic, check,
 * continue) lives here, in thumb reach. Its height is published as --bar-h
 * so the page always leaves room for it. `sticky`: the bar follows the content (right under a short
 * page, stuck to the bottom of a long one) — used on intro screens so the buttons aren't far below.
 */
export function ActionBar({ children, tone, className = "", sticky = false }: { children: ReactNode; tone?: "ok" | "no"; className?: string; sticky?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || sticky) return; // a sticky bar sits in the page flow: no room to reserve
    const root = document.documentElement;
    const set = () => root.style.setProperty("--bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--bar-h"); };
  }, [sticky]);
  return (
    <div ref={ref} className={`actionbar ${sticky ? "sticky" : ""} ${tone ? "sheet " + tone : ""} ${className}`}>
      <div>{children}</div>
    </div>
  );
}

/** A row of controls inside the bar: small round tools on the side, the main button filling the rest. */
export const BarRow = ({ children }: { children: ReactNode }) => <div className="barrow">{children}</div>;
