import { useEffect, useRef, useState } from "react";
import { audio, tts } from "../../services/audio";
import { useAssess } from "../../services/speech/assess";
import { useApp } from "../../store";
import { NEW_WORDS_OPTIONS } from "../../domain/plan";
import { lessonProgress, newWordsInfo } from "../../store/selectors";
import { itemsOf } from "../skip/SkipSheet";
import { useBackup } from "./backup";
import { useDevice, type ThemeChoice } from "../../services/device";
import { useShallow } from "zustand/react/shallow";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";

export function SettingsPage() {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const assessAvailable = useAssess((s) => s.available && !s.demo);
  const setSettings = useApp((s) => s.setSettings);
  const { doExport, doImport } = useBackup();
  const theme = useDevice((s) => s.theme);
  const setTheme = useDevice((s) => s.setTheme);
  const { handsFree, textSize, feedbackStyle } = useDevice(useShallow((s) => ({ handsFree: s.handsFree, textSize: s.textSize, feedbackStyle: s.feedbackStyle })));
  const setPrefs = useDevice((s) => s.setPrefs);
  const resetProgress = useApp((s) => s.resetProgress);
  const resetSkipped = useApp((s) => s.resetSkipped);
  const skipped = useApp((s) => lessonProgress(s).skipped);
  const [voices, setVoices] = useState(() => tts.voices());
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => tts.onVoicesChanged(() => setVoices(tts.voices())) as () => void, []);
  useEffect(() => () => clearTimeout(armTimer.current), []);
  const current = tts.pick(settings.voice);

  const doReset = () => {
    if (!armed) { setArmed(true); armTimer.current = setTimeout(() => setArmed(false), 4000); return; }
    resetProgress(); setArmed(false);
  };

  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.settings} hint={t.settingsHint} />
      <section className="card">
        <h3>{t.language}</h3>
        <div className="row gap">
          <button type="button" className={`chip ${settings.lang === "en" ? "on" : ""}`} onClick={() => setSettings({ lang: "en" })}>English</button>
          <button type="button" className={`chip ${settings.lang === "fr" ? "on" : ""}`} onClick={() => setSettings({ lang: "fr" })}>Français</button>
          <button type="button" className={`chip ${settings.lang === "ar" ? "on" : ""}`} onClick={() => setSettings({ lang: "ar" })}>العربية</button>
        </div>
      </section>
      <section className="card">
        <h3>{t.appearance}</h3>
        <div className="row gap wrap" role="radiogroup" aria-label={t.appearance}>
          {(["system", "light", "dark"] as ThemeChoice[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={theme === k} className={`chip ${theme === k ? "on" : ""}`} onClick={() => setTheme(k)}>
              {k === "system" ? t.themeSystem : k === "light" ? t.themeLight : t.themeDark}
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h3>{t.textSize}</h3>
        <Choice label={t.textSize} value={textSize ?? "normal"} options={[["normal", t.textNormal], ["large", t.textLarge]]} onPick={(v) => setPrefs({ textSize: v })} />
        <h3 className="mt">{t.feedbackStyle}</h3>
        <Choice label={t.feedbackStyle} value={feedbackStyle ?? "panel"} options={[["panel", t.feedbackPanel], ["popup", t.feedbackPopup]]} onPick={(v) => setPrefs({ feedbackStyle: v })} />
        <label className="toggle mt"><input type="checkbox" checked={handsFree !== false} onChange={(e) => setPrefs({ handsFree: e.target.checked })} /> <span><b>{t.handsFreeSetting}</b><small className="muted">{t.handsFreeSettingSub}</small></span></label>
      </section>
      <section className="card">
        <h3>{t.speed}</h3>
        <div className="row gap">
          <input type="range" min={0.6} max={1.2} step={0.05} value={settings.rate} dir="ltr" aria-label={t.speed} onChange={(e) => setSettings({ rate: Number(e.target.value) })} />
          <b>{settings.rate.toFixed(2)}×</b>
        </div>
        <p className="muted small">{t.natural}</p>
        <label className="toggle"><input type="checkbox" checked={settings.sfx} onChange={(e) => setSettings({ sfx: e.target.checked })} /> <span><b>{t.sfxSetting}</b><small className="muted">{t.sfxSub}</small></span></label>
        {assessAvailable && (
          <label className="toggle"><input type="checkbox" checked={settings.pronScoring === true} onChange={(e) => setSettings({ pronScoring: e.target.checked })} /> <span><b>{t.scoringSetting}</b><small className="muted">{t.scoringSettingSub}</small></span></label>
        )}
        <button type="button" className="btn ghost small" onClick={() => void audio.play("Hallo! Ich heiße Karim. Wie heißt du?")}><Icon name="play" /> {t.testVoice}</button>
        <h3 className="mt">{t.voice}</h3>
        {voices.length ? (
          <select value={current?.name ?? ""} onChange={(e) => { setSettings({ voice: e.target.value }); audio.stop(); void tts.speak("Guten Tag!", { rate: settings.rate, voice: e.target.value }).catch(() => {}); }}>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
          </select>
        ) : <p className="warnbox">{t.noVoice}</p>}
      </section>
      <NewWordsSetting />
      <DailyGoalSetting />
      <section className="card">
        <h3>{t.resetSkipped}</h3>
        <p className="muted small">{skipped > 0 ? `${t.resetSkippedHint} (${t.skippedCount(skipped)})` : t.noneSkipped}</p>
        {skipped > 0 && <button type="button" className="btn ghost small" onClick={() => { const ls = useApp.getState().lessons; resetSkipped(Object.fromEntries(Object.keys(ls).filter((id) => ls[id].skipped).map((id) => [id, itemsOf([id])]))); toast(t.resetSkippedDone); }}>{t.resetSkipped}</button>}
      </section>
      <section className="card">
        <h3>{t.data}</h3>
        <p className="muted small">{t.dataSub}</p>
        <div className="row gap wrap">
          <button type="button" className="btn ghost small" onClick={doExport}>{t.exportBtn}</button>
          <label className="btn ghost small">{t.importBtn}<input type="file" accept="application/json" hidden onChange={(e) => void doImport(e.target.files?.[0])} /></label>
          <button type="button" className="btn bad small" onClick={doReset}>{armed ? t.resetConfirm : t.reset}</button>
        </div>
      </section>
    </>
  );
}

/** Optional daily goal (owner decision 2026-12-28): Off / 5 / 10 / 15 / 20 minutes, shown as a calm ring on Today. */
export function DailyGoalSetting() {
  const t = useT();
  const goal = useApp((s) => s.settings.dailyGoal ?? 0);
  const setSettings = useApp((s) => s.setSettings);
  return (
    <section className="card">
      <h3>{t.dgoal.title}</h3>
      <p className="muted small">{t.dgoal.hint}</p>
      <div className="row gap wrap" role="radiogroup" aria-label={t.dgoal.title}>
        {[0, 5, 10, 15, 20].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={goal === n} className={`chip ${goal === n ? "on" : ""}`} onClick={() => setSettings({ dailyGoal: n })}>{n ? t.dgoal.min(n) : t.dgoal.off}</button>
        ))}
      </div>
    </section>
  );
}

/** New words per learning block: automatic (from recent accuracy) or a fixed number. */
export function NewWordsSetting() {
  const t = useT();
  const setSettings = useApp((s) => s.setSettings);
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes })));
  const info = newWordsInfo(s);
  return (
    <section className="card">
      <h3>{t.newWordsTitle}</h3>
      <p className="muted small">{info.accuracy == null ? t.newWordsNoData(info.suggested) : t.newWordsSuggest(info.suggested, Math.round(info.accuracy * 100))}</p>
      <div className="row gap wrap" role="radiogroup" aria-label={t.newWordsTitle}>
        <button type="button" role="radio" aria-checked={info.auto} className={`chip ${info.auto ? "on" : ""}`} onClick={() => setSettings({ newWords: null })}>{t.newWordsAuto(info.suggested)}</button>
        {NEW_WORDS_OPTIONS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={!info.auto && info.perBlock === n} className={`chip ${!info.auto && info.perBlock === n ? "on" : ""}`} onClick={() => setSettings({ newWords: n })}>{n}</button>
        ))}
      </div>
    </section>
  );
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="row gap wrap" role="radiogroup" aria-label={label}>
      {options.map(([k, text]) => <button key={k} type="button" role="radio" aria-checked={value === k} className={`chip ${value === k ? "on" : ""}`} onClick={() => onPick(k)}>{text}</button>)}
    </div>
  );
}
