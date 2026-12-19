import { useState } from "react";
import { unlockClass } from "../../services/class";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

export function UnlockClass() {
  const t = useT();
  const setClassCode = useApp((s) => s.setClassCode);
  const [code, setCode] = useState("");
  const [err, setErr] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await unlockClass(code);
    setErr(!ok);
    if (ok) setClassCode(code.trim());
  };
  return (
    <section className="card lockbox">
      <Icon name="lock" />
      <p><b>{t.locked}</b></p>
      <p className="muted small">{t.lockedHow}</p>
      <form className="addlink" onSubmit={(e) => void submit(e)}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t.enterCode} autoComplete="off" dir="ltr" aria-label={t.enterCode} />
        <button className="btn small">{t.unlock}</button>
      </form>
      {err && <p className="badtext small">{t.wrongCode}</p>}
    </section>
  );
}
