/**
 * The start screen (owner's request 2026-12-26): when accounts are configured, the site opens on
 * sign in / create account — with "Continue without an account" (the site stays free and usable
 * without one; the choice is remembered on this device). Hidden once signed in or skipped.
 */
import { skipAuthGate } from "../../services/sync";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { SignInForm } from "./AccountPage";

export function AuthGate() {
  const t = useT();
  const lang = useApp((s) => s.settings.lang);
  const setSettings = useApp((s) => s.setSettings);
  return (
    <div className="authgate">
      <div className="authgate-in">
        <div className="brand big" aria-hidden="true"><span className="logo">D</span><span>Deutsch<b>Pfad</b></span></div>
        <h1>{t.gateTitle}</h1>
        <p className="muted">{t.gateHint}</p>
        <div className="langpick row gap" role="radiogroup" aria-label={t.chooseLang}>
          <button type="button" role="radio" aria-checked={lang === "en"} className={`chip ${lang === "en" ? "on" : ""}`} onClick={() => setSettings({ lang: "en" })}>English</button>
          <button type="button" role="radio" aria-checked={lang === "ar"} className={`chip ${lang === "ar" ? "on" : ""}`} onClick={() => setSettings({ lang: "ar" })}>العربية</button>
        </div>
        <SignInForm onContinueWithout={skipAuthGate} />
        <button type="button" className="btn big ghost gate-skip" onClick={skipAuthGate}>{t.continueWithout}</button>
        <p className="muted small">{t.accountPrivacy}</p>
      </div>
    </div>
  );
}
