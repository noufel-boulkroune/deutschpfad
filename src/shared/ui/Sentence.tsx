/**
 * A German sentence whose words can be tapped: a small box above the word says what it means
 * (owner 2027-01-02: "I understand the sentence but not one word"). Names stay plain text.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gloss, splitWords, type Gloss } from "../../content/glossary";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { useT } from "../i18n";
import { Icon } from "./Icon";

interface Open { i: number; word: string; g: Gloss; x: number; top: number; bottom: number }

export function Sentence({ de }: { de: string }) {
  const t = useT();
  const lang = useApp((s) => s.settings.lang);
  const [open, setOpen] = useState<Open | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { setOpen(null); }, [de]);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(null);
    const out = (e: PointerEvent) => { const el = e.target as Element; if (!box.current?.contains(el) && el !== last.current) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); last.current?.focus(); } };
    window.addEventListener("pointerdown", out);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", out);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const show = (i: number, word: string, g: Gloss, el: HTMLButtonElement) => {
    last.current = el;
    if (open?.i === i) { setOpen(null); return; }
    const r = el.getBoundingClientRect();
    const half = Math.min(150, window.innerWidth / 2 - 8);
    setOpen({ i, word, g, x: Math.max(half + 8, Math.min(window.innerWidth - half - 8, r.left + r.width / 2)), top: r.top, bottom: r.bottom });
  };
  const below = !!open && open.top < 170; // no room above: under the word

  return (
    <>
      {splitWords(de).map((part, i) => {
        const g = i % 2 === 1 && part.length > 1 ? gloss(part) : undefined;
        if (!g) return part;
        return <button key={i} type="button" className={`gw ${open?.i === i ? "on" : ""}`} aria-expanded={open?.i === i} onClick={(e) => show(i, part, g, e.currentTarget)}>{part}</button>;
      })}
      {open && createPortal(
        <div ref={box} className={`glosspop ${below ? "below" : ""}`} role="dialog" aria-label={open.word} style={{ left: open.x, top: below ? open.bottom + 8 : open.top - 8 }}>
          <span className="gp-de" lang="de" dir="ltr">
            <b>{open.word}</b>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${open.word}`} onClick={() => void audio.play(open.word, { slow: true })}><Icon name="play" /></button>
          </span>
          {open.g.base.toLowerCase() !== open.word.toLowerCase() || /^(der|die|das) /.test(open.g.base) ? <span className="gp-base muted small" lang="de" dir="ltr">{open.g.base}</span> : null}
          <span className="gp-m" dir="auto">{open.g[lang]}</span>
        </div>,
        document.body,
      )}
    </>
  );
}
