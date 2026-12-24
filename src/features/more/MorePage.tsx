import { useState } from "react";
import { Link } from "react-router";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon, type IconName } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";

const RESOURCES = [
  { url: "https://www.lernlaterne.de/fr/allemand/histoires-a1", title: "resLL", desc: "resLLd" },
  { url: "https://learngerman.dw.com/en/nicos-weg/c-36519789", title: "resDW", desc: "resDWd" },
  { url: "https://www.youtube.com/@EasyGerman", title: "resEG", desc: "resEGd" },
] as const;

export function MorePage() {
  const t = useT();
  const links = useApp((s) => s.links);
  const addLink = useApp((s) => s.addLink);
  const removeLink = useApp((s) => s.removeLink);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const menu: [string, IconName, string, string][] = [
    ["/words", "book", t.words, t.wordsMenuSub],
    ["/journey", "chart", t.journeyTitle, t.journeyMenuSub],
    ["/settings", "gear", t.settings, t.settingsMenuSub],
    ["/settings/ai", "chat", t.aiSetupTitle, t.aiSetupMenuSub],
    ["/about", "info", t.aboutTitle, t.aboutMenuSub],
    // Owner tools: dev server and the private build only.
    ...(import.meta.env.DEV || import.meta.env.VITE_QA === "1" ? [["/dev/audio-check", "play", t.qa.title, t.qa.hint] as [string, IconName, string, string]] : []),
  ];
  return (
    <>
      <PageIntro title={t.more} hint={t.moreHint} />
      <ul className="menu">
        {menu.map(([to, icon, label, sub]) => (
          <li key={to}><Link to={to}><Icon name={icon} /><span><b>{label}</b><small>{sub}</small></span><Icon name="arrow" className="flip go" /></Link></li>
        ))}
      </ul>
      <section className="card">
        <h3>{t.resources}</h3>
        <ul className="res">
          {RESOURCES.map((r) => (
            <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer"><Icon name="link" /><span><b>{t[r.title]}</b><small>{t[r.desc]}</small></span></a></li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h3>{t.myLinks}</h3>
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
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.linkTitle} required dir="auto" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder={t.linkUrl} required dir="ltr" />
          <button className="btn small">{t.add}</button>
        </form>
      </section>
    </>
  );
}
