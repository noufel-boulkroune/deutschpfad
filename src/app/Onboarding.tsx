/** First visit: language → new words per day → how it works → start lesson 1. */
import { useState } from "react";
import { useNavigate } from "react-router";
import { getLessons } from "../content";
import { DailyAmountPicker } from "../features/practice/DailyAmount";
import { useApp } from "../store";
import { useT } from "../shared/i18n";
import { Dialog } from "../shared/ui/Dialog";
import { Icon } from "../shared/ui/Icon";

export function Onboarding() {
  const t = useT();
  const navigate = useNavigate();
  const lang = useApp((s) => s.settings.lang);
  const setSettings = useApp((s) => s.setSettings);
  const [step, setStep] = useState(0);
  const finish = (start: boolean) => {
    setSettings({ welcomed: true });
    if (start) navigate(`/lesson/${getLessons()[0].lesson.id}`);
  };
  return (
    <Dialog title={[t.obWelcome, t.amountTitle, t.howTitle][step]}>
      <div className="dots" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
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
          <p className="muted">{t.amountSub}</p>
          <DailyAmountPicker onDone={() => setStep(2)} />
          <p className="muted small">{t.amountLater}</p>
        </>
      )}
      {step === 2 && (
        <>
          <ul className="howlist">
            <li><Icon name="path" /><span><b>{t.course}</b><small>{t.obLessons}</small></span></li>
            <li><Icon name="cards" /><span><b>{t.practiceTitle}</b><small>{t.obPractice}</small></span></li>
            <li><Icon name="video" /><span><b>{t.videos}</b><small>{t.obVideos}</small></span></li>
            <li><Icon name="home" /><span><b>{t.home}</b><small>{t.obHome}</small></span></li>
          </ul>
          <button type="button" className="btn big" onClick={() => finish(true)}>{t.startCourse} <Icon name="arrow" className="flip" /></button>
          <button type="button" className="link" onClick={() => finish(false)}>{t.obLater}</button>
        </>
      )}
    </Dialog>
  );
}
