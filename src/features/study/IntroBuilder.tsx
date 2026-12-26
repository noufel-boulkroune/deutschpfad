/**
 * "My introduction": the learner picks a few things and gets their own short introduction in
 * correct German, to listen to and repeat. The details stay on this device (services/device).
 */
import { useId } from "react";
import { cleanName, INTRO_COUNTRIES, INTRO_JOBS, INTRO_LANGUAGES, introSentences } from "../../domain/intro";
import { useDevice, type IntroProfile } from "../../services/device";
import { useLang, useT } from "../../shared/i18n";
import { ListenButtons } from "../../shared/ui/Say";
import { RecordCompare } from "../speaking/SpeakCheck";

const EMPTY: IntroProfile = { name: "", country: -1, city: "", languages: ["Arabisch"], job: -1 };

export function IntroBuilder() {
  const t = useT();
  const lang = useLang();
  const id = useId();
  const intro = useDevice((s) => s.intro) ?? EMPTY;
  const setIntro = useDevice((s) => s.setIntro);
  const set = (patch: Partial<IntroProfile>) => setIntro({ ...intro, ...patch });
  const label = (c: { en: string; ar: string }) => (lang === "ar" ? c.ar : c.en);
  const lines = introSentences(intro);
  const text = lines.join(" ");
  const nameRejected = intro.name.trim() !== "" && !cleanName(intro.name);

  return (
    <section className="card introbuilder" aria-labelledby={`${id}-h`}>
      <h3 id={`${id}-h`}>{t.introTitle}</h3>
      <p className="muted small">{t.introHint}</p>
      <div className="form">
        <label>{t.introName}<input value={intro.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} autoComplete="given-name" dir="ltr" /></label>
        {nameRejected && <p className="badtext small">{t.introLatin}</p>}
        <label>{t.introCountry}
          <select value={intro.country} onChange={(e) => set({ country: Number(e.target.value) })}>
            <option value={-1}>—</option>
            {INTRO_COUNTRIES.map((c, i) => <option key={c.de} value={i}>{label(c)}</option>)}
          </select>
        </label>
        <label>{t.introCity}<input value={intro.city} onChange={(e) => set({ city: e.target.value })} maxLength={40} autoComplete="address-level2" dir="ltr" /></label>
        <fieldset>
          <legend>{t.introLanguages}</legend>
          <div className="row gap wrap">
            {INTRO_LANGUAGES.map((l) => {
              const on = intro.languages.includes(l.de);
              return <button key={l.de} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => set({ languages: on ? intro.languages.filter((x) => x !== l.de) : [...intro.languages, l.de] })}>{label(l)}</button>;
            })}
          </div>
        </fieldset>
        <label>{t.introJob}
          <select value={intro.job} onChange={(e) => set({ job: Number(e.target.value) })}>
            <option value={-1}>—</option>
            {INTRO_JOBS.map((j, i) => <option key={j.de} value={i}>{label(j)}</option>)}
          </select>
        </label>
      </div>
      <div className="introtext" lang="de" dir="ltr">
        {lines.map((l) => <p key={l}><b>{l}</b></p>)}
      </div>
      <div className="row gap wrap"><ListenButtons text={text} /></div>
      <RecordCompare target={text} />
      <p className="muted small">{t.introPrivate}</p>
    </section>
  );
}
