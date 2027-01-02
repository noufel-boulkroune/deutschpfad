import type { Visual as V } from "../../content/types";

/** In a list of answers, pictures are shown on every answer or on none. */
export const allShow = (visuals: readonly (V | undefined)[]) => visuals.every((v) => !!v && v.kind !== "emoji");

/** Memory cue for a concrete word: a colour swatch, a line icon, or digits. Decorative (the word is always shown or spoken too). */
export function Visual({ v, size = "md" }: { v?: V; size?: "sm" | "md" | "lg" }) {
  if (!v || v.kind === "emoji") return null; // emojis are not shown
  if (v.kind === "color") return <span className={`visual swatch ${size}`} style={{ background: v.value }} aria-hidden="true" />;
  if (v.kind === "digits") return <span className={`visual digits ${size}`} dir="ltr" aria-hidden="true">{v.value}</span>;
  // a mask, so the icon takes the text colour in light and dark
  const url = `url("${import.meta.env.BASE_URL}pictures/${v.value}")`;
  return <span className={`visual picture-img ${size}`} style={{ maskImage: url, WebkitMaskImage: url }} aria-hidden="true" />;
}
