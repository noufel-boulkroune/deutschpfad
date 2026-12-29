/**
 * #/me — the learner's own place: who you are, where your progress is kept (account or this device),
 * then progress, words, class, settings, AI tutor, resources and about. Replaces the old "More" grab-bag
 * and the header gear (Phase UX, 2026-12-27).
 */
import { useRef, useState } from "react";
import { Link } from "react-router";
import { useDevice } from "../../services/device";
import { signOut, syncConfigured, useSync } from "../../services/sync";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon, type IconName } from "../../shared/ui/Icon";
import { toast } from "../../shared/ui/toast";
import { useBackup } from "../settings/backup";

const RESOURCES = [
  { url: "https://www.lernlaterne.de/fr/allemand/histoires-a1", title: "resLL", desc: "resLLd" },
  { url: "https://learngerman.dw.com/en/nicos-weg/c-36519789", title: "resDW", desc: "resDWd" },
  { url: "https://www.youtube.com/@EasyGerman", title: "resEG", desc: "resEGd" },
] as const;

export function MePage() {
  const t = useT();
  const name = useDevice((s) => s.intro?.name?.trim() ?? "");
  const email = useSync((s) => s.email);
  const shown = name || t.meGuest;
  const menu: [string, IconName, string, string][] = [
    ["/me/progress", "chart", t.meProgress, t.meProgressSub],
    ["/words", "book", t.meWords, t.meWordsSub],
    ["/me/class", "video", t.meClass, t.meClassSub],
    ["/me/settings", "gear", t.settings, t.meSettingsSub],
    ["/me/ai", "chat", t.aiSetupTitle, t.aiSetupMenuSub],
    ["/about", "info", t.aboutTitle, t.aboutMenuSub],
    // Owner tools: dev server and the private build only.
    ...(import.meta.env.DEV || import.meta.env.VITE_QA === "1" ? [["/dev/audio-check", "play", t.qa.title, t.qa.hint] as [string, IconName, string, string], ["/dev/design", "star", t.design.title, t.design.hint] as [string, IconName, string, string]] : []),
  ];
  return (
    <>
      <div className="mehead">
        <span className="avatar" aria-hidden="true">{name ? name[0].toUpperCase() : <Icon name="user" />}</span>
        <div>
          <h1 dir="auto">{shown}</h1>
          {email && <p className="muted small"><bdi dir="ltr">{email}</bdi></p>}
        </div>
      </div>
      <AccountCard />
      <ul className="menu">
        {menu.map(([to, icon, label, sub]) => (
          <li key={to}><Link to={to}><Icon name={icon} /><span><b>{label}</b><small>{sub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
        ))}
      </ul>
      <Resources />
    </>
  );
}

/** Always visible: with accounts → sign in / status / sign out; without → "saved on this device" + Export / Import. */
export function AccountCard() {
  const t = useT();
  const { email, status } = useSync();
  const { doExport, doImport } = useBackup();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!syncConfigured) {
    return (
      <section className="card accountcard" data-account="local">
        <h2 className="h3"><Icon name="check" /> {t.localSaved}</h2>
        <p className="muted small">{t.localSavedSub}</p>
        <div className="row gap wrap">
          <button type="button" className="btn ghost small" onClick={doExport}>{t.exportBtn}</button>
          <button type="button" className="btn ghost small" onClick={() => fileRef.current?.click()}>{t.importBtn}</button>
          <input ref={fileRef} type="file" accept="application/json" hidden tabIndex={-1} onChange={(e) => void doImport(e.target.files?.[0])} />
        </div>
      </section>
    );
  }
  if (!email) {
    return (
      <section className="card accountcard" data-account="signed-out">
        <h2 className="h3">{t.account}</h2>
        <p className="muted small">{t.accountCardSub}</p>
        <Link className="btn" to="/account">{t.accountCta}</Link>
      </section>
    );
  }
  return (
    <section className="card accountcard" data-account="signed-in">
      <h2 className="h3">{t.account}</h2>
      <p className="small syncstate" aria-live="polite"><Icon name={status === "error" || status === "offline" ? "info" : "check"} /> {t.syncState[status]}</p>
      <div className="row gap wrap">
        <Link className="btn ghost small" to="/account">{t.accountManage}</Link>
        <button type="button" className="btn ghost small" onClick={() => void signOut().then(() => toast(t.signOutNote))}>{t.signOut}</button>
      </div>
    </section>
  );
}

function Resources() {
  const t = useT();
  return (
    <section className="card">
      <h2 className="h3">{t.resources}</h2>
      <ul className="res">
        {RESOURCES.map((r) => (
          <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer"><Icon name="link" /><span><b>{t[r.title]}</b><small>{t[r.desc]}</small></span></a></li>
        ))}
      </ul>
    </section>
  );
}

/** The learner's own class links (device only, synced with the account when signed in). */
export function MyLinks() {
  const t = useT();
  const links = useApp((s) => s.links);
  const addLink = useApp((s) => s.addLink);
  const removeLink = useApp((s) => s.removeLink);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  return (
    <section className="card">
      <h2 className="h3">{t.myLinks}</h2>
      <p className="muted small">{t.myLinksSub}</p>
      <ul className="res mine">
        {links.length ? links.map((k, i) => (
          <li key={i}>
            <a href={/^https?:\/\//.test(k.url) ? k.url : "#"} target="_blank" rel="noopener noreferrer"><Icon name="link" /><span><b>{k.title}</b><small dir="ltr">{k.url.replace(/^https?:\/\//, "").slice(0, 48)}</small></span></a>
            <button type="button" className="iconbtn sm" aria-label={t.remove} onClick={() => removeLink(i)}><Icon name="trash" /></button>
          </li>
        )) : <li className="muted small">{t.noLinks}</li>}
      </ul>
      <form className="addlink" onSubmit={(e) => { e.preventDefault(); addLink(title.trim(), url.trim()); setTitle(""); setUrl(""); }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.linkTitle} aria-label={t.linkTitle} required dir="auto" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder={t.linkUrl} aria-label={t.linkUrl} required dir="ltr" />
        <button className="btn small">{t.add}</button>
      </form>
    </section>
  );
}
