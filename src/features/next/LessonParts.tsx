/** Where you are inside a lesson: one segment per part, done ones filled, the current one outlined. */
import { useApp } from "../../store";
import { lessonPartsFor } from "../../store/selectors";
import { useT } from "../../shared/i18n";

export function LessonParts({ lessonId, finished }: { lessonId: string; finished?: boolean }) {
  const t = useT();
  const lessons = useApp((s) => s.lessons);
  const cards = useApp((s) => s.cards);
  const p = lessonPartsFor({ lessons, cards }, lessonId);
  if (!p || p.done >= p.of) return null; // nothing left: no bar
  // on a block screen: which part this is; on a finish card: how many are left
  const text = finished ? t.parts.left(p.of - p.done) : t.parts.at(p.done + 1, p.of);
  return (
    <div className="lparts">
      <div className="lparts-bar" aria-hidden="true">
        {Array.from({ length: p.of }, (_, i) => <i key={i} className={i < p.done ? "done" : i === p.done && !finished ? "now" : ""} />)}
      </div>
      <p className="small">{text}</p>
    </div>
  );
}
