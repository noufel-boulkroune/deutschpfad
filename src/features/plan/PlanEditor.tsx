/** The plan form: days + minutes → estimated finish date. Used on the Plan page and in onboarding. */
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { PLAN_MINUTES, type Weekday } from "../../domain/plan";
import { useApp } from "../../store";
import { estimate } from "../../store/selectors";
import { useLang, useT } from "../../shared/i18n";
import { toast } from "../../shared/ui/toast";
import { formatDay, formatDuration, weekdayNames } from "./format";

/** Monday first, like a German calendar. */
const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export function PlanEditor({ onSaved, onSkip }: { onSaved?: () => void; onSkip?: () => void }) {
  const t = useT();
  const lang = useLang();
  const plan = useApp((s) => s.plan);
  const setPlan = useApp((s) => s.setPlan);
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes, packs: st.packs })));
  const [days, setDays] = useState<Weekday[]>(plan?.days ?? [1, 3, 5]);
  const [minutes, setMinutes] = useState<number>(plan?.minutes ?? 15);
  const names = weekdayNames(lang);
  const est = estimate({ ...s, plan: { days, minutes, updatedAt: 0 } });
  const toggle = (d: Weekday) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));
  const minuteLabel = (m: number) => (m >= 180 ? t.hoursPlus(2) : m >= 60 ? t.hoursShort(m / 60) : t.minutesShort(m));

  return (
    <div className="planedit">
      <fieldset>
        <legend><b>{t.planDays}</b></legend>
        <div className="row gap wrap">
          {WEEK.map((d) => <button key={d} type="button" className={`chip ${days.includes(d) ? "on" : ""}`} aria-pressed={days.includes(d)} onClick={() => toggle(d)}>{names[d]}</button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend><b>{t.planMinutes}</b></legend>
        <div className="row gap wrap">
          {PLAN_MINUTES.map((m) => <button key={m} type="button" className={`chip ${minutes === m ? "on" : ""}`} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{minuteLabel(m)}</button>)}
        </div>
      </fieldset>
      <p className="planest" aria-live="polite">
        {t.timeLeft(formatDuration(est.minutes, t))}
        {est.finish && <><br /><b>{t.planFinish(formatDay(est.finish, lang))}</b></>}
      </p>
      <div className="col narrow">
        <button type="button" className="btn big" disabled={!days.length} onClick={() => { setPlan({ days, minutes }); toast(t.planSaved); onSaved?.(); }}>{t.planSave}</button>
        {onSkip && <button type="button" className="link" onClick={onSkip}>{t.planSkip}</button>}
      </div>
    </div>
  );
}

