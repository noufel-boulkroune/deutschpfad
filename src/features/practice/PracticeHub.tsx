/**
 * Practice whenever you like, outside the guided path: repeat words, the extra packs
 * (W vs V, du/er/ihr, introduce yourself) and the extra word topics. Every item is one block
 * of about 5 minutes; afterwards "Continue" carries on with the path.
 * Phase 6 (2026-12-29): grouped (every day · test yourself · with your AI), each card says how long it
 * takes, the review card shows how many words wait, and things the learner can't use yet are hidden
 * (voice talk without AI, "send recordings" before any recording exists).
 */
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { findEntry, getLesson, getPacks, getTopics } from "../../content";
import { packOpen } from "../../store/ready";
import { useApp } from "../../store";
import { currentListenUnit, dueCardIds, learnedCount } from "../../store/selectors";
import { useL, useLang, useT } from "../../shared/i18n";
import { dayKey } from "../../domain/journey";
import { formatDay } from "../plan/format";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { useTutorReady } from "../../services/tutor";
import { inClaude } from "../../services/claude/runtime";
import { listRecordings } from "../../services/device/recordings";
import { Tag } from "../../shared/ui/Chip";

export function PracticeHub() {
  const t = useT();
  const L = useL();
  const s = useApp(useShallow((st) => ({ cards: st.cards, lessons: st.lessons, days: st.days, settings: st.settings, mistakes: st.mistakes, packs: st.packs })));
  const due = dueCardIds(s).length;
  const listenUnit = useApp((st) => currentListenUnit(st));
  const last = useApp((st) => st.units["test:weekly"]);
  const lang = useLang();
  const met = learnedCount(s);
  const tutorReady = useTutorReady((st) => st.ready);
  const [hasRecordings, setHasRecordings] = useState(false);
  useEffect(() => { let on = true; void listRecordings().then((r) => { if (on) setHasRecordings(r.length > 0); }); return () => { on = false; }; }, []);
  const ai = tutorReady || inClaude();
  return (
    <>
      <PageIntro title={t.practiceTitle} hint={t.practiceHint} />
      <h2 className="sectionh">{t.ph.daily}</h2>
      <ul className="menu">
        <li>
          <Link to="/practice/review">
            <Icon name="cards" />
            <span><b>{t.repeatWords} {due > 0 && <Tag tone="new">{t.ph.waiting(due)}</Tag>}</b><small>{due ? t.repeatWordsDue : met ? t.repeatWordsFree : t.repeatWordsNone} · {t.minutesShort(4)}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>
        <li>
          <Link to={`/listen/${listenUnit}`}>
            <Icon name="play" />
            <span><b>{t.listenTitle}</b><small>{t.listenMenuSub} · {t.minutesShort(4)}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>
        <li>
          <Link to="/speak">
            <Icon name="mic" />
            <span><b>{t.pronTitle}</b><small>{t.pronMenuSub} · {t.minutesShort(4)}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>
        <li>
          <Link to="/handsfree">
            <Icon name="chat" />
            <span><b>{t.hfTitle}</b><small>{t.hfSub}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>
        {hasRecordings && <li>
          <Link to="/recordings">
            <Icon name="play" />
            <span><b>{t.recTitle}</b><small>{t.recMenuSub}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>}
      </ul>

      <h2 className="sectionh">{t.ph.test}</h2>
      <ul className="menu">
        <li>
          <Link to="/test">
            <Icon name="target" />
            <span><b>{t.weeklyTest}</b><small>{last?.practised ? t.weeklyTestLast(formatDay(dayKey(last.practised), lang), last.best ?? 0) : t.weeklyTestSub} · {t.minutesShort(10)}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>
      </ul>

      {ai && <>
      <h2 className="sectionh">{t.ph.ai}</h2>
      <ul className="menu">
        {inClaude() && <li>
          <Link to="/talk">
            <Icon name="chat" />
            <span><b>{t.talkTitle}</b><small>{t.talkMenuSub}</small></span>
            <Icon name="arrow" className="flip go" />
          </Link>
        </li>}
        {tutorReady && (
          <li>
            <Link to="/tutor">
              <Icon name="chat" />
              <span><b>{t.tutorTitle}</b><small>{t.tutorSub}</small></span>
              <Icon name="arrow" className="flip go" />
            </Link>
          </li>
        )}
      </ul>
      </>}

      <h2 className="sectionh">{t.packsTitle}</h2>
      <ul className="menu">
        {getPacks().map((p) => !packOpen(s, p.id) ? (
          <li key={p.id}>
            <div className="locked">
              <Icon name="lock" />
              <span><b lang="de" dir="ltr">{p.title}</b><small>{t.packLocked(getLesson(p.after)!.lesson.title)}</small></span>
            </div>
          </li>
        ) : (
          <li key={p.id}>
            <Link to={`/practice/pack/${p.id}`}>
              <Icon name={s.packs[p.id]?.done ? "check" : "target"} />
              <span><b lang="de" dir="ltr">{p.title}</b><small>{L(p.subtitle)}</small></span>
              <Icon name="arrow" className="flip go" />
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="sectionh">{t.topicsTitle}</h2>
      <p className="muted small">{t.topicsHint}</p>
      <ul className="menu topics">
        {getTopics().map((tp) => {
          const ids = tp.words.flatMap((w) => findEntry(w.de)?.id ?? []);
          const known = ids.filter((id) => (s.cards[id]?.stage ?? 0) >= 1).length;
          return (
            <li key={tp.id}>
              <Link to={`/practice/topic/${tp.id}`}>
                <Icon name="book" />
                <span><b>{L(tp.name)}</b><small>{t.topicProgress(known, ids.length)}</small></span>
                <Icon name="arrow" className="flip go" />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="center"><Link className="link" to="/words">{t.words}</Link></p>
    </>
  );
}
