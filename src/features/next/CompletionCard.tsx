/**
 * The ONE finish screen (fix round 2026-12-27): what you did (new words · score · mistakes · minutes),
 * then ONE big button to the next step from the engine (domain/nextStep.ts) and "Back to Today".
 * A finished Stunde celebrates and lists what's still open in it; a finished day shows "Today done ✓"
 * with the gentle streak. Used after a path block, Listen, Speak, Review and "Practise this Stunde".
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import { getLesson, getUnit } from "../../content";
import type { NextStep } from "../../domain/nextStep";
import { unitLeftovers } from "../../domain/nextStep";
import { useApp } from "../../store";
import { gentleStreak, nextBlockFor, nextStepFor, unitStepsFor } from "../../store/selectors";
import { blockLabel } from "../study/blockLabel";
import { useL, useT } from "../../shared/i18n";
import { Art } from "../../shared/ui/Art";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { unitLabel } from "../course/unitLabel";
import { StundeMap, useStepLabel } from "./StundeMap";
import { SaveProgressCard } from "../account/SaveProgressCard";

/** The unit id inside a plan step's href (#/listen/:unit). */
const unitOfHref = (href: string) => href.match(/^\/listen\/([^/?]+)/)?.[1] ?? "";

/** Button text + reason for a plan step. */
export function usePlanText() {
  const t = useT();
  const L = useL();
  return (step: Extract<NextStep, { kind: "plan" }>) => {
    const unit = getUnit(unitOfHref(step.href));
    const reason = step.reason === "listenWaiting" ? t.nx.reason.listenWaiting(unit ? unitLabel(unit, L) : t.listenTitle) : t.nx.reason[step.reason];
    return { action: t.nx.action[step.step], reason };
  };
}

export function CompletionCard({ title, subtitle, stats, step, mapUnit, onLearn, onReview, children }: {
  title: string;
  subtitle?: ReactNode;
  stats: string[];
  step: NextStep;
  /** Show "Where am I?" for this Stunde. */
  mapUnit?: string;
  /** "Continue learning" handled in place (StudyPage) instead of opening #/continue. */
  onLearn?: () => void;
  /** "Go to review" handled in place (StudyPage: a link to the page you are on would do nothing). */
  onReview?: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  const L = useL();
  const planText = usePlanText();
  const days = useApp((s) => s.days);
  const lessons = useApp((s) => s.lessons);
  const units = useApp((s) => s.units);
  const streak = gentleStreak({ days });
  const steps = step.kind === "unitDone" ? unitStepsFor({ lessons, units }, step.unitId) : [];
  // after the very last Stunde: today's plan decides (without the celebration)
  const fallback = step.kind === "unitDone" && !step.nextUnitId ? nextStepFor(useApp.getState()) : null;
  const stepLabel = useStepLabel();

  let primary: { label: string; href: string; reason?: string };
  if (step.kind === "unitDone" && step.nextUnitId) {
    // Say what Continue really opens: the next Stunde, or first an extra pack / review that comes before it
    const nb = nextBlockFor(useApp.getState());
    const inNext = "lessonId" in nb && nb.lessonId ? getLesson(nb.lessonId)?.unit.id === step.nextUnitId : false;
    const nu = getUnit(step.nextUnitId);
    primary = inNext
      ? { label: t.unitDone.start(nu ? unitLabel(nu, L) : ""), href: "/continue" }
      : { label: t.nx.action.learn, href: "/continue", reason: `${t.upNext} ${blockLabel(nb, t, L).what}` };
  } else {
    const s = fallback ?? step;
    if (s.kind === "plan") { const x = planText(s); primary = { label: x.action, href: s.href, reason: x.reason }; }
    else primary = { label: s.kind === "todayDone" ? t.todayDone.oneMore : t.nx.action.learn, href: "/continue" };
  }
  const unit = step.kind === "unitDone" ? getUnit(step.unitId) : undefined;
  const left = unitLeftovers(steps);
  const isLearn = primary.href === "/continue";
  const today = (step.kind === "todayDone" || fallback?.kind === "todayDone");

  return (
    <>
      <section className="card blockdone" aria-live="polite" data-done={step.kind}>
        <Art name={unit ? "trophy" : "party"} className="art lg" />
        <h2>{unit ? t.unitDone.title(unitLabel(unit, L)) : title}</h2>
        {subtitle}
        {stats.length > 0 && <p className="muted">{stats.join(" · ")}</p>}
        {unit && (
          left.length ? (
            <div className="leftovers">
              <p className="small"><b>{t.unitDone.left}</b></p>
              <ul>{left.map((s) => <li key={`${s.kind}:${s.id}`}><Link to={s.href}><span dir={s.kind === "lesson" ? "ltr" : "auto"} lang={s.kind === "lesson" ? "de" : undefined}>{stepLabel(s)}</span> <small className="muted">· {t.map.status[s.status]}</small> <Icon name="arrow" className="flip go" /></Link></li>)}</ul>
            </div>
          ) : <p className="small good">{t.unitDone.nothingLeft}</p>
        )}
        {unit && step.kind === "unitDone" && !step.nextUnitId && <p className="small">{t.unitDone.courseDone}</p>}
        {today && (
          <div className="todaydone">
            <p><b>{t.todayDone.title}</b></p>
            <p className="muted small">{t.todayDone.sub}</p>
            {streak.longest > 0 && <p className="small">{t.statWeek(streak.week)} · {t.statLongest(streak.longest)}</p>}
          </div>
        )}
        {primary.reason && <p className="nextwhy" dir="auto">{primary.reason}</p>}
        {children}
        <SaveProgressCard />
      </section>
      {(mapUnit || unit) && <StundeMap unitId={(unit?.id ?? mapUnit)!} />}
      <ActionBar>
        <BarRow>
          <Link className="btn big ghost" to="/">{t.nx.backToday}</Link>
          {(isLearn && onLearn) || (primary.href === "/practice/review" && onReview)
            ? <button type="button" className="btn big grow" data-primary onClick={isLearn ? onLearn : onReview} autoFocus>{primary.label} <Icon name="arrow" className="flip" /></button>
            : <Link className="btn big grow" data-primary to={primary.href}>{primary.label} <Icon name="arrow" className="flip" /></Link>}
        </BarRow>
        {!isLearn && (onLearn ? <button type="button" className="link barlink" onClick={onLearn}>{t.nx.keepLearning}</button> : <Link className="link barlink" to="/continue">{t.nx.keepLearning}</Link>)}
      </ActionBar>
    </>
  );
}
