import { useEffect, useLayoutEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { audio } from "../services/audio";
import { useTutorReady } from "../services/tutor";
import { useApp } from "../store";
import { dueCardIds } from "../store/selectors";
import { useT } from "../shared/i18n";
import { Icon, type IconName } from "../shared/ui/Icon";
import { Toaster } from "../shared/ui/toast";
import { Onboarding } from "./Onboarding";
import { UpdateBanner } from "./UpdateBanner";

export function Layout() {
  const t = useT();
  const { pathname } = useLocation();
  const lang = useApp((s) => s.settings.lang);
  const toggleLang = useApp((s) => s.toggleLang);
  const due = useApp((s) => dueCardIds(s).length);
  const tutorReady = useTutorReady((s) => s.ready);
  const welcomed = useApp((s) => s.settings.welcomed);
  const section = pathname.split("/")[1] || "home";
  // Focus screens: no bottom tabs, so the action bar owns the bottom of the screen.
  const inLesson = ["lesson", "practice", "review", "session"].includes(section);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  // New page / step: stop the old one's audio. A layout effect runs BEFORE the new page's own effects,
  // so it never cancels the new page's auto-play (a plain effect runs after the children's and did).
  useLayoutEffect(() => { audio.stop(); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { document.body.classList.toggle("in-lesson", inLesson); }, [inLesson]);

  type Tab = [string, string, IconName, keyof typeof t];
  const tabs: Tab[] = [
    ["home", "/", "home", "home"],
    ["course", "/course", "path", "course"],
    ["practice", "/practice", "cards", "practiceTab"],
    ...(tutorReady ? [["tutor", "/tutor", "chat", "tutor"] as Tab] : []),
    ["videos", "/videos", "video", "videos"],
    ["more", "/more", "more", "more"],
  ];
  const SECTION_TAB: Record<string, string> = { lesson: "course", class: "videos", session: "videos", review: "practice", words: "more", journey: "more", settings: "more" };
  const active = SECTION_TAB[section] ?? section;

  return (
    <>
      <button type="button" className="skip" onClick={() => document.getElementById("app")?.focus()}>{t.skipToContent}</button>
      <header>
        <div className="bar">
          <Link className="brand" to="/"><span className="logo" aria-hidden="true">D</span><span>Deutsch<b>Pfad</b></span></Link>
          <nav className="tabs" aria-label={t.mainNav}>
            {tabs.map(([key, to, icon, label]) => (
              <NavLink key={key} to={to} className={`tab ${active === key ? "on" : ""}`} aria-current={active === key ? "page" : undefined}>
                <Icon name={icon} /><span>{t[label] as string}</span>
                {key === "practice" && due > 0 && <em className="dot">{due > 99 ? "99+" : due}</em>}
              </NavLink>
            ))}
          </nav>
          <div className="tools">
            <button type="button" className="langbtn" onClick={toggleLang} aria-label={t.switchLanguage}>{lang === "ar" ? "EN" : "عربي"}</button>
            <Link to="/settings" className={`iconbtn ${section === "settings" ? "on" : ""}`} aria-label={t.settings}><Icon name="gear" /></Link>
          </div>
        </div>
      </header>
      <main id="app" tabIndex={-1}>
        <Outlet />
      </main>
      {!welcomed && <Onboarding />}
      <UpdateBanner />
      <Toaster />
    </>
  );
}
