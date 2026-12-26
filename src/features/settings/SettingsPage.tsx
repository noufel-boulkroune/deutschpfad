import { useEffect, useRef, useState } from "react";
import { audio, tts } from "../../services/audio";
import { useAssess } from "../../services/speech/assess";
import { useApp } from "../../store";
import { dayKey } from "../../domain/journey";
import { Link } from "react-router";
import { NEW_WORDS_OPTIONS } from "../../domain/plan";
import { lessonProgress, newWordsInfo } from "../../store/selectors";
import { itemsOf } from "../skip/SkipSheet";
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
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const resetProgress = useApp((s) => s.resetProgress);
  const resetSkipped = useApp((s) => s.resetSkipped);
  const skipped = useApp((s) => lessonProgress(s).skipped);
  const [voices, setVoices] = useState(() => tts.voices());
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => tts.onVoicesChanged(() => setVoices(tts.voices())) as () => void, []);
  useEffect(() => () => clearTimeout(armTimer.current), []);
  const current = tts.pick(settings.voice);

  const doExport = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u; a.download = `deutschpfad-progress-${dayKey()}.json`; a.click();
    URL.revokeObjectURL(u);
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try { importData(JSON.parse(await f.text())); toast(t.imported); } catch { toast(t.importFailed); }
  };
  const doReset = () => {
    if (!armed) { setArmed(true); armTimer.current = setTimeout(() => setArmed(false), 4000); return; }
    resetProgress(); setArmed(false);
  };

  return (
    <>
      <BackLink to="/more" label={t.more} />
      <PageIntro title={t.settings} hint={t.settingsHint} />
      <section className="card">
        <h3>{t.language}</h3>
        <div className="row gap">
          <button type="button" className={`chip ${settings.lang === "en" ? "on" : ""}`} onClick={() => setSettings({ lang: "en" })}>English</button>
          <button type="button" className={`chip ${settings.lang === "ar" ? "on" : ""}`} onClick={() => setSettings({ lang: "ar" })}>العربية</button>
        </div>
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
      <ul className="menu">
        <li><Link to="/plan"><Icon name="chart" /><span><b>{t.planTitle}</b><small>{t.planMenuSub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
        <li><Link to="/account"><Icon name="link" /><span><b>{t.account}</b><small>{t.accountMenuSub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
        <li><Link to="/settings/ai"><Icon name="chat" /><span><b>{t.aiSetupTitle}</b><small>{t.aiSetupMenuSub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
        <li><Link to="/about"><Icon name="info" /><span><b>{t.aboutTitle}</b><small>{t.aboutMenuSub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
      </ul>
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
