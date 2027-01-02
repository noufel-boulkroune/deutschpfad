/** Privacy: what stays on the device, what leaves it, how to delete it. Keep it true when data flows change. */
import { Link } from "react-router";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { PageIntro } from "../../shared/ui/PageIntro";

export function PrivacyPage() {
  const t = useT();
  return (
    <>
      <BackLink to="/about" label={t.aboutTitle} />
      <PageIntro title={t.privacyTitle} hint={t.privacyHint} />
      {t.privacySections.map(([h, p]) => (
        <section className="card" key={h}>
          <h2 className="h3">{h}</h2>
          <p>{p}</p>
        </section>
      ))}
      <div className="col narrow">
        <Link className="btn" to="/me/settings">{t.settings}</Link>
        <Link className="btn ghost" to="/account">{t.account}</Link>
        <a className="link small" href="https://github.com/noufel-boulkroune/deutschpfad/issues" rel="noreferrer noopener" target="_blank">{t.privacyContact}</a>
      </div>
    </>
  );
}
