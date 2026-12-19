import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { findEntry, getLesson } from "../../content";
import { useApp } from "../../store";
import { masteryBuckets, recentDays, weakCardIds } from "../../store/selectors";
import { useMeaning, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { PlayButton } from "../../shared/ui/Say";

/** Where the learner is: card mastery, activity, weak words, missed exercises. */
export function JourneyPage() {
  const t = useT();
  const meaning = useMeaning();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, cards: st.cards, days: st.days, streak: st.streak, settings: st.settings, mistakes: st.mistakes })));
  const m = masteryBuckets(s);
  const total = Math.max(1, m.new + m.learning + m.known + m.mastered);
  const days = recentDays(s, 14);
  const maxXp = Math.max(s.settings.dailyGoal, ...days.map((d) => d.xp));
  const weak = weakCardIds(s, 15);
  // Missed exercises, grouped by lesson.
  const byLesson = new Map<string, number>();
  for (const [key, v] of Object.entries(s.mistakes)) byLesson.set(key.split("#")[0], (byLesson.get(key.split("#")[0]) ?? 0) + v.count);
  const missed = [...byLesson].sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <>
      <BackLink to="/more" label={t.more} />
      <PageIntro title={t.journeyTitle} hint={t.journeyHint} />
      <section className="card">
        <h3>{t.mastery}</h3>
        <div className="mbar" role="img" aria-label={`${t.mNew} ${m.new}, ${t.mLearning} ${m.learning}, ${t.mKnown} ${m.known}, ${t.mMastered} ${m.mastered}`}>
          {(["new", "learning", "known", "mastered"] as const).map((k) => <i key={k} className={k} style={{ width: (m[k] / total) * 100 + "%" }} />)}
        </div>
        <div className="mlegend">
          <span><i className="new" />{t.mNew} <b>{m.new}</b></span>
          <span><i className="learning" />{t.mLearning} <b>{m.learning}</b></span>
          <span><i className="known" />{t.mKnown} <b>{m.known}</b></span>
          <span><i className="mastered" />{t.mMastered} <b>{m.mastered}</b></span>
        </div>
      </section>

      <section className="card">
        <h3>{t.last14}</h3>
        <div className="bars" dir="ltr">
          {days.map((d) => (
            <div key={d.day} className="barcol" title={`${d.day}: ${d.xp} XP`}>
              <i className={d.xp >= s.settings.dailyGoal ? "met" : ""} style={{ height: Math.max(3, (d.xp / maxXp) * 100) + "%" }} />
              <small>{Number(d.day.slice(8))}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="row between">
          <h3>{t.weakWords}</h3>
          {weak.length > 0 && <Link className="btn small" to="/practice">{t.practiceWeak}</Link>}
        </div>
        {weak.length ? (
          <ul className="wlist flat">
            {weak.map((id) => {
              const de = id.slice(2);
              const e = findEntry(de);
              return (
                <li key={id}>
                  <PlayButton text={de} />
                  <b lang="de" dir="ltr">{de}</b>
                  <span>{e ? meaning(e) : ""}</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="muted">{t.noWeak}</p>}
      </section>

      {missed.length > 0 && (
        <section className="card">
          <h3>{t.mistakes}</h3>
          <ul className="res">
            {missed.map(([lessonId, count]) => {
              const p = getLesson(lessonId);
              if (!p) return null;
              return (
                <li key={lessonId}>
                  <Link to={`/lesson/${lessonId}/practice`}>
                    <Icon name="x" />
                    <span><b lang="de" dir="ltr">{p.lesson.title}</b><small>× {count}</small></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
