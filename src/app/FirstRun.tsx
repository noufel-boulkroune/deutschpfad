/**
 * First visit (Phase 2, 2026-12-28): a full-screen flow, one question per screen, no pop-ups.
 *   1. Welcome — picking the language IS the start button (no separate language step).
 *   2. "How much German do you know?" — Nothing yet → first lesson (Stunde 0) ·
 *      A few words → placement test (#/placement) · In an A1 class → pick the Stunde.
 *   3. (class only) Pick the Stunde: everything before it is skipped (undoable).
 * The account is offered later, after the first finished block (features/account/SaveProgressCard).
 * Goal / plan are optional and live in Me; nothing here blocks studying.
 */
import type { Lang } from "../store/types";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { getLevel } from "../content";
import { lessonsBefore } from "../domain/lessonStatus";
import { unitLabel } from "../features/course/unitLabel";
import { syncConfigured } from "../services/sync";
import { useApp } from "../store";
import { useL, useT } from "../shared/i18n";
import { Icon, type IconName } from "../shared/ui/Icon";
import { ProgressBar } from "../shared/ui/Progress";

type Screen = "welcome" | "level" | "class";

function Choice({ icon, title, sub, onClick }: { icon: IconName; title: string; sub: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" className="choice" onClick={onClick}>
        <Icon name={icon} className="choice-ic" />
        <span className="lr-text"><b>{title}</b><small>{sub}</small></span>
        <Icon name="arrow" className="lr-go flip" />
      </button>
    </li>
  );
}

export function FirstRun() {
  const t = useT();
  const L = useL();
  const navigate = useNavigate();
  const welcome = useApp((s) => s.welcome);
  const skipLessons = useApp((s) => s.skipLessons);
  const [screen, setScreen] = useState<Screen>("welcome");
  const units = getLevel()!.units;
  // A shared link (#/lesson/…, #/class/…) opened on a first visit: go there once the learner has chosen.
  const [deepLink] = useState(() => { const h = window.location.hash.replace(/^#/, ""); return h && h !== "/" && !h.startsWith("/continue") ? h : null; });
  const heading = useRef<HTMLHeadingElement>(null);
  // A new screen: move focus to its heading (the tapped button is gone), so screen readers announce it.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus(); }, [screen]);
  const classUnits = units.filter((u) => !u.optional && (u.number != null || u.id === "rev"));

  // welcome(): the first-visit choices don't count as a settings change (a synced account's settings still win).
  const finish = (to: string) => { welcome(); navigate(to); };
  const pickLang = (lang: Lang) => { welcome({ lang }, false); setScreen("level"); };
  const startAt = (unitId: string) => {
    const ids = lessonsBefore(units, unitId);
    if (ids.length) skipLessons(ids);
    finish(deepLink ?? "/continue");
  };
  const share = screen === "level" ? 0.5 : 0.75;

  return (
    <div className="firstrun" role="main">
      <div className="fr-top">
        {screen !== "welcome"
          ? <button type="button" className="backbtn" onClick={() => setScreen(screen === "class" ? "level" : "welcome")}><Icon name="back" className="flip" /> {t.fr.back}</button>
          : <span />}
        {screen !== "welcome" && <div className="fr-progress"><ProgressBar value={share} slim label={t.fr.step(screen === "level" ? 1 : 2, 2)} /></div>}
      </div>

      {screen === "welcome" && (
        <section className="fr-screen fr-welcome">
          <div className="fr-logo" aria-hidden="true"><span className="logo">D</span></div>
          <h1 ref={heading} tabIndex={-1}>{t.fr.headline}</h1>
          <p className="muted">{t.fr.sub}</p>
          <p className="fr-sample" lang="de" dir="ltr" aria-hidden="true">Hallo! · Guten Morgen! · Danke!</p>
          <div className="fr-actions">
            <button type="button" className="btn big" lang="en" dir="ltr" onClick={() => pickLang("en")}>{t.fr.startEn} <Icon name="arrow" /></button>
            <button type="button" className="btn big secondary" lang="fr" dir="ltr" onClick={() => pickLang("fr")}>{t.fr.startFr} <Icon name="arrow" /></button>
            <button type="button" className="btn big secondary" lang="ar" dir="rtl" onClick={() => pickLang("ar")}>{t.fr.startAr} <Icon name="arrow" className="ic-rtl" /></button>
            {syncConfigured && <button type="button" className="link" onClick={() => finish("/account")}>{t.fr.haveAccount}</button>}
          </div>
        </section>
      )}

      {screen === "level" && (
        <section className="fr-screen">
          <h1 ref={heading} tabIndex={-1}>{t.fr.levelTitle}</h1>
          <p className="muted">{t.fr.levelHint}</p>
          <ul className="choices">
            <Choice icon="play" title={t.fr.nothing} sub={t.fr.nothingSub} onClick={() => finish(deepLink ?? "/continue")} />
            <Choice icon="target" title={t.fr.some} sub={t.fr.someSub} onClick={() => finish("/placement")} />
            <Choice icon="video" title={t.fr.inClass} sub={t.fr.inClassSub} onClick={() => setScreen("class")} />
          </ul>
        </section>
      )}

      {screen === "class" && (
        <section className="fr-screen">
          <h1 ref={heading} tabIndex={-1}>{t.fr.pickTitle}</h1>
          <p className="muted">{t.fr.pickHint}</p>
          <ul className="choices compact">
            {classUnits.map((u) => (
              <li key={u.id}>
                <button type="button" className="choice" onClick={() => startAt(u.id)}>
                  <span className="unum">{unitLabel(u, L)}</span>
                  <span className="lr-text"><b dir="auto">{L(u.name)}</b></span>
                  <Icon name="arrow" className="lr-go flip" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
