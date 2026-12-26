import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { findEntry, getLesson } from "../../content";
import { useApp } from "../../store";
import { learnedCount, lessonProgress, masteryBuckets, studiedMinutes, weakCardIds } from "../../store/selectors";
import { dayKey } from "../../domain/journey";
import { daysThisWeek, longestRun, totalMinutes, totalSpoken } from "../../domain/progress";
import { useMeaning, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { bestSkills, weakSounds } from "../../domain/skills";
import { PlayButton } from "../../shared/ui/Say";
import { estimate } from "../../store/selectors";
import { formatDay, formatDuration } from "../plan/format";
import { useLang } from "../../shared/i18n";

/** The optional plan (moved here from Home, Phase UX): finish date, or "Make a plan". */
function PlanLine() {
  const t = useT();
  const lang = useLang();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, units: st.units, packs: st.packs, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes, plan: st.plan })));
  const est = estimate(s);
  return (
    <Link className="card planline" to="/plan">
      <Icon name="chart" />
      <span>
        {s.plan && est.finish
          ? <><b>{t.planFinish(formatDay(est.finish, lang))}</b><small>{t.planSummary(s.plan.days.length, s.plan.minutes)}</small></>
          : <><b>{t.planMake}</b><small>{t.timeLeft(formatDuration(est.minutes, t))}</small></>}
      </span>
      <Icon name="arrow" className="flip go" />
    </Link>
  );
}

/** Where the learner is: card mastery, activity, weak words, missed exercises. */
export function JourneyPage() {
  const t = useT();
  const meaning = useMeaning();
  const s = useApp(useShallow((st) => ({ lessons: st.lessons, cards: st.cards, days: st.days, settings: st.settings, mistakes: st.mistakes })));
  const skills = useApp((st) => st.skills);
  const m = masteryBuckets(s);
  const total = Math.max(1, m.new + m.learning + m.known + m.mastered);
  const weak = weakCardIds(s, 15);
  // Missed exercises, grouped by lesson.
  const byLesson = new Map<string, number>();
  for (const [key, v] of Object.entries(s.mistakes)) if (v.count > 0 && getLesson(key.split("#")[0])) byLesson.set(key.split("#")[0], (byLesson.get(key.split("#")[0]) ?? 0) + v.count);
  const sounds = weakSounds(skills);
  const best = bestSkills(skills, "sound:");
  const lp = lessonProgress(s);
  const missed = [...byLesson].sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.meProgress} hint={t.journeyHint} />
      <PlanLine />
      <section className="card progressstats">
        <div className="pstats">
          <div><b>{learnedCount(s)}</b><span>{t.wordsLearned}</span></div>
          <div><b>{studiedMinutes(s)}</b><span>{t.statMinutes}</span></div>
          <div><b>{totalMinutes(s.days, "listened")}</b><span>{t.statListened}</span></div>
          <div><b>{totalSpoken(s.days)}</b><span>{t.statSpoken}</span></div>
        </div>
        {/* gentle streak (owner's decision 2026-12-26): days this week + longest run, never a broken-streak message */}
        {longestRun(s.days) > 0 && <p className="small">{t.statWeek(daysThisWeek(s.days, dayKey()))} · {t.statLongest(longestRun(s.days))}</p>}
        <p className="small">{t.statLessons(lp.finished, lp.total, lp.skipped)}</p>
        {best.length > 0 && <p className="small"><b>{t.bestSoundsTitle}:</b> {best.map((id) => t.drillSound[id as keyof typeof t.drillSound] ?? id).join(" · ")}</p>}
      </section>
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
        <p className="muted small">{t.minutesTotal(studiedMinutes(s))}</p>
      </section>

      <section className="card">
        <div className="row between">
          <h3>{t.weakWords}</h3>
          {weak.length > 0 && <Link className="btn small" to="/practice/review">{t.practiceWeak}</Link>}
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

      {sounds.length > 0 && (
        <section className="card">
          <h3>{t.weakSoundsTitle}</h3>
          <ul className="small">{sounds.map((id) => <li key={id}>{t.sound[id]}</li>)}</ul>
        </section>
      )}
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
