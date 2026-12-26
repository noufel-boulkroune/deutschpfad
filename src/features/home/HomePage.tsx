/**
 * Home = one big "Continue" button. The site picks the next step (domain/path.ts); the learner
 * does one block or twenty and stops any time. No streak, no daily goal, no pile of reviews.
 */
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { useApp } from "../../store";
import { awayDays, studiedMinutes, estimate, introGoal, INTRO_PACK, learnedCount, lessonProgress, nextBlockFor, nextLesson, todayPlanFor } from "../../store/selectors";
import { useL, useLang, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ProgressBar } from "../../shared/ui/Progress";
import { blockLabel } from "../study/blockLabel";
import { formatDay, formatDuration } from "../plan/format";
import { unitLabel } from "../course/unitLabel";
import { nextPlanStep, planMinutes } from "../../domain/progress";
import { useHasVideo } from "../videos/ClassVideo";

export function HomePage() {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, units: st.units, packs: st.packs, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes, plan: st.plan })));
  const next = nextBlockFor(s);
  const label = blockLabel(next, t, L);
  const away = awayDays(s);
  const counts = lessonProgress(s);
  const fresh = Object.keys(s.cards).length === 0 && counts.finished - counts.skipped === 0;
  const est = estimate(s);
  const plan = todayPlanFor(s);
  const nextStep = nextPlanStep(plan);
  const goal = introGoal(s);
  const unit = nextLesson(s)?.unit ?? null;
  const unitVideo = useHasVideo(unit?.id ?? "");

  return (
    <>
      <section className="greet">
        <h1 lang="de" dir="ltr">{t.hello} 👋</h1>
        <p className="muted">{away != null && away >= 3 ? t.welcomeBack : t.homeHint}</p>
      </section>

      <div className="hero-card">
        <div className="eyebrow">{t.nextStep}</div>
        <h2 dir="auto">{label.what}</h2>
        {label.where && <p className="muted" dir="auto">{label.where}</p>}
        <ProgressBar value={est.share} />
        <Link className="btn big" to="/continue">{fresh ? t.startCourse : t.cont} <Icon name="arrow" className="flip" /></Link>
        <p className="muted small center">{t.blockHint}</p>
      </div>

      <section className="card todayplan" aria-labelledby="plan-h">
        <h3 id="plan-h">{t.planToday(planMinutes(plan))}</h3>
        {!nextStep && <p className="small good">{t.planDoneAll}</p>}
        <ol className="plansteps">
          {plan.map((st) => (
            <li key={st.id} className={`${st.done ? "done" : ""} ${nextStep?.id === st.id ? "next" : ""}`}>
              <Link to={st.href}>
                <Icon name={st.done ? "check" : st.id === "learn" ? "path" : st.id === "listen" ? "play" : st.id === "speak" ? "mic" : "cards"} />
                <span><b>{t.planStep[st.id]}</b><small>{t.planStepSub[st.id]} · {t.minutesShort(st.minutes)}</small></span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {unit && unitVideo && (
        <Link className="card goalcard" to={`/session/${unit.id}`}>
          <Icon name="video" />
          <span><b>{t.watchPractise}</b><small dir="auto">{unitLabel(unit, L)} · {L(unit.name)}</small></span>
          <Icon name="arrow" className="flip go" />
        </Link>
      )}

      {!goal.complete && (
        <Link className="card goalcard" to={`/practice/pack/${INTRO_PACK}`}>
          <Icon name="target" />
          <span>
            <b>{t.firstGoal}</b>
            <small>{t.firstGoalSub(goal.done, goal.total)}</small>
            <ProgressBar value={goal.done / goal.total} />
          </span>
          <Icon name="arrow" className="flip go" />
        </Link>
      )}

      <Link className="card planline" to="/plan">
        <Icon name="chart" />
        <span>
          {s.plan && est.finish
            ? <><b>{t.planFinish(formatDay(est.finish, lang))}</b><small>{t.planSummary(s.plan.days.length, s.plan.minutes)}</small></>
            : <><b>{t.planMake}</b><small>{t.timeLeft(formatDuration(est.minutes, t))}</small></>}
        </span>
        <Icon name="arrow" className="flip go" />
      </Link>

      <section className="stats">
        <Link className="stat" to="/course"><Icon name="path" /><b>{counts.finished}/{counts.total}</b><span>{t.lessonsDone}{counts.skipped > 0 && <small className="skipnote"> · {t.skippedCount(counts.skipped)}</small>}</span></Link>
        <Link className="stat" to="/journey"><Icon name="book" /><b>{learnedCount(s)}</b><span>{t.wordsLearned}</span></Link>
        <Link className="stat" to="/journey"><Icon name="slow" /><b>{studiedMinutes(s)}</b><span>{t.minutesStudied}</span></Link>
      </section>
      <p className="center"><Link className="link" to="/course">{t.browseLessons}</Link></p>
    </>
  );
}
