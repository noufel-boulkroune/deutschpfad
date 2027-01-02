/**
 * "There is more below" (owner 2026-12-30: text at the bottom gets missed): a small arrow shown while
 * part of the page is still hidden under the bottom bar; tapping it scrolls on.
 */
import { useEffect, useState } from "react";
import { useT } from "../shared/i18n";
import { Icon } from "../shared/ui/Icon";

export function MoreBelow() {
  const t = useT();
  const [at, setAt] = useState<number | null>(null); // distance from the bottom, or null = hidden
  useEffect(() => {
    // the body keeps empty space under the last block for the bars: that space is not "more"
    const check = () => {
      const last = document.getElementById("app")?.getBoundingClientRect();
      const bar = document.querySelector(".actionbar:not(.sticky)") ?? document.querySelector("header .tabs");
      const r = bar?.getBoundingClientRect();
      const height = r && r.bottom >= window.innerHeight - 2 ? r.height : 0; // only a bar at the bottom counts
      const hidden = !last || last.bottom - (window.innerHeight - height) <= 48 || !!document.querySelector(".overlay, .actionbar.sheet");
      setAt(hidden ? null : height + 12);
    };
    const resize = new ResizeObserver(check);
    resize.observe(document.body);
    const changes = new MutationObserver(check);
    changes.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    check();
    return () => { resize.disconnect(); changes.disconnect(); window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, []);
  if (at == null) return null;
  return (
    <button type="button" className="morebelow" style={{ bottom: at }} aria-label={t.moreBelow} title={t.moreBelow} onClick={() => window.scrollBy({ top: window.innerHeight * 0.7, behavior: "smooth" })}>
      <Icon name="arrow" />
    </button>
  );
}
