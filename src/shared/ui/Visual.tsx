import type { Visual as V } from "../../content/types";

/** Memory cue for a concrete word: a real colour swatch, an emoji, or digits. Decorative (the word is always shown or spoken too). */
export function Visual({ v, size = "md" }: { v?: V; size?: "sm" | "md" | "lg" }) {
  if (!v) return null;
  if (v.kind === "color") return <span className={`visual swatch ${size}`} style={{ background: v.value }} aria-hidden="true" />;
  if (v.kind === "digits") return <span className={`visual digits ${size}`} dir="ltr" aria-hidden="true">{v.value}</span>;
  if (v.kind === "image") return <img className={`visual picture-img ${size}`} src={`${import.meta.env.BASE_URL}pictures/${v.value}`} alt="" />;
  return <span className={`visual emoji ${size}`} aria-hidden="true">{v.value}</span>;
}
