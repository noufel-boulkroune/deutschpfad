import type { Lesson } from "../../content";
import { isGermanText } from "../../domain/german";
import { audio } from "../../services/audio";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { NextBar } from "./LessonPage";

export function GrammarStep({ lesson, nextHref }: { lesson: Lesson; nextHref: string }) {
  const t = useT();
  const L = useL();
  return (
    <>
      {lesson.grammar.map((g, gi) => (
        <section className="card grammar" key={gi}>
          <h3><Rich text={L(g.heading)} /></h3>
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
      {lesson.bookRef && <p className="bookref"><Icon name="book" /> {t.inBook} <b dir="ltr">{lesson.bookRef}</b></p>}
      <NextBar to={nextHref} label={t.step.practice} />
    </>
  );
}
