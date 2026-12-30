/** About: who DeutschPfad is for, how it works, privacy. (A static copy is in public/about/ for search.) */
import { Link } from "react-router";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";

export function AboutPage() {
  const t = useT();
  const sections: [string, string][] = [
    [t.aboutForTitle, t.aboutFor],
    [t.aboutHowTitle, t.aboutHow],
    [t.aboutPrivacyTitle, t.aboutPrivacy],
    [t.aboutFreeTitle, t.aboutFree],
  ];
  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.aboutTitle} hint={t.aboutHint} />
      {sections.map(([h, p]) => (
        <section className="card" key={h}>
          <h2 className="h3">{h}</h2>
          <p>{p}</p>
        </section>
      ))}
      <details className="card">
          <summary>{t.pictureCredits}</summary>
          <p className="small" dir="ltr"><a href="https://github.com/microsoft/fluentui-emoji" rel="noreferrer noopener" target="_blank">Fluent Emoji</a> © Microsoft, MIT</p>
      </details>
      <div className="col narrow">
        <Link className="btn big" to="/continue">{t.cont} <Icon name="arrow" className="flip" /></Link>
        <a className="link" href={`${import.meta.env.BASE_URL}learn/`}><Icon name="doc" /> {t.aboutStudyPages}</a>
      </div>
    </>
  );
}
