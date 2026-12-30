/**
 * "There is more below" (owner 2026-12-30: text at the bottom gets missed): a small arrow shown while
 * part of the page is still hidden under the bottom bar; tapping it scrolls on.
 */
import { useEffect, useState } from "react";
import { useT } from "../shared/i18n";
import { Icon } from "../shared/ui/Icon";

export function MoreBelow() {
  const t = useT();
  const [more, setMore] = useState(false);
  useEffect(() => {
    // the body keeps empty space under the last block for the bars: that space is not "more"
    const check = () => {
      const last = document.getElementById("app")?.getBoundingClientRect();
      const bar = document.querySelector(".actionbar:not(.sticky)")?.getBoundingClientRect().height ?? 72;
      setMore(!!last && last.bottom - (window.innerHeight - bar) > 48);
    };
    const resize = new ResizeObserver(check);
    resize.observe(document.body);
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    check();
    return () => { resize.disconnect(); window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, []);
  if (!more) return null;
  return (
    <button type="button" className="morebelow" aria-label={t.moreBelow} title={t.moreBelow} onClick={() => window.scrollBy({ top: window.innerHeight * 0.7, behavior: "smooth" })}>
      <Icon name="arrow" />
    </button>
  );
}
