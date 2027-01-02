/** Two-step login (authenticator app): the code prompt after signing in, and setting it up / turning it off. */
import { useState } from "react";
import { signOut, startTwoStep, stopTwoStep, useSync, verifyCode } from "../../services/sync";
import type { Enrolment } from "../../services/sync/supabase";
import { useT } from "../../shared/i18n";
import { useAuthAction } from "./useAuthAction";

function CodeForm({ factorId }: { factorId: string }) {
  const t = useT();
  const [code, setCode] = useState("");
  const { busy, run, err, errText } = useAuthAction();
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void run(() => verifyCode(factorId, code)); }}>
      <label>{t.twoStepCode}<input type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9 ]{6,7}" maxLength={7} dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} /></label>
      {err && <p className="autherr" role="alert">{err === "invalid" ? t.twoStepWrong : errText}</p>}
      <button type="submit" className="btn big" disabled={busy}>{t.twoStepConfirm}</button>
    </form>
  );
}

export function EnterCode({ factorId }: { factorId: string }) {
  const t = useT();
  return (
    <section className="card authcard">
      <h2>{t.twoStep}</h2>
      <p>{t.twoStepAsk}</p>
      <CodeForm factorId={factorId} />
      <button type="button" className="link small" onClick={() => void signOut()}>{t.signOut}</button>
    </section>
  );
}

/** On the signed-in account card: admins (or anyone who already has it). */
export function TwoStep() {
  const t = useT();
  const factor = useSync((s) => s.factor);
  const [setup, setSetup] = useState<Enrolment | null>(null);
  const { busy, run, errText } = useAuthAction();
  return (
    <div className="col">
      <b>{t.twoStep}</b>
      {factor ? (
        <>
          <p className="small">{t.twoStepOn}</p>
          <button type="button" className="link small" disabled={busy} onClick={() => void run(() => stopTwoStep(factor)).then(() => setSetup(null))}>{t.twoStepStop}</button>
        </>
      ) : !setup ? (
        <>
          <p className="small muted">{t.twoStepSub}</p>
          <button type="button" className="btn small" disabled={busy} onClick={() => void run(startTwoStep).then((r) => setSetup(r ?? null))}>{t.twoStepStart}</button>
        </>
      ) : (
        <>
          <p className="small">{t.twoStepScan}</p>
          <img src={setup.qr} alt="" width={200} height={200} className="qr" />
          <p className="small muted">{t.twoStepSecret} <bdi dir="ltr" className="secret">{setup.secret}</bdi></p>
          <a className="link small" href={setup.uri}>{t.twoStepOpen}</a>
          <CodeForm factorId={setup.id} />
        </>
      )}
      {errText && <p className="small autherr" role="alert">{errText}</p>}
    </div>
  );
}
