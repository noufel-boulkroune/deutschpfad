import { useEffect, useRef, type ReactNode } from "react";

/**
 * The bottom bar: every control the learner needs (replay, mic, check,
 * continue) lives here, in thumb reach. Its height is published as --bar-h
 * so the page always leaves room for it.
 */
export function ActionBar({ children, tone, className = "" }: { children: ReactNode; tone?: "ok" | "no"; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--bar-h"); };
  }, []);
  return (
    <div ref={ref} className={`actionbar ${tone ? "sheet " + tone : ""} ${className}`}>
      <div>{children}</div>
    </div>
  );
}

/** A row of controls inside the bar: small round tools on the side, the main button filling the rest. */
export const BarRow = ({ children }: { children: ReactNode }) => <div className="barrow">{children}</div>;
