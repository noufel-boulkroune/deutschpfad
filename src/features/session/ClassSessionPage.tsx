/**
 * The daily habit for one Stunde: 1) watch the class video, 2) practise it —
 * words (listening), pronunciation (speaking) and combining words into sentences.
 */
import { audio } from "../../services/audio";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { getLesson, getUnit } from "../../content";
import { buildUnitQueue } from "../../domain/unitPractice";
import { useClass } from "../../services/class";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { nextLesson } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { ScoreRing } from "../../shared/ui/Progress";
import { ActionBar } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo } from "../videos/ClassVideo";
import { UnlockClass } from "../videos/UnlockClass";

type Step = "watch" | "practise" | "done";

/** Route entry: a fresh session (watch step first) whenever the Stunde changes. */
export function ClassSessionPage() {
  const { unit = "" } = useParams();
  return <ClassSession key={unit} unitId={unit} />;
}

function ClassSession({ unitId }: { unitId: string }) {
  const t = useT();
  const L = useL();
  const unit = getUnit(unitId);
  const cls = useClass();
  const markWatched = useApp((s) => s.markWatched);
  const completeUnit = useApp((s) => s.completeUnit);
  const nl = useApp((s) => nextLesson(s));
  const reset = usePractice((s) => s.reset);
  const video = cls.data?.videos[unitId];
  const locked = !cls.data && cls.lockedUnits.includes(unitId);
  const [step, setStep] = useState<Step>(video || locked ? "watch" : "practise");
  const [score, setScore] = useState(0);
  if (!unit) return <Navigate to="/videos" replace />;
  const key = `unit:${unitId}`;
  const title = `${unitLabel(unit, L)} · ${L(unit.name)}`;

  const practise = () => { audio.stop(); if (video) markWatched(unitId); setStep("practise"); window.scrollTo({ top: 0 }); };

  return (
    <>
      <div className="lesson-top"><BackLink to="/" label={t.home} /></div>
      <div className="lt-title"><small>{t.sessionTitle}</small><b>{title}</b></div>
      <nav className="stabs" aria-label={t.sessionTitle}>
        <span className={`stab ${step === "watch" ? "on" : "seen"}`}><i>1</i> {t.stepWatch}</span>
        <span className={`stab ${step === "practise" ? "on" : step === "done" ? "seen" : ""}`}><i>2</i> {t.stepPractise}</span>
      </nav>

      {step === "watch" && (
        <>
          <p className="hint"><Icon name="info" /> {t.watchHint}</p>
          {video ? <ClassVideo url={video} title={title} open /> : <UnlockClass />}
          <ActionBar>
            <button className="btn big" onClick={practise}>{video ? t.watchedPractise : t.practiseWithoutVideo} <Icon name="arrow" className="flip" /></button>
          </ActionBar>
        </>
      )}

      {step === "practise" && (
        <>
          <p className="hint"><Icon name="info" /> {t.practiseHint}</p>
          <ExerciseRunner
            sessionKey={key}
            build={() => buildUnitQueue(unitId, unit.lessons.map((l) => getLesson(l.id)!.lesson), { speaking: recognitionSupported() })}
            onFinish={(sc) => { completeUnit(unitId, sc); reset(key); setScore(sc); setStep("done"); }}
          />
        </>
      )}

      {step === "done" && (
        <div className="donebox">
          <div className="confetti" aria-hidden="true">🎉</div>
          <h2>{t.sessionDone}</h2>
          <ScoreRing value={score} label={t.score} />
          <div className="col">
            {nl && <Link className="btn big" to={`/lesson/${nl.lesson.id}`}>{t.continueLesson} <Icon name="arrow" className="flip" /></Link>}
            <Link className="btn ghost" to="/practice">{t.planWords}</Link>
            <button type="button" className="btn ghost" onClick={() => setStep("practise")}>{t.restart}</button>
            <Link className="link" to="/">{t.backHome}</Link>
          </div>
        </div>
      )}
    </>
  );
}
