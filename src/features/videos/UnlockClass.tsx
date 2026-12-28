/**
 * The class code form (Me → Class, each Stunde, the teacher's notes). Phone-friendly: no auto-capital,
 * no autocorrect; "Unlocking…" while the 1.3 MB file loads and the key is derived; a clear message per
 * failure (wrong code / file couldn't load / browser too old). The code is kept on this device only.
 */
import { useState } from "react";
import { unlockClass, useClass, type UnlockResult } from "../../services/class";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

export function UnlockClass({ title }: { title?: string }) {
  const t = useT();
  const setClassCode = useApp((s) => s.setClassCode);
  const stale = useClass((s) => s.stale);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Extract<UnlockResult, { ok: false }>["reason"] | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setErr(null);
    const r = await unlockClass(code);
    setBusy(false);
    if (r.ok) setClassCode(r.code);
    else setErr(r.reason);
  };
  return (
    <section className="card lockbox">
      <Icon name="lock" />
      <p><b>{title ?? t.locked}</b></p>
      {stale && <p className="unlock-stale small">{t.classStale}</p>}
      <p className="muted small">{t.lockedHow}</p>
      <form className="addlink unlockform" onSubmit={(e) => void submit(e)}>
        <input name="classcode" value={code} onChange={(e) => { setCode(e.target.value); setErr(null); }} placeholder={t.enterCode} aria-label={t.enterCode}
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="text" enterKeyHint="go" dir="ltr" />
        <button type="submit" className="btn small" disabled={busy || !code.trim()} aria-busy={busy}>{busy ? t.unlocking : t.unlock}</button>
      </form>
      {err && <p className="badtext small unlock-error" data-reason={err} role="alert">{err === "wrong" ? t.wrongCode : err === "missing" ? t.classFileMissing : t.classNoCrypto}</p>}
    </section>
  );
}
