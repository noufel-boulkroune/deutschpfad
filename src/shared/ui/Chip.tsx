import type { ReactNode } from "react";

/** Small choice or filter. `selected` = filled ink. Use a group of chips for "one of a few" choices. */
export function Chip({ children, selected, onClick, disabled }: { children: ReactNode; selected?: boolean; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={`chip${selected ? " on" : ""}`} aria-pressed={!!selected} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/** Status label (not tappable): neutral, good, warn, new. */
export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "new" }) {
  return <span className={`badge${tone === "neutral" ? "" : " " + tone}`}>{children}</span>;
}
