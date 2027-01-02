/**
 * "Where am I?" — the steps of one Stunde (its lessons → Listen → Practise this Stunde), each done /
 * skipped / current / to do, each one tap away. On Learn (current Stunde) and on completion cards.
 */
import { Link } from "react-router";
import { getLesson, getUnit } from "../../content";
import type { UnitStep } from "../../domain/nextStep";
import { useApp } from "../../store";
import { lessonPartsFor, unitStepsFor } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ProgressBar } from "../../shared/ui/Progress";
import { Ring } from "../../shared/ui/Ring";
import { unitLabel } from "../course/unitLabel";

export function useStepLabel() {
  const t = useT();
  return (s: UnitStep) => (s.kind === "lesson" ? getLesson(s.id)?.lesson.title ?? s.id : s.kind === "listen" ? t.map.listen : t.map.practise);
}

export function StundeMap({ unitId, title = true }: { unitId: string; title?: boolean }) {
  const t = useT();
  const L = useL();
  const lessons = useApp((s) => s.lessons);
  const units = useApp((s) => s.units);
  const cards = useApp((s) => s.cards);
  const steps = unitStepsFor({ lessons, units }, unitId);
  const label = useStepLabel();
  const unit = getUnit(unitId);
  if (!unit || !steps.length) return null;
  const finished = steps.filter((s) => s.status === "done" || s.status === "skipped").length;
  return (
    <nav className="stundemap" aria-label={`${t.map.title} ${unitLabel(unit, L)}`}>
      {title && <h3><Icon name="path" /> {t.map.title} <span className="muted">· {unitLabel(unit, L)}</span></h3>}
      <p className="small sm-total">{t.map.count(finished, steps.length)}</p>
      <ProgressBar slim value={finished / steps.length} label={t.map.count(finished, steps.length)} />
      <ol>
        {steps.map((s) => {
          const open = s.status === "current" || s.status === "left";
          const parts = s.kind === "lesson" && open ? lessonPartsFor({ lessons, cards }, s.id) : null;
          const started = !!parts && parts.percent > 0;
          return (
          <li key={`${s.kind}:${s.id}`} className={`sm-${s.status}`}>
            <Link to={s.href} aria-current={s.status === "current" ? "step" : undefined}>
              {open
                ? <span className="sm-ring"><Ring share={(parts?.percent ?? 0) / 100} text={started ? `${parts.percent}%` : ""} /></span>
                : <span className="sm-dot" aria-hidden="true">{s.status === "done" ? <Icon name="check" /> : <Icon name="arrow" className="flip" />}</span>}
              <span className="sm-label" lang={s.kind === "lesson" ? "de" : undefined} dir={s.kind === "lesson" ? "ltr" : "auto"}>{label(s)}</span>
              <small className="sm-status">{started ? t.parts.count(parts.done, parts.of) : t.map.status[s.status]}</small>
            </Link>
          </li>
          );
        })}
      </ol>
    </nav>
  );
}
