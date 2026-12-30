/**
 * #/quick/:kind/:id — the quick check before skipping a lesson (5 questions) or a Stunde (2 per
 * lesson). Pass (≥ 80 %) → the lessons are done with that score. Otherwise we suggest studying
 * it, but "Skip anyway" is still there. No retries, not counted as mistakes.
 */
import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { getLesson, getUnit } from "../../content";
import { buildQuickCheck, checkPassed, QUICK_PER_LESSON, QUICK_SIZE } from "../../domain/check";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";
import { unitLabel } from "../course/unitLabel";
import { itemsOf, skipTargets, type SkipKind } from "./SkipSheet";

export function QuickCheckPage() {
  const { kind = "", id = "" } = useParams();
  if (kind !== "lesson" && kind !== "unit") return <Navigate to="/course" replace />;
  return <QuickCheck key={`${kind}:${id}`} kind={kind} id={id} />;
}

function QuickCheck({ kind, id }: { kind: SkipKind; id: string }) {
  const t = useT();
  const L = useL();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const words = params.get("words") === "1";
  const passQuickCheck = useApp((s) => s.passQuickCheck);
  const skipLessons = useApp((s) => s.skipLessons);
  const reset = usePractice((s) => s.reset);
  // Fixed when the page opens: passing marks them done, and the result screen still needs them.
  // A fresh set of questions every time the page opens (an unfinished old session is dropped).
  const [ids] = useState(() => { usePractice.getState().reset(`quick:${kind}:${id}`); return skipTargets(kind, id, useApp.getState().lessons); });
  const [score, setScore] = useState<number | null>(null);
  const sessionKey = `quick:${kind}:${id}`;

  const unit = kind === "unit" ? getUnit(id) : undefined;
  const lesson = kind === "lesson" ? getLesson(id) : undefined;
  if (!ids.length || (!unit && !lesson)) return <Navigate to="/course" replace />;
  const name = unit ? `${unitLabel(unit, L)} · ${L(unit.name)}` : lesson!.lesson.title;
  const studyHref = unit ? `/session/${id}` : `/lesson/${id}`;
  const back = <BackLink to={studyHref} label={unit ? unitLabel(unit, L) : <bdi lang="de" dir="ltr">{lesson!.lesson.title}</bdi>} />;

  if (score == null) {
    const build = () => buildQuickCheck(ids.map((x) => getLesson(x)!.lesson));
    return (
      <>
        {back}
        <PageIntro title={t.quickTitle} hint={t.quickHint(ids.length === 1 ? QUICK_SIZE : ids.length * QUICK_PER_LESSON)}><p className="muted" dir="auto">{name}</p></PageIntro>
        <ExerciseRunner
          sessionKey={sessionKey}
          retry={false}
          mistakes={false}
          build={build}
          onFinish={(sc) => {
            reset(sessionKey);
            if (checkPassed(sc)) passQuickCheck(ids, sc, words ? itemsOf(ids) : undefined);
            setScore(sc);
          }}
        />
      </>
    );
  }

  const passed = checkPassed(score);
  const skipAnyway = () => {
    skipLessons(ids, words ? itemsOf(ids) : undefined);
    toast(t.lessonsSkipped(ids.length));
    navigate("/course");
  };
  return (
    <>
      {back}
      <section className="card checkres" data-testid="quick-result">
        <div className="confetti" aria-hidden="true">{passed ? "🎉" : "💪"}</div>
        <h2>{passed ? t.quickPassTitle : t.quickFailTitle}</h2>
        <p className="muted">{passed ? t.quickPassText(score) : t.quickFailText(score)}</p>
      </section>
      {passed && <p className="center"><Link className="link" to="/course">{t.backToCourse}</Link></p>}
      <ActionBar>
        {passed
          ? <Link className="btn big" to="/continue">{t.cont} <Icon name="arrow" className="flip" /></Link>
          : (
            <BarRow>
              <button type="button" className="btn big ghost" onClick={skipAnyway}>{t.skipAnyway}</button>
              <Link className="btn big grow" to={studyHref}>{t.studyIt} <Icon name="arrow" className="flip" /></Link>
            </BarRow>
          )}
      </ActionBar>
    </>
  );
}
