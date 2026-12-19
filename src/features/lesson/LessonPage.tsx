import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router";
import { getLesson, type Lesson } from "../../content";
import { collectAudioTexts } from "../../content/audioTexts";
import { stepsOf, type Step } from "../../domain/journey";
import { audio } from "../../services/audio";
import { hasClassMaterials, useClass } from "../../services/class";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ActionBar } from "../exercises/ActionBar";
import { DoneStep } from "./DoneStep";
import { GrammarStep } from "./GrammarStep";
import { PhrasesStep } from "./PhrasesStep";
import { PracticeStep } from "./PracticeStep";
import { WordsStep } from "./WordsStep";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo } from "../videos/ClassVideo";

export function LessonPage() {
  const { id = "", step } = useParams();
  const placed = getLesson(id);
  const progress = useApp((s) => s.lessons[id]);
  const reachStep = useApp((s) => s.reachStep);
  const t = useT();
  const L = useL();
  const classOk = useClass((s) => (placed ? hasClassMaterials(s, placed.unit.id) : false));
  const video = useClass((s) => (placed ? s.data?.videos[placed.unit.id] : undefined));

  const steps = placed ? stepsOf(placed.lesson) : [];
  const stored = progress?.step ?? 0;
  let si = step ? steps.indexOf(step as Step) : Math.min(stored, steps.length - 1);
  if (si < 0) si = 0;
  if (steps[si] === "done" && !progress?.done) si = steps.indexOf("practice");
  const current = steps[si];

  useEffect(() => {
    if (placed && current !== "done") reachStep(placed.lesson.id, si);
  }, [placed, si, current, reachStep]);
  useEffect(() => {
    if (!placed) return;
    audio.preload(placed.lesson.id);
    audio.preloadTexts(collectAudioTexts([placed.lesson]).map((x) => x.text)); // only texts without a recording
  }, [placed]);

  if (!placed) return <Navigate to="/course" replace />;
  const { lesson, unit, label } = placed;
  const nextHref = `/lesson/${lesson.id}/${steps[si + 1]}`;
  const isFirstInUnit = unit.lessons[0]?.id === lesson.id;

  return (
    <>
      <div className="lesson-top">
        <Link className="backbtn" to="/course"><Icon name="back" className="flip-rtl" /> {t.course}</Link>
        {classOk && <Link className="iconbtn push" to={`/class/${unit.id}`} aria-label={t.classVideo}><Icon name="video" /></Link>}
      </div>
      <div className="lt-title">
        <small>{unitLabel(unit, L)} · {label}</small>
        <b lang="de" dir="ltr">{lesson.title}</b>
      </div>
      <nav className="stabs" aria-label={t.course}>
        {steps.filter((s) => s !== "done").map((s, i) => (
          <Link key={s} to={`/lesson/${lesson.id}/${s}`} className={`stab ${s === current ? "on" : ""} ${i < stored || progress?.done ? "seen" : ""}`} aria-current={s === current ? "step" : undefined}>
            <i>{i + 1}</i> {t.step[s]}
          </Link>
        ))}
      </nav>
      {current !== "done" && <p className="hint"><Icon name="info" /> {t.stepHint[current]}</p>}
      {video && si === 0 && isFirstInUnit && <ClassVideo url={video} title={`${t.classVideo} · ${unitLabel(unit, L)}`} />}
      <div id="stage">
        {current === "words" && <WordsStep lesson={lesson} nextHref={nextHref} />}
        {current === "phrases" && <PhrasesStep lesson={lesson} nextHref={nextHref} />}
        {current === "grammar" && <GrammarStep lesson={lesson} nextHref={nextHref} />}
        {current === "practice" && <PracticeStep lesson={lesson} />}
        {current === "done" && <DoneStep lesson={lesson} />}
      </div>
    </>
  );
}

export function GoalBox({ lesson }: { lesson: Lesson }) {
  const t = useT();
  const L = useL();
  return (
    <div className="goal">
      <Icon name="star" />
      <div><small>{t.goal}</small><p><Rich text={L(lesson.goal)} /></p></div>
    </div>
  );
}

export function NextBar({ to, label }: { to: string; label?: string }) {
  const t = useT();
  return (
    <ActionBar>
      <Link className="btn big" to={to}>{label ?? t.next} <Icon name="arrow" className="flip" /></Link>
    </ActionBar>
  );
}
