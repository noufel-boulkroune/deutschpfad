/**
 * Today = one main card whose title is the action ("Start: der, die, das" / "Continue: …", step x of y),
 * a compact checklist for the rest of today (Listen · Speak · Review: ○ to do, ✓ done) and one small
 * stats line. The site picks the next step (domain/path.ts); the learner does one block or twenty.
 * The main card follows the next-step engine (domain/nextStep.ts): Learn → Listen → Speak → Review, then
 * "Today done ✓" with the gentle streak + "Do one more block". No pile of reviews.
 * Phase 3 (2026-12-29): an optional daily goal ring (Settings, off by default, never a guilt message) and
 * "Welcome back" after ≥ 3 days away: a 3-minute review of the weakest words first, with "Skip".
 */
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { getLesson } from "../../content";
import { lessonStep } from "../../domain/path";
import { useApp } from "../../store";
import { awayDays, dailyGoal, dueCardIds, gentleStreak, studiedMinutes, introGoal, learnedCount, lessonProgress, nextBlockFor, nextStepFor, pathLesson, todayLog, todayPlanFor } from "../../store/selectors";
import { usePlanText } from "../next/CompletionCard";
import { useL, useT } from "../../shared/i18n";
import { Art } from "../../shared/ui/Art";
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
  const plan = todayPlanFor(s).filter((st) => st.id !== "learn" && (st.id !== "review" || hasCards));
  const goal = introGoal(s);
  const placed = "lessonId" in next && next.lessonId ? getLesson(next.lessonId) : undefined;
  const pl = placed ? pathLesson(placed.lesson.id) : undefined;
  const step = pl ? lessonStep(pl, s.lessons[pl.id], (id) => !!s.cards[id]) : null;
  const unitVideo = useHasVideo(placed?.unit.id ?? "");
  const started = step ? step.started : next.kind !== "pack";
  const verb = started ? t.cont : t.start;
  // The same engine as every finish screen: Learn → Listen → Speak → Review, then "Today done ✓".
  const engine = nextStepFor(s);
  const planText = usePlanText();
  const streak = gentleStreak(s);
  // the checklist leaves out the step that is already the main card
  const speakStep = plan.find((st) => st.id === "speak");
  const speakCard = speakStep && !(engine.kind === "plan" && engine.step === "speak") ? speakStep : null;
  const checklist = plan.filter((st) => st.id !== "speak" && !(engine.kind === "plan" && engine.step === st.id));
  const dg = dailyGoal(s);
  // Back after a break (≥ 3 days, nothing done yet today, words waiting): review first — calm, skippable.
  const today = todayLog(s);
  const welcomeBack = away != null && away >= 3 && today.blocks === 0 && today.answers === 0 && !(today.listened ?? 0) && dueCardIds(s).length > 0 && engine.kind !== "todayDone";
  const newcomer = counts.finished === 0 && learnedCount(s) === 0;

  return (
    <>
      <section className="greet">
        <div>
          <h1 lang="de" dir="ltr">{t.hello}<Art name="wave" className="art inline" /></h1>
          {newcomer && <p className="muted">{t.homeHint}</p>}
        </div>
        {dg && (
          <Link to="/me/settings" className={`goalring${dg.reached ? " reached" : ""}`} style={{ ["--p" as string]: Math.round((dg.done / dg.goal) * 100) }} aria-label={dg.reached ? t.dgoal.reached : t.dgoal.ring(dg.done, dg.goal)} title={dg.reached ? t.dgoal.reached : t.dgoal.ring(dg.done, dg.goal)}>
            {dg.reached ? <Icon name="check" /> : <b>{dg.done}<small>/{dg.goal}</small></b>}
          </Link>
        )}
      </section>

      {welcomeBack ? (
        <section className="hero-card" aria-labelledby="next-h" data-step="welcomeback">
          <Art name="books" className="hero-art" />
          <div className="eyebrow">{t.nextStep}</div>
          <h2 id="next-h">{t.wb.title}</h2>
          <p className="sub">{t.wb.sub}</p>
          <Link className="btn big" data-primary to="/practice/review">{t.wb.action} <Icon name="arrow" className="flip" /></Link>
          <Link className="herolink" to="/continue">{t.wb.skip}</Link>
        </section>
      ) : engine.kind === "todayDone" ? (
        <section className="hero-card todaydone" aria-labelledby="next-h" data-done="today">
          <Art name="party" className="hero-art" />
          <div className="eyebrow">{t.nextStep}</div>
          <h2 id="next-h">{t.todayDone.title}</h2>
          <p className="sub">{t.todayDone.sub}</p>
          {streak.longest > 0 && <p className="sub">{t.statWeek(streak.week)} · {t.statLongest(streak.longest)}</p>}
          <Link className="btn big" data-primary to="/continue">{t.todayDone.oneMore} <Icon name="arrow" className="flip" /></Link>
        </section>
      ) : engine.kind === "plan" && engine.step !== "learn" ? (
        <section className="hero-card" aria-labelledby="next-h" data-step={engine.step}>
          <Art name={engine.step === "listen" ? "headphone" : engine.step === "speak" ? "mic" : "books"} className="hero-art" />
          <div className="eyebrow">{t.nextStep}</div>
          <h2 id="next-h">{t.planStep[engine.step]}</h2>
          <p className="sub" dir="auto">{planText(engine).reason}</p>
          <Link className="btn big" data-primary to={engine.href}>{planText(engine).action} <Icon name="arrow" className="flip" /></Link>
          <Link className="herolink" to="/continue">{t.nx.keepLearning}</Link>
        </section>
      ) : (
        <section className="hero-card" aria-labelledby="next-h" data-step="learn">
          <Art name="rocket" className="hero-art" />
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
          <Link className="btn big" data-primary to="/continue">{verb} <Icon name="arrow" className="flip" /></Link>
          {placed && unitVideo && <Link className="herolink" to={`/session/${placed.unit.id}`}><Icon name="video" /> {t.classVideoLink}</Link>}
        </section>
      )}

      {speakCard && (
        <Link className={`card speakcard${speakCard.done ? " done" : ""}`} to={speakCard.href}>
          <span className="speakicon"><Icon name="mic" /></span>
          <span><b>{t.speakCardTitle}</b><small>{t.planStepSub.speak} · {t.minutesShort(speakCard.minutes)}</small></span>
          {speakCard.done && <><Icon name="done" /><span className="sr-only">{t.doneLabel}</span></>}
          <Icon name="arrow" className="flip go" />
        </Link>
      )}

      {checklist.length > 0 && (
        <section className="card checklist" aria-labelledby="today-h">
          <h3 id="today-h">{t.alsoToday}</h3>
          {plan.every((st) => st.done) && engine.kind !== "todayDone" && <p className="small good">{t.alsoTodayDone}</p>}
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

      {!newcomer && <Link className="statsline" to="/me/progress">
        <Icon name="chart" />
        <span>{t.statsLine(counts.finished, counts.total, learnedCount(s), studiedMinutes(s))}{counts.skipped > 0 && <> · {t.skippedCount(counts.skipped)}</>}</span>
        <Icon name="arrow" className="flip go" />
      </Link>}
    </>
  );
}
