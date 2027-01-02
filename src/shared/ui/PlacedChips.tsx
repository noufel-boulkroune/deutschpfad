/**
 * The tiles already chosen in a "build it" answer: tap one to take it back, drag it (finger or mouse) or
 * use ← → to move it, so a missed letter doesn't mean starting over (owner 2027-01-02).
 */
import { useEffect, useRef, useState } from "react";

/** `list` with the entry at `from` moved to `to`. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const SLOP = 8; // px before a press counts as a drag, so a shaky tap still removes

export function PlacedChips({ items, label, disabled, onChange, className = "" }: {
  /** Ids of the chosen tiles, in answer order. */
  items: number[];
  label: (id: number) => string;
  disabled?: boolean;
  onChange: (next: number[]) => void;
  className?: string;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const els = useRef(new Map<number, HTMLButtonElement>());
  const now = useRef(items);
  useEffect(() => { now.current = items; });
  const dragged = useRef(false);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  const start = (id: number, e: React.PointerEvent) => {
    if (disabled || e.button > 0) return;
    stop.current?.();
    dragged.current = false;
    const x0 = e.clientX, y0 = e.clientY;
    const move = (ev: PointerEvent) => {
      if (!dragged.current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < SLOP) return;
      dragged.current = true;
      setDrag(id);
      const list = now.current, from = list.indexOf(id);
      const to = list.findIndex((other) => {
        const r = els.current.get(other)?.getBoundingClientRect();
        return !!r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      });
      if (from < 0 || to < 0 || to === from) return;
      const r = els.current.get(list[to]!)!.getBoundingClientRect(), mine = els.current.get(id)!.getBoundingClientRect();
      const sameRow = Math.abs(r.top - mine.top) < r.height / 2, mid = r.left + r.width / 2;
      if (sameRow && (to > from ? ev.clientX < mid : ev.clientX > mid)) return; // not past its middle yet
      now.current = moved(list, from, to);
      onChange(now.current);
    };
    const end = () => { stop.current?.(); setDrag(null); };
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      stop.current = undefined;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const key = (id: number, e: React.KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const from = items.indexOf(id), to = from + step;
    if (!step || disabled || to < 0 || to >= items.length) return;
    e.preventDefault();
    onChange(moved(items, from, to));
    requestAnimationFrame(() => els.current.get(id)?.focus());
  };

  return (
    <>
      {items.map((id, k) => (
        <button
          key={id}
          type="button"
          ref={(el) => { if (el) els.current.set(id, el); else els.current.delete(id); }}
          className={`wchip placed ${className} ${drag === id ? "dragging" : ""}`}
          lang="de"
          disabled={disabled}
          onPointerDown={(e) => start(id, e)}
          onKeyDown={(e) => key(id, e)}
          onClick={() => { if (dragged.current) { dragged.current = false; return; } onChange(items.filter((_, j) => j !== k)); }}
        >{label(id)}</button>
      ))}
    </>
  );
}
