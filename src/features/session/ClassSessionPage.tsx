/**
 * One Stunde (class session): your class video (attached on this device, optional), its
 * lessons, and "Practise this Stunde" — words (listening), pronunciation (speaking) and sentence
 * building from all its lessons. Works without a video.
 */
import { useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router";
import { getLesson, getListening, getUnit } from "../../content";
import { buildUnitQueue } from "../../domain/unitPractice";
import { mixedReview } from "../../domain/exercisePool";
import { itemWeight } from "../../domain/skills";
import { audio } from "../../services/audio";
import { recognitionSupported } from "../../services/speech/recognizer";
import { lessonStatus } from "../../domain/lessonStatus";
import { useApp } from "../../store";
import { SkippedBadge, SkipUnitButton } from "../skip/SkipSheet";
import { useL, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ScoreRing } from "../../shared/ui/Progress";
import { ActionBar } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";
import { unitLabel } from "../course/unitLabel";
import { useClass } from "../../services/class";
import { ClassVideo } from "../videos/ClassVideo";

type Step = "overview" | "practise" | "done";

/** Route entry: a fresh page whenever the Stunde changes. */
export function ClassSessionPage() {
  const { unit = "" } = useParams();
  return <ClassSession key={unit} unitId={unit} />;
}

function ClassSession({ unitId }: { unitId: string }) {
  const t = useT();
  const L = useL();
  const unit = getUnit(unitId);
  const completeUnit = useApp((s) => s.completeUnit);
  const lessons = useApp((s) => s.lessons);
  const reset = usePractice((s) => s.reset);
  const notes = useClass((s) => s.data?.notes[unitId]?.length ?? 0);
  const [params] = useSearchParams();
  const [step, setStep] = useState<Step>(params.get("step") === "practise" ? "practise" : "overview");
  const [score, setScore] = useState(0);
  if (!unit) return <Navigate to="/course" replace />;
  const key = `unit:${unitId}`;
  const title = `${unitLabel(unit, L)} · ${L(unit.name)}`;

  if (step === "practise") {
    return (
      <>
        <div className="lesson-top"><BackLink to="/course" label={t.tabLearn} /></div>
        <div className="lt-title"><small>{title}</small><b>{t.practiseUnit}</b></div>
        <p className="hint"><Icon name="info" /> {t.practiseHint}</p>
        <ExerciseRunner
          sessionKey={key}
          build={() => {
            const ls = unit.lessons.map((l) => getLesson(l.id)!.lesson);
            const speaking = recognitionSupported();
            // U3.3: the Stunde's words, speaking and sentence building + a mixed review of all its lessons (leaning to mistakes)
            return [...buildUnitQueue(unitId, ls, { speaking }), ...mixedReview(ls, { size: 8, speaking: false, weight: (k) => itemWeight(useApp.getState().mistakes[k]) })];
          }}
          onFinish={(sc) => { completeUnit(unitId, sc); reset(key); setScore(sc); setStep("done"); }}
        />
      </>
    );
  }
  if (step === "done") {
    return (
      <div className="donebox">
        <div className="confetti" aria-hidden="true">🎉</div>
        <h2>{t.sessionDone}</h2>
        <ScoreRing value={score} label={t.score} />
        <div className="col">
          <Link className="btn big" to="/continue">{t.cont} <Icon name="arrow" className="flip" /></Link>
          <button type="button" className="btn ghost" onClick={() => setStep("practise")}>{t.restart}</button>
          <Link className="link" to="/course">{t.backToCourse}</Link>
        </div>
      </div>
    );
  }
  return (
    <>
      <BackLink to="/course" label={t.tabLearn} />
      <PageIntro title={title} hint={t.unitHint} />
      <ClassVideo unitId={unitId} title={title} />
      {notes > 0 && <p><Link className="chip" to={`/class/${unitId}`}><Icon name="doc" /> {t.notes}</Link></p>}
      <div className="row gap wrap">
        {getListening(unitId) && <Link className="btn small ghost" to={`/listen/${unitId}`}><Icon name="play" /> {t.listenTitle}</Link>}
        <SkipUnitButton unitId={unitId} />
      </div>
      <ol className="lessons">
        {unit.lessons.map(({ id, label }) => {
          const p = getLesson(id);
          if (!p) return null;
          const state = lessonStatus(lessons[id]);
          return (
            <li key={id} className={state === "skipped" ? "lrow" : undefined}>
              <Link className={`lesson ${state}`} to={`/lesson/${id}`}>
                <span className="num">{state === "done" ? <Icon name="check" /> : state === "skipped" ? <Icon name="arrow" className="flip" /> : p.index}</span>
                <span className="lt"><small className="lek">{label}</small><b lang="de" dir="ltr">{p.lesson.title}</b><small>{L(p.lesson.subtitle)}</small></span>
              </Link>
              {state === "skipped" && <SkippedBadge lessonId={id} />}
            </li>
          );
        })}
      </ol>
      <ActionBar>
        <button type="button" className="btn big" onClick={() => { audio.stop(); setStep("practise"); window.scrollTo({ top: 0 }); }}><Icon name="mic" /> {t.practiseUnit}</button>
      </ActionBar>
    </>
  );
}
