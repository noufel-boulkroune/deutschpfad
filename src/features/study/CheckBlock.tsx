/**
 * "Can I do this?" at the start of a topic. One obvious next step ("Start learning"); the
 * one-minute check is the second choice. Passing it skips the topic (its words go straight to
 * recognition and come back in reviews).
 */
import { useState } from "react";
import { getLesson, lessonCardIds } from "../../content";
import { buildCheck, checkPassed, CHECK_PASS } from "../../domain/check";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo, useHasVideo } from "../videos/ClassVideo";

type Phase = "ask" | "quiz" | "result";

export function CheckBlock({ lessonId, onDone }: { lessonId: string; onDone: () => void }) {
  const t = useT();
  const L = useL();
  const placed = getLesson(lessonId)!;
  const topicCheck = useApp((s) => s.topicCheck);
  const reset = usePractice((s) => s.reset);
  const [phase, setPhase] = useState<Phase>("ask");
  const [score, setScore] = useState(0);
  const key = `check:${lessonId}`;
  const items = lessonCardIds(placed.lesson).all;
  const passed = checkPassed(score);
  // A new Stunde starts here: its class video comes first, on the same screen.
  const firstOfUnit = placed.unit.lessons[0]?.id === lessonId;
  const hasVideo = useHasVideo(placed.unit.id);

  if (phase === "quiz") {
    return (
      <ExerciseRunner
        sessionKey={key}
        retry={false}
        mistakes={false}
        build={() => buildCheck(placed.lesson)}
        onFinish={(sc) => { reset(key); setScore(sc); topicCheck(lessonId, { score: sc, passed: checkPassed(sc) }, items); setPhase("result"); }}
      />
    );
  }
  if (phase === "result") {
    return (
      <>
        <section className="card checkres">
          <div className="confetti" aria-hidden="true">{passed ? "🎉" : "💪"}</div>
          <h2>{passed ? t.checkPassedTitle : t.checkFailedTitle}</h2>
          <p className="muted">{passed ? t.checkPassedText : t.checkFailedText(score)}</p>
        </section>
        <ActionBar><button type="button" className="btn big" onClick={onDone}>{t.cont} <Icon name="arrow" className="flip" /></button></ActionBar>
      </>
    );
  }
  return (
    <>
      {firstOfUnit && hasVideo && (
        <>
          <p className="hint"><Icon name="video" /> {t.watchFirst}</p>
          <ClassVideo unitId={placed.unit.id} title={`${unitLabel(placed.unit, L)} · ${L(placed.unit.name)}`} compact />
        </>
      )}
      <section className="card checkask">
        <div className="eyebrow">{t.checkEyebrow} · <span dir="auto">{unitLabel(placed.unit, L)}</span></div>
        <h2 lang="de" dir="ltr">{placed.lesson.title}</h2>
        <p className="muted">{L(placed.lesson.subtitle)}</p>
        <div className="goal"><Icon name="star" /><div><small>{t.goal}</small><p><Rich text={L(placed.lesson.goal)} /></p></div></div>
        <p className="small muted">{t.checkIntro(CHECK_PASS)}</p>
      </section>
      <ActionBar sticky className="twobtn">
        <BarRow>
          <button type="button" className="btn big ghost" onClick={() => setPhase("quiz")}>{t.quickCheck}</button>
          <button type="button" className="btn big grow" onClick={() => { topicCheck(lessonId, "skip", items); onDone(); }}>{t.startLearning} <Icon name="arrow" className="flip" /></button>
        </BarRow>
      </ActionBar>
    </>
  );
}
