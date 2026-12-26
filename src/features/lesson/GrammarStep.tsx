import type { Lesson } from "../../content";
import { isGermanText } from "../../domain/german";
import { audio } from "../../services/audio";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ExplainButton } from "../explain/Explain";
import { NextBar } from "./LessonPage";

export function GrammarStep({ lesson, nextHref, onNext, nextLabel }: { lesson: Pick<Lesson, "grammar" | "bookRef"> & { id?: string }; nextHref?: string; onNext?: () => void; nextLabel?: string }) {
  const t = useT();
  return (
    <>
      <GrammarTables grammar={lesson.grammar} lessonId={lesson.id} />
      {lesson.bookRef && <p className="bookref"><Icon name="book" /> {t.inBook} <b dir="ltr">{lesson.bookRef}</b></p>}
      <NextBar to={nextHref} onClick={onNext} label={nextLabel ?? t.step.practice} />
    </>
  );
}

/** Grammar sections: rule text and a table whose German cells play when tapped. */
export function GrammarTables({ grammar, lessonId }: { grammar: Lesson["grammar"]; lessonId?: string }) {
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
                          ? <td key={ci} lang="de" className="say" tabIndex={0} onClick={() => void audio.play(c)} onKeyDown={(e) => e.key === "Enter" && void audio.play(c)}>{c}</td>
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
