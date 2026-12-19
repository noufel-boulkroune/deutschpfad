import { useEffect, useRef, useState } from "react";
import { audio, tts } from "../../services/audio";
import { useAssess } from "../../services/speech/assess";
import { useApp } from "../../store";
import { dayKey } from "../../domain/journey";
import { DailyAmountPicker } from "../practice/DailyAmount";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";

export function SettingsPage() {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const assessAvailable = useAssess((s) => s.available);
  const setSettings = useApp((s) => s.setSettings);
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const resetProgress = useApp((s) => s.resetProgress);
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
      <section className="card">
        <h3>{t.learningStyle}</h3>
        <div className="styles" role="radiogroup" aria-label={t.learningStyle}>
          {([["auto", t.styleAuto, t.styleAutoSub], ["beginner", t.styleBeginner, t.styleBeginnerSub], ["advanced", t.styleAdvanced, t.styleAdvancedSub]] as const).map(([id, label, sub]) => (
            <button key={id} type="button" role="radio" aria-checked={settings.learningStyle === id} className={`amount ${settings.learningStyle === id ? "on" : ""}`} onClick={() => setSettings({ learningStyle: id })}>
              <span><b>{label}</b></span>
              <small className="muted">{sub}</small>
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h3>{t.amountTitle}</h3>
        <p className="muted small">{t.amountSub}</p>
        <DailyAmountPicker />
      </section>
      <section className="card">
        <h3>{t.goalSetting}</h3>
        <div className="row gap wrap">
          {[10, 20, 30, 50, 80].map((g) => (
            <button key={g} type="button" className={`chip ${settings.dailyGoal === g ? "on" : ""}`} onClick={() => setSettings({ dailyGoal: g })}>{g}</button>
          ))}
        </div>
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
