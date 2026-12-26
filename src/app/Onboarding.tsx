/** First visit: language → where to start (earlier Stunden are skipped) → an optional plan (skippable) → how it works → Continue. */
import { useState } from "react";
import { useNavigate } from "react-router";
import { getLevel } from "../content";
import { lessonsBefore } from "../domain/lessonStatus";
import { unitLabel } from "../features/course/unitLabel";
import { PlanEditor } from "../features/plan/PlanEditor";
import { useApp } from "../store";
import { useL, useT } from "../shared/i18n";
import { Dialog } from "../shared/ui/Dialog";
import { Icon } from "../shared/ui/Icon";

export function Onboarding() {
  const t = useT();
  const L = useL();
  const navigate = useNavigate();
  const skipLessons = useApp((s) => s.skipLessons);
  const units = getLevel()!.units;
  const [start, setStart] = useState(units[0].id);
  const lang = useApp((s) => s.settings.lang);
  const setSettings = useApp((s) => s.setSettings);
  const [step, setStep] = useState(0);
  const finish = (start: boolean) => {
    setSettings({ welcomed: true });
    if (start) navigate("/continue");
  };
  return (
    <Dialog title={[t.obWelcome, t.obStartTitle, t.planTitle, t.howTitle][step]}>
      <div className="dots" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
      {step === 0 && (
        <>
          <p>{t.obIntro}</p>
          <p className="muted">{t.chooseLang}</p>
          <div className="langpick">
            <button type="button" className={`amount ${lang === "en" ? "on" : ""}`} onClick={() => setSettings({ lang: "en" })}><b>EN</b><span>English</span></button>
            <button type="button" className={`amount ${lang === "ar" ? "on" : ""}`} onClick={() => setSettings({ lang: "ar" })}><b>ع</b><span>العربية</span></button>
          </div>
          <button type="button" className="btn big" onClick={() => setStep(1)}>{t.next} <Icon name="arrow" className="flip" /></button>
        </>
      )}
      {step === 1 && (
        <>
          <p className="muted">{t.obStartHint}</p>
          <div className="startlist" role="radiogroup" aria-label={t.obStartTitle}>
            {units.map((u, i) => (
              <button key={u.id} type="button" role="radio" aria-checked={start === u.id} className={`amount ${start === u.id ? "on" : ""}`} onClick={() => setStart(u.id)}>
                <b>{u.number ?? "★"}</b>
                <span>{i === 0 ? t.obFromStart : unitLabel(u, L)}</span>
                {u.number != null && <small className="muted" dir="auto">{L(u.name)}</small>}
              </button>
            ))}
          </div>
          <button type="button" className="btn big" onClick={() => { const ids = lessonsBefore(units, start); if (ids.length) skipLessons(ids); setStep(2); }}>{t.next} <Icon name="arrow" className="flip" /></button>
        </>
      )}
      {step === 2 && (
        <>
          <p className="muted">{t.obPlan}</p>
          <PlanEditor onSaved={() => setStep(3)} onSkip={() => setStep(3)} />
        </>
      )}
      {step === 3 && (
        <>
          <ul className="howlist">
            <li><Icon name="home" /><span><b>{t.cont}</b><small>{t.obContinue}</small></span></li>
            <li><Icon name="path" /><span><b>{t.course}</b><small>{t.obLessons}</small></span></li>
            <li><Icon name="cards" /><span><b>{t.practiceTab}</b><small>{t.obPractice}</small></span></li>
            <li><Icon name="video" /><span><b>{t.classVideo}</b><small>{t.obVideos}</small></span></li>
          </ul>
          <button type="button" className="btn big" onClick={() => finish(true)}>{t.startCourse} <Icon name="arrow" className="flip" /></button>
          <button type="button" className="link" onClick={() => finish(false)}>{t.obLater}</button>
        </>
      )}
    </Dialog>
  );
}
