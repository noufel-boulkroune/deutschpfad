/**
 * The account offer (Phase 2, owner decision 2026-12-28): never a wall at the start. After the
 * learner's first finished block, the finish screen shows this small card once — "Create account
 * or sign in" / "Not now". "Not now" is remembered on this device (same flag as the old start screen,
 * `dp.authGate`); signing in later is always in Me → Account.
 */
import { Link } from "react-router";
import { skipAuthGate, syncConfigured, useSync } from "../../services/sync";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

export function SaveProgressCard() {
  const t = useT();
  const signedIn = useSync((s) => !!s.email);
  const dismissed = useSync((s) => s.gateSkipped);
  if (!syncConfigured || signedIn || dismissed) return null;
  return (
    <div className="saveoffer" data-testid="save-offer">
      <Icon name="user" />
      <div>
        <p><b>{t.saveOffer.title}</b></p>
        <p className="muted small">{t.saveOffer.text}</p>
        <div className="row gap wrap">
          <Link className="btn small" to="/account">{t.saveOffer.yes}</Link>
          <button type="button" className="btn small ghost" onClick={skipAuthGate}>{t.saveOffer.no}</button>
        </div>
      </div>
    </div>
  );
}
