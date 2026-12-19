import { Link, useLocation } from "react-router";
import { getLesson, getLessons, type Lesson } from "../../content";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ScoreRing } from "../../shared/ui/Progress";
import { AskAI } from "../ai/AskAI";
import { usePractice } from "./practiceSession";

export function DoneStep({ lesson }: { lesson: Lesson }) {
  const t = useT();
  const { state } = useLocation() as { state: { score?: number; added?: number } | null };
  const best = useApp((s) => s.lessons[lesson.id]?.best ?? 0);
  const reset = usePractice((s) => s.reset);
  const list = getLessons(getLesson(lesson.id)?.level);
  const i = list.findIndex((l) => l.lesson.id === lesson.id);
  const nxt = list[i + 1];
  const shown = state?.score ?? best;
  return (
    <div className="donebox">
      <div className="confetti" aria-hidden="true">🎉</div>
      <h2>{t.lessonDone}</h2>
      <ScoreRing value={shown} label={t.score} />
      {!!state?.added && <p className="muted">{t.addedCards(state.added)}</p>}
      <div className="col">
        {nxt
          ? <Link className="btn big" to={`/lesson/${nxt.lesson.id}`}>{t.nextLesson} <Icon name="arrow" className="flip" /></Link>
          : <Link className="btn big" to="/practice">{t.reviewBtn}</Link>}
        {nxt && <Link className="btn ghost" to="/practice">{t.reviewBtn}</Link>}
        <Link className="btn ghost" to={`/lesson/${lesson.id}/practice`} onClick={() => reset(lesson.id)}>{t.restart}</Link>
        <Link className="link" to="/course">{t.backToCourse}</Link>
      </div>
      <AskAI lesson={lesson} />
    </div>
  );
}
