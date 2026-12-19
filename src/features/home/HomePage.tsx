/**
 * Home = "what do I do now?". One big button for the next step, then a short
 * checklist for today. Nothing else competes for attention.
 */
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { getLessons } from "../../content";
import { stepsOf } from "../../domain/journey";
import { useClass } from "../../services/class";
import { useTutorReady } from "../../services/tutor";
import { useApp } from "../../store";
import { currentUnit, doneCount, dueCardIds, learnedCount, newLeftToday, nextLesson, streakNow, todayLog, unitDoneToday } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { Icon, type IconName } from "../../shared/ui/Icon";
import { ProgressBar } from "../../shared/ui/Progress";
import { unitLabel } from "../course/unitLabel";

export function HomePage() {
  const t = useT();
  const L = useL();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, units: st.units, cards: st.cards, days: st.days, streak: st.streak, settings: st.settings, mistakes: st.mistakes })));
  const tutorReady = useTutorReady((x) => x.ready);
  const videos = useClass((c) => c.data?.videos);
  const nl = nextLesson(s);
  const today = todayLog(s);
  const due = dueCardIds(s).length;
  const newLeft = newLeftToday(s);
  const wordsToDo = due > 0 || newLeft > 0;
  const goal = s.settings.dailyGoal;

  // Today's habit, in order: 1) watch & practise your Stunde, 2) the lesson, 3) daily words.
  const unit = currentUnit(s);
  const habitDone = !unit || unitDoneToday(s, unit.id);
  const unitVideo = unit ? videos?.[unit.id] : undefined;
  const lessonFirst = nl && today.lessons === 0;
  let hero;
  if (unit && !habitDone) {
    hero = (
      <div className="hero-card">
        <div className="eyebrow">{t.nextStep} · {unitLabel(unit, L)}</div>
        <h2>{unitVideo ? t.watchPractise : t.practiseUnit}</h2>
        <p className="muted">{L(unit.name)}</p>
        <ol className="mini-steps">
          {unitVideo && <li><Icon name="video" /> {t.stepWatch}</li>}
          <li><Icon name="mic" /> {t.stepPractise}</li>
        </ol>
        <Link className="btn big" to={`/session/${unit.id}`}>{t.startSession} <Icon name="arrow" className="flip" /></Link>
      </div>
    );
  } else if (lessonFirst || (nl && !wordsToDo)) {
    const st = s.lessons[nl!.lesson.id];
    const steps = stepsOf(nl!.lesson);
    const started = (st?.step ?? 0) > 0;
    const video = videos?.[nl!.unit.id];
    hero = (
      <div className="hero-card">
        <div className="eyebrow">{t.nextStep} · {unitLabel(nl!.unit, L)} · {nl!.label}</div>
        <h2 lang="de" dir="ltr">{nl!.lesson.title}</h2>
        <p className="muted">{L(nl!.lesson.subtitle)}</p>
        <ProgressBar value={(st?.step ?? 0) / (steps.length - 1)} />
        <Link className="btn big" to={`/lesson/${nl!.lesson.id}`}>
          {doneCount(s) === 0 && !started ? t.startCourse : started ? t.continueLesson : t.startLesson} <Icon name="arrow" className="flip" />
        </Link>
        {video && <Link className="herolink" to={`/session/${nl!.unit.id}`}><Icon name="video" /> {t.watchVideoFirst}</Link>}
      </div>
    );
  } else if (wordsToDo) {
    hero = (
      <div className="hero-card">
        <div className="eyebrow">{t.nextStep}</div>
        <h2>{t.practiceTitle}</h2>
        <p className="muted">{t.wordsWaiting(due, newLeft)}</p>
        <Link className="btn big" to="/practice">{t.startPractice} <Icon name="arrow" className="flip" /></Link>
      </div>
    );
  } else {
    hero = (
      <div className="hero-card done">
        <div className="eyebrow">{t.nextStep}</div>
        <h2>{nl ? t.allDoneToday : t.allDone}</h2>
        <Link className="btn big" to="/practice">{t.keepPractising} <Icon name="infinity" /></Link>
      </div>
    );
  }

  const newDone = s.settings.newPerDay == null ? today.newCards > 0 : newLeft === 0;
  return (
    <>
      <section className="greet">
        <h1 lang="de" dir="ltr">{t.hello} 👋</h1>
        <p className="muted">{t.homeHint}</p>
      </section>
      {hero}

      <section className="card today">
        <div className="row between">
          <h3>{t.todayPlan}</h3>
          <span className="badge">{t.xpToday(today.xp, goal)}</span>
        </div>
        <ProgressBar value={today.xp / goal} />
        <ol className="plan">
          {unit && <PlanItem n={1} to={`/session/${unit.id}`} icon="video" label={unitVideo ? t.watchPractise : t.practiseUnit} sub={`${unitLabel(unit, L)} · ${L(unit.name)}`} done={habitDone} />}
          {nl && <PlanItem n={unit ? 2 : 1} to={`/lesson/${nl.lesson.id}`} icon="path" label={t.planLesson} sub={nl.lesson.title} done={today.lessons > 0} />}
          <PlanItem n={(unit ? 1 : 0) + (nl ? 1 : 0) + 1} to="/practice" icon="cards" label={t.planWords}
            sub={s.settings.newPerDay == null ? t.planWordsUnlimited(today.newCards, due) : t.planWordsSub(today.newCards, s.settings.newPerDay + today.bonusNew, due)}
            done={newDone && due === 0} />
          {tutorReady && <PlanItem n={(unit ? 1 : 0) + (nl ? 1 : 0) + 2} to="/tutor" icon="chat" label={t.planSpeak} />}
        </ol>
        {today.xp >= goal && <p className="good small">{t.goalDone}</p>}
      </section>

      <section className="stats">
        <Link className="stat" to="/course"><Icon name="path" /><b>{doneCount(s)}/{getLessons().length}</b><span>{t.lessonsDone}</span></Link>
        <Link className="stat" to="/journey"><Icon name="book" /><b>{learnedCount(s)}</b><span>{t.wordsLearned}</span></Link>
        <Link className="stat" to="/journey"><Icon name="flame" /><b>{streakNow(s)}</b><span>{t.dayStreak}</span></Link>
      </section>
    </>
  );
}

function PlanItem({ n, to, icon, label, sub, done }: { n: number; to: string; icon: IconName; label: string; sub?: string; done?: boolean }) {
  return (
    <li>
      <Link to={to} className={done ? "done" : ""}>
        <span className="pn">{done ? <Icon name="check" /> : n}</span>
        <span className="pt"><b><Icon name={icon} /> {label}</b>{sub && <small dir="auto">{sub}</small>}</span>
        <Icon name="arrow" className="flip go" />
      </Link>
    </li>
  );
}
