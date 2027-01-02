/**
 * #/account — optional account + progress sync (U6.2). Sign up / sign in with e-mail + password,
 * an optional magic link, password reset, sign out, "Continue without an account". The first sign-in
 * on a device uploads and merges the local progress (services/sync). Off when the build has no Supabase.
 */
import { useState } from "react";
import { Link } from "react-router";
import { deleteAccount, sendMagicLink, sendPasswordReset, setNewPassword, signIn, signOut, signUp, skipAuthGate, syncConfigured, syncNow, useSync } from "../../services/sync";
import { SupaError, type SupaErrorCode } from "../../services/sync/supabase";
import { useLang, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";

export function AccountPage() {
  const t = useT();
  const sync = useSync();
  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.account} hint={t.accountHint} />
      {!syncConfigured ? <p className="muted">{t.accountOff}</p>
        : sync.recovery ? <NewPassword />
        : sync.email ? <SignedIn />
        : <SignInForm />}
      {syncConfigured && <p className="muted small">{t.accountPrivacy} <Link className="link" to="/privacy">{t.privacyTitle}</Link></p>}
    </>
  );
}

/** Runs an auth action; resolves with its result, or undefined after showing the error. */
function useAuthAction() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<SupaErrorCode | null>(null);
  async function run<T>(f: () => Promise<T>): Promise<T | undefined> {
    setBusy(true); setErr(null);
    try { return await f(); } catch (e) { setErr(e instanceof SupaError ? e.code : "other"); return undefined; } finally { setBusy(false); }
  }
  return { busy, run, errText: err ? t.authErr[err] : null };
}

export function SignInForm({ onContinueWithout }: { onContinueWithout?: () => void } = {}) {
  const t = useT();
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const { busy, run, errText } = useAuthAction();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNote(null);
    if (mode === "reset") { if (await run(() => sendPasswordReset(email).then(() => true))) setNote(t.linkSent); return; }
    if (mode === "up") { if (await run(() => signUp(email, password)) === true) setNote(t.checkEmail); return; }
    await run(() => signIn(email, password));
  };
  return (
    <section className="card authcard">
      <div className="row gap" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "in"} className={`chip ${mode === "in" ? "on" : ""}`} onClick={() => setMode("in")}>{t.signIn}</button>
        <button type="button" role="tab" aria-selected={mode === "up"} className={`chip ${mode === "up" ? "on" : ""}`} onClick={() => setMode("up")}>{t.signUp}</button>
      </div>
      <form className="form" onSubmit={(e) => void submit(e)}>
        <label>{t.emailLabel}<input type="email" required autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== "reset" && (
          <label>{t.passwordLabel}<input type="password" required minLength={6} autoComplete={mode === "up" ? "new-password" : "current-password"} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === "up" && <small className="muted">{t.passwordHint}</small>}
          </label>
        )}
        {errText && <p className="autherr" role="alert">{errText}</p>}
        {note && <p className="authnote" role="status">{note}</p>}
        <button type="submit" className="btn big" disabled={busy}>{mode === "in" ? t.signIn : mode === "up" ? t.signUp : t.sendReset}</button>
      </form>
      <div className="col authlinks">
        {mode === "in" && <button type="button" className="link" onClick={() => setMode("reset")}>{t.forgotPassword}</button>}
        {mode !== "reset" && <button type="button" className="link" disabled={busy || !email} onClick={() => void run(() => sendMagicLink(email).then(() => true)).then((ok) => { if (ok) setNote(t.linkSent); })}>{t.magicLink}</button>}
        {onContinueWithout ? null : <Link className="link" to="/" onClick={skipAuthGate}>{t.continueWithout}</Link>}
      </div>
    </section>
  );
}

function SignedIn() {
  const t = useT();
  const lang = useLang();
  const { email, status, lastSync, switched, error, role } = useSync();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useAuthAction();
  return (
    <section className="card authcard">
      <p><Icon name="check" /> <b>{t.signedInAs("")}<bdi dir="ltr">{email}</bdi></b></p>
      {role !== "user" && <p className="small muted">{t.roleName[role]}</p>}
      <p className="small syncstate" aria-live="polite">{t.syncState[status]}{lastSync && status === "synced" ? ` · ${t.lastSynced(new Date(lastSync).toLocaleTimeString(lang === "ar" ? "ar" : "en", { hour: "2-digit", minute: "2-digit" }))}` : ""}</p>
      {switched && <p className="small authnote">{t.accountSwitched}</p>}
      {error === "newer" && <p className="small autherr" role="alert">{t.syncNewer}</p>}
      {error && error !== "newer" && status === "error" && <p className="small autherr" role="alert">{t.authErr[error]}</p>}
      <p className="small muted">{t.autoSync}</p>
      {(status === "error" || status === "offline") && <button type="button" className="link small" onClick={() => void syncNow()}>{t.syncRetry}</button>}
      <div className="row gap wrap">
        <button type="button" className="btn small ghost" onClick={() => void signOut().then(() => toast(t.signOutNote))}>{t.signOut}</button>
      </div>
      <button type="button" className="link small" onClick={() => void signOut({ removeLocal: true })}>{t.signOutRemove}</button>
      {!confirmDelete ? <button type="button" className="link small" onClick={() => setConfirmDelete(true)}>{t.deleteAccount}</button> : (
        <div className="col">
          <p className="small autherr">{t.deleteAccountWarn}</p>
          {del.errText && <p className="small autherr" role="alert">{del.errText}</p>}
          <div className="row gap wrap">
            <button type="button" className="btn small" disabled={del.busy} onClick={() => void del.run(() => deleteAccount().then(() => true)).then((ok) => { if (ok) toast(t.accountDeleted); })}>{t.deleteAccountYes}</button>
            <button type="button" className="btn small ghost" onClick={() => setConfirmDelete(false)}>{t.cancel}</button>
          </div>
        </div>
      )}
    </section>
  );
}

function NewPassword() {
  const t = useT();
  const [password, setPassword] = useState("");
  const { busy, run, errText } = useAuthAction();
  return (
    <section className="card authcard">
      <form className="form" onSubmit={(e) => { e.preventDefault(); void run(() => setNewPassword(password).then(() => true)).then((ok) => { if (ok) toast(t.passwordSaved); }); }}>
        <label>{t.newPassword}<input type="password" required minLength={6} autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} /><small className="muted">{t.passwordHint}</small></label>
        {errText && <p className="autherr" role="alert">{errText}</p>}
        <button type="submit" className="btn big" disabled={busy}>{t.savePassword}</button>
      </form>
    </section>
  );
}
