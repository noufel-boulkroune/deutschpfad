import { useDeferredValue, useState } from "react";
import { getLessons, getTopics } from "../../content";
import { cardId, kindOf } from "../../domain/cards";
import { useApp } from "../../store";
import { useL, useMeaning, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { PlayButton } from "../../shared/ui/Say";

export function WordsPage() {
  const t = useT();
  const meaning = useMeaning();
  const L = useL();
  const cards = useApp((s) => s.cards);
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim().toLowerCase());
  const match = (w: { de: string; en: string; ar: string; fr?: string }) => !query || [w.de, w.en, w.ar, w.fr ?? ""].some((x) => x.toLowerCase().includes(query));
  const groups = [
    ...getLessons().map((p) => ({ key: p.lesson.id, label: `${t.lessonN} ${p.index}`, title: p.lesson.title, de: true, words: p.lesson.words.filter(match) })),
    ...getTopics().map((tp) => ({ key: tp.id, label: t.topic, title: L(tp.name), de: false, words: tp.words.filter(match) })),
  ].filter((g) => g.words.length);
  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.words} hint={t.wordsHint} />
      <label className="search">
        <Icon name="search" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} dir="auto" aria-label={t.search} />
      </label>
      {groups.length ? groups.map(({ key, label, title, de, words }) => (
        <div key={key}>
          <h3 className="wlh"><span>{label}</span> <b lang={de ? "de" : undefined} dir={de ? "ltr" : "auto"}>{title}</b></h3>
          <ul className="wlist">
            {words.map((w) => (
              <li key={w.de}>
                <PlayButton text={w.de} />
                <b lang="de" dir="ltr">{w.de}</b>
                <span>{meaning(w)}</span>
                {(cards[cardId(kindOf(w.de), w.de)]?.reps ?? 0) > 0 && <Icon name="check" className="learned" />}
              </li>
            ))}
          </ul>
        </div>
      )) : <p className="muted">—</p>}
    </>
  );
}
