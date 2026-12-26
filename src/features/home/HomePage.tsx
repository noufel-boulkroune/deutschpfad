/**
 * Today = one main card whose title is the action ("Start: der, die, das" / "Continue: …", step x of y),
 * a compact checklist for the rest of today (Listen · Speak · Review: ○ to do, ✓ done) and one small
 * stats line. The site picks the next step (domain/path.ts); the learner does one block or twenty.
 * No streak, no daily goal, no pile of reviews. (Phase UX, 2026-12-27.)
 */
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { getLesson } from "../../content";
import { lessonStep } from "../../domain/path";
import { useApp } from "../../store";
import { awayDays, studiedMinutes, introGoal, learnedCount, lessonProgress, nextBlockFor, pathLesson, todayPlanFor } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ProgressBar } from "../../shared/ui/Progress";
import { blockLabel } from "../study/blockLabel";
import { unitLabel } from "../course/unitLabel";
import { useHasVideo } from "../videos/ClassVideo";

export function HomePage() {
  const t = useT();
  const L = useL();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, units: st.units, packs: st.packs, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes, plan: st.plan })));
  const next = nextBlockFor(s);
  const label = blockLabel(next, t, L);
  const away = awayDays(s);
  const counts = lessonProgress(s);
  // The main card is the "learn" step. Review only once there are words to repeat (else a new learner sees a ✓ for nothing).
  const hasCards = Object.keys(s.cards).length > 0;
  const checklist = todayPlanFor(s).filter((st) => st.id !== "learn" && (st.id !== "review" || hasCards));
  const goal = introGoal(s);
  const placed = "lessonId" in next && next.lessonId ? getLesson(next.lessonId) : undefined;
  const pl = placed ? pathLesson(placed.lesson.id) : undefined;
  const step = pl ? lessonStep(pl, s.lessons[pl.id], (id) => !!s.cards[id]) : null;
  const unitVideo = useHasVideo(placed?.unit.id ?? "");
  const started = step ? step.started : next.kind !== "pack";
  const verb = started ? t.cont : t.start;

  return (
    <>
      <section className="greet">
        <h1 lang="de" dir="ltr">{t.hello} 👋</h1>
        <p className="muted">{away != null && away >= 3 ? t.welcomeBack : t.homeHint}</p>
      </section>

      <section className="hero-card" aria-labelledby="next-h">
        <div className="eyebrow">{t.nextStep}</div>
        <h2 id="next-h">
          {placed
            ? <>{verb}: <bdi lang="de" dir="ltr">{placed.lesson.title}</bdi></>
            : <span dir="auto">{started ? t.actionContinue(label.where || label.what) : t.actionStart(label.where || label.what)}</span>}
        </h2>
        <p className="sub" dir="auto">
          {placed ? <>{unitLabel(placed.unit, L)}{placed.unit.number != null && <> · {L(placed.unit.name)}</>}</> : label.where ? label.what : null}
          {step && <> · {t.stepOf(step.step, step.of)}</>}
        </p>
        {!goal.complete && <p className="sub goalline"><Icon name="target" /> {t.goalLine(goal.done, goal.total)}</p>}
        {step && <ProgressBar value={(step.step - 1) / step.of} />}
        <Link className="btn big" to="/continue">{verb} <Icon name="arrow" className="flip" /></Link>
        {placed && unitVideo && <Link className="herolink" to={`/session/${placed.unit.id}`}><Icon name="video" /> {t.classVideoLink}</Link>}
      </section>

      {checklist.length > 0 && (
        <section className="card checklist" aria-labelledby="today-h">
          <h3 id="today-h">{t.alsoToday}</h3>
          {checklist.every((st) => st.done) && <p className="small good">{t.alsoTodayDone}</p>}
          <ul>
            {checklist.map((st) => (
              <li key={st.id} className={st.done ? "done" : ""}>
                <Link to={st.href}>
                  <Icon name={st.done ? "done" : "circle"} />
                  <span><b>{t.planStep[st.id]}</b><small>{t.planStepSub[st.id]} · {t.minutesShort(st.minutes)}</small></span>
                  <span className="sr-only">{st.done ? t.doneLabel : t.todo}</span>
                  <Icon name="arrow" className="flip go" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link className="statsline" to="/me/progress">
        <Icon name="chart" />
        <span>{t.statsLine(counts.finished, counts.total, learnedCount(s), studiedMinutes(s))}{counts.skipped > 0 && <> · {t.skippedCount(counts.skipped)}</>}</span>
        <Icon name="arrow" className="flip go" />
      </Link>
    </>
  );
}
