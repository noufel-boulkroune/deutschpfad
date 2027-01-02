import { useState } from "react";
import type { Lesson } from "../../content";
import { isGermanText } from "../../domain/german";
import { audio } from "../../services/audio";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar } from "../exercises/ActionBar";
import { Rich } from "../../shared/ui/Rich";
import { ExplainButton } from "../explain/Explain";
import { NextBar } from "./LessonPage";

/**
 * One rule card at a time, so nothing is scrolled past (owner feedback 2026-12-29). A card with German
 * in its table asks for one tap (hear an example) before going on.
 */
export function GrammarStep({ lesson, nextHref, onNext, nextLabel }: { lesson: Pick<Lesson, "grammar" | "bookRef"> & { id?: string }; nextHref?: string; onNext?: () => void; nextLabel?: string }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [heard, setHeard] = useState<ReadonlySet<number>>(new Set());
  const total = lesson.grammar.length;
  const last = i >= total - 1;
  const section = lesson.grammar[i];
  const waiting = !!section && !heard.has(i) && sayableCells(section).length > 0;
  return (
    <>
      {total > 1 && <p className="small muted" aria-live="polite">{t.cardOf(i + 1, total)}</p>}
      {section && <GrammarTables key={i} grammar={[section]} lessonId={lesson.id} onHear={() => setHeard((h) => new Set(h).add(i))} />}
      {waiting && <p className="hint taphint">{t.tapExample}</p>}
      {lesson.bookRef && last && <p className="bookref"><Icon name="book" /> {t.inBook} <b dir="ltr">{lesson.bookRef}</b></p>}
      {waiting ? (
        <ActionBar><button type="button" className="btn big" onClick={() => { const c = sayableCells(section)[0]; void audio.play(c); setHeard((h) => new Set(h).add(i)); }}><Icon name="play" /> {t.hearExample}</button></ActionBar>
      ) : last ? (
        <NextBar to={nextHref} onClick={onNext} label={nextLabel ?? t.step.practice} />
      ) : (
        <ActionBar><button type="button" className="btn big" onClick={() => { audio.stop(); setI(i + 1); window.scrollTo({ top: 0 }); }}>{t.next} <Icon name="arrow" className="flip" /></button></ActionBar>
      )}
    </>
  );
}

const sayableCells = (g: Lesson["grammar"][number]) =>
  g.table ? g.table.rows.slice(1).flatMap((r) => g.table!.germanColumns.map((c) => r[c] ?? "")).filter((c) => c && isGermanText(c)) : [];

/** Grammar sections: rule text and a table whose German cells play when tapped. */
export function GrammarTables({ grammar, lessonId, onHear }: { grammar: Lesson["grammar"]; lessonId?: string; onHear?: () => void }) {
  const hear = (c: string) => { void audio.play(c); onHear?.(); };
  const L = useL();
  return (
    <>
      {grammar.map((g, gi) => (
        <section className="card grammar" key={gi}>
          <div className="grammar-head"><h3><Rich text={L(g.heading)} /></h3><ExplainButton target={{ kind: "grammar", section: g }} lessonId={lessonId} compact /></div>
          <p><Rich text={L(g.body)} /></p>
          {g.table && (
            <div className="tablewrap">
              <table dir="ltr">
                <tbody>
                  {g.table.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((c, ci) => {
                        if (ri === 0) return <th key={ci}>{c}</th>;
                        const sayable = g.table!.germanColumns.includes(ci) && isGermanText(c);
                        return sayable
                          ? <td key={ci} lang="de" className="say" tabIndex={0} onClick={() => hear(c)} onKeyDown={(e) => e.key === "Enter" && hear(c)}>{c}</td>
                          : <td key={ci}>{c}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </>
  );
}
