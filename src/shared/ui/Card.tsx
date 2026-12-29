import type { ReactNode } from "react";

/** A surface for one idea. `tone="quiet"` = no shadow, filled (for secondary info); `pad="sm"` for dense lists. */
export function Card({ children, tone = "raised", pad = "md", className = "", as: Tag = "section" }: {
  children: ReactNode; tone?: "raised" | "quiet" | "outline"; pad?: "sm" | "md"; className?: string; as?: "section" | "div" | "article";
}) {
  return <Tag className={["card", tone !== "raised" ? tone : "", pad === "sm" ? "pad-sm" : "", className].filter(Boolean).join(" ")}>{children}</Tag>;
}
