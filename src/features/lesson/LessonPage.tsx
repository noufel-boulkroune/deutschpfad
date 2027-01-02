import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { getLesson, lessonCardIds, type Lesson } from "../../content";
import { phraseParts } from "../../domain/path";
import { collectAudioTexts } from "../../content/audioTexts";
import { stepsOf, type Step } from "../../domain/journey";
import { isFinished, lessonStatus } from "../../domain/lessonStatus";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { pathLesson, skippableBefore } from "../../store/selectors";
import { toast } from "../../shared/ui/toast";
import { SkipSheet, UnskipSheet } from "../skip/SkipSheet";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ActionBar } from "../exercises/ActionBar";
import { DoneStep } from "./DoneStep";
import { GrammarStep } from "./GrammarStep";
import { PhrasesStep } from "./PhrasesStep";
import { SayStep } from "../study/SayStep";
import { PracticeStep } from "./PracticeStep";
import { WordsStep } from "./WordsStep";
import { unitLabel } from "../course/unitLabel";
import { lessonReady, teachingPages } from "../../store/ready";
import { ClassVideo, useHasVideo } from "../videos/ClassVideo";

export function LessonPage() {
  const { id = "", step } = useParams();
  const placed = getLesson(id);
  const progress = useApp((s) => s.lessons[id]);
  const reachStep = useApp((s) => s.reachStep);
  const t = useT();
  const L = useL();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const finishLessonBlock = useApp((s) => s.finishLessonBlock);
  const meetCard = useApp((s) => s.meetCard);
  const hasVideo = useHasVideo(placed?.unit.id ?? "");
  const [sheet, setSheet] = useState<"skip" | "unskip" | null>(null);

  const steps = placed ? stepsOf(placed.lesson) : [];
  const stored = progress?.step ?? 0;
  let si = step ? steps.indexOf(step as Step) : Math.min(stored, steps.length - 1);
  if (si < 0) si = 0;
  if (steps[si] === "done" && !progress?.done) si = steps.indexOf("practice");
  const current = steps[si];

  useEffect(() => {
    if (placed && current !== "done") reachStep(placed.lesson.id, si);
  }, [placed, si, current, reachStep]);
  const markSeen = useApp((s) => s.markSeen);
  const ready = useApp((s) => lessonReady(s, id));
  useEffect(() => {
    if (placed && (current === "words" || current === "phrases")) markSeen(placed.lesson.id, current);
  }, [placed, current, markSeen]);
  useEffect(() => {
    if (!placed) return;
    audio.preload(placed.lesson.id);
    audio.preloadTexts(collectAudioTexts([placed.lesson]).map((x) => x.text)); // only texts without a recording
  }, [placed]);

  if (!placed) return <Navigate to="/course" replace />;
  const { lesson, unit, label } = placed;
  const nextHref = `/lesson/${lesson.id}/${steps[si + 1]}`;
  const isFirstInUnit = unit.lessons[0]?.id === lesson.id;
  // work done on the tabs counts like the same work on the path, so the lesson's ring moves
  const saidAll = () => {
    lessonCardIds(lesson).phrases.forEach((c) => meetCard(c));
    for (let i = 0; i < phraseParts(pathLesson(lesson.id)!); i++) finishLessonBlock(lesson.id, `phrases:${i}`);
    navigate(nextHref);
  };

  return (
    <>
      <div className="lesson-top">
        <Link className="backbtn" to="/course"><Icon name="back" className="flip-rtl" /> {t.back}</Link>
        {!isFinished(progress) && <button type="button" className="chip push" onClick={() => setSheet("skip")}>{t.knowThis}</button>}
        <Link className={`iconbtn ${isFinished(progress) ? "push" : ""}`} to={`/session/${unit.id}`} aria-label={hasVideo ? t.classVideo : t.videoAttach}><Icon name="video" /></Link>
      </div>
      <div className="lt-title">
        <small>{unitLabel(unit, L)} · {label}</small>
        <b lang="de" dir="ltr">{lesson.title}</b>
      </div>
      <nav className="stabs" aria-label={t.course}>
        {steps.filter((s) => s !== "done").map((s, i) => (
          <Link key={s} to={`/lesson/${lesson.id}/${s}`} className={`stab ${s === current ? "on" : ""} ${i < stored || progress?.done ? "seen" : ""}`} aria-current={s === current ? "step" : undefined}>
            <i>{i + 1}</i> <span>{t.step[s]}</span>
          </Link>
        ))}
      </nav>
      {lessonStatus(progress) === "skipped" ? (
        <section className="card offer">
          <b>{t.skippedTitle}</b>
          <p className="muted small">{t.skippedText}</p>
          <div className="row"><button type="button" className="btn small" onClick={() => setSheet("unskip")}>{t.studyThis}</button></div>
        </section>
      ) : si === 0 && <EarlierOffer lessonId={lesson.id} />} {/* asked on the first step only, not on every step */}
      {sheet === "skip" && <SkipSheet kind="lesson" id={lesson.id} onClose={() => setSheet(null)} />}
      {sheet === "unskip" && <UnskipSheet lessonId={lesson.id} onClose={() => setSheet(null)} />}
      {current !== "done" && <p className="stephint muted small">{t.stepHint[current]}</p>} {/* a quiet line, not a banner (Phase 4) */}
      {hasVideo && si === 0 && isFirstInUnit && <ClassVideo unitId={unit.id} title={`${t.classVideo} · ${unitLabel(unit, L)}`} compact />}
      <div id="stage">
        {current === "words" && <WordsStep lesson={lesson} nextHref={nextHref} />}
        {current === "phrases" && (
          <>
            {/* one sentence at a time is the way through; the whole list stays one tap away */}
            <button type="button" className="link say-switch" onClick={() => setQuery(query.has("all") ? {} : { all: "" }, { replace: true })}>{query.has("all") ? t.oneByOne : t.allSentences}</button>
            {query.has("all") || !lesson.phrases.length
              ? <PhrasesStep lesson={lesson} nextHref={nextHref} />
              : <SayStep key={lesson.id} phrases={lesson.phrases} onDone={saidAll} />}
          </>
        )}
        {current === "grammar" && <GrammarStep lesson={lesson} nextLabel={t.next} onNext={() => { finishLessonBlock(lesson.id, "grammar"); navigate(nextHref); }} />}
        {current === "practice" && (ready ? <PracticeStep lesson={lesson} /> : (
          <section className="card offer">
            <b>{t.learnFirstTitle}</b>
            <p className="muted small">{t.learnFirstText}</p>
            <NextBar to={`/lesson/${lesson.id}/${teachingPages(lesson.id)[0] ?? steps[0]}`} label={t.startLearning} />
          </section>
        ))}
        {current === "done" && <DoneStep lesson={lesson} />}
      </div>
    </>
  );
}

/** Opening a later lesson while earlier ones are untouched: "Mark the earlier lessons as known?" — asked once per lesson. */
function EarlierOffer({ lessonId }: { lessonId: string }) {
  const t = useT();
  const progress = useApp((s) => s.lessons[lessonId]);
  const earlier = useApp((s) => skippableBefore(s, lessonId).length);
  const skipLessons = useApp((s) => s.skipLessons);
  const dismiss = useApp((s) => s.dismissSkipOffer);
  if (!earlier || progress?.skipAsked || isFinished(progress)) return null;
  const yes = () => {
    const ids = skippableBefore(useApp.getState(), lessonId);
    skipLessons(ids);
    dismiss(lessonId);
    toast(t.lessonsSkipped(ids.length));
  };
  return (
    <section className="card offer" aria-live="polite">
      <b>{t.earlierTitle}</b>
      <p className="muted small">{t.earlierText(earlier)}</p>
      <div className="row">
        <button type="button" className="btn small" onClick={yes}>{t.yes}</button>
        <button type="button" className="btn small ghost" onClick={() => dismiss(lessonId)}>{t.no}</button>
      </div>
    </section>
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

/** The one "Next" button at the bottom: a link (free browsing) or a callback (guided blocks). */
export function NextBar({ to, onClick, label }: { to?: string; onClick?: () => void; label?: string }) {
  const t = useT();
  const text = <>{label ?? t.next} <Icon name="arrow" className="flip" /></>;
  return (
    <ActionBar>
      {onClick ? <button type="button" className="btn big" onClick={() => { audio.stop(); onClick(); }}>{text}</button> : <Link className="btn big" to={to ?? "/"}>{text}</Link>}
    </ActionBar>
  );
}
