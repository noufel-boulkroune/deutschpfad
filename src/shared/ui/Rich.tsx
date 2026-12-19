import { Fragment } from "react";
import { useLang } from "../i18n";

/**
 * Renders mixed Arabic + German/Latin text so the browser keeps word order.
 * In Arabic UI, every Latin run is wrapped in an LTR <bdi>.
 */
const LAT = /-?[A-Za-zÄÖÜäöüßéÉ0-9][A-Za-zÄÖÜäöüßéÉ0-9 ‎\-–./'’,!?=+…·]*[A-Za-zÄÖÜäöüßéÉ0-9.!?…-]|-?[A-Za-zÄÖÜäöüß0-9]/g;

export function Rich({ text }: { text: string }) {
  const lang = useLang();
  const s = String(text ?? "").replace(/[‎‏]/g, "");
  if (!/[؀-ۿ]/.test(s)) return lang === "ar" ? <bdi dir="ltr">{s.replace(/←/g, "→")}</bdi> : <>{s}</>;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of s.matchAll(LAT)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(s.slice(last, i));
    parts.push(<bdi key={i} dir="ltr">{m[0]}</bdi>);
    last = i + m[0].length;
  }
  parts.push(s.slice(last));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}

/** German text: correct language tag + LTR. */
export const De = ({ children, as: Tag = "span" }: { children: React.ReactNode; as?: "span" | "b" | "div" }) => (
  <Tag lang="de" dir="ltr">{children}</Tag>
);
