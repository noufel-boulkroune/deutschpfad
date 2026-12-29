/**
 * Learn tab (#/course): every Stunde in the teacher's order. Each Stunde is collapsible with a progress
 * ring in its header; the current one is open. Inside: clear actions ("I know this — skip",
 * "Practise this Stunde", the class video only when unlocked/attached) and its lessons. (Phase UX.)
 * (Phase 9: no separate "Where am I?" list on top any more — it repeated the open Stunde; finish cards still show it.)
 * Phase 5 (2026-12-29): upcoming levels (A1.2 …) are selectable and say what's coming instead of a dead padlock.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { DEFAULT_LEVEL, getLesson, getLevel, LEVELS } from "../../content";
import { hasClassMaterials, useClass } from "../../services/class";
import { useDevice } from "../../services/device";
import { useApp } from "../../store";
import { isFinished, lessonStatus } from "../../domain/lessonStatus";
import { lessonProgress, nextLesson } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { SkippedBadge, SkipUnitButton } from "../skip/SkipSheet";
import { unitLabel } from "./unitLabel";

export function CoursePage() {
  const t = useT();
  const L = useL();
  const lessons = useApp((s) => s.lessons);
  const nl = useApp((s) => nextLesson(s));
  const counts = lessonProgress({ lessons });
  const videos = useDevice((s) => s.videos);
  const cls = useClass();
  const level = getLevel(DEFAULT_LEVEL)!;
  const current = nl?.unit.id ?? level.units.find((u) => u.lessons.some((l) => !isFinished(lessons[l.id])))?.id;
  const [open, setOpen] = useState<{ at?: string; m: Record<string, boolean> }>({ m: {} });
  const manual = open.at === current ? open.m : {}; // the learner's own open/close choices last until Continue moves on
  const [soon, setSoon] = useState<string | null>(null);
  const soonH = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (soon) soonH.current?.focus(); }, [soon]);
  return (
    <>
      <div className="pageintro"><h1>{t.tabLearn}</h1></div>
      <div className="levels">
        {LEVELS.map((lv) => (
          <button key={lv.id} type="button" className={`level ${(soon ?? level.id) === lv.id ? "on" : ""} ${lv.ready ? "" : "soon"}`} aria-pressed={(soon ?? level.id) === lv.id} onClick={() => setSoon(lv.ready ? null : lv.id)}>
            {lv.id}{!lv.ready && <small>{t.comingSoon}</small>}
          </button>
        ))}
      </div>
      {soon && (
        <section className="card levelsoon" aria-live="polite">
          <h2 ref={soonH} tabIndex={-1}>{t.levelSoon.title(soon)}</h2>
          <p className="muted">{t.levelSoon.text}</p>
          <div className="row gap wrap">
            <button type="button" className="btn" onClick={() => setSoon(null)}>{t.levelSoon.back(level.id)}</button>
            <Link className="btn secondary" to="/session/x1" onClick={() => setSoon(null)}>{t.levelSoon.extra}</Link>
          </div>
        </section>
      )}
      {!soon && <>
      <p className="muted">{L(level.name)} · <b>{counts.finished}/{counts.total}</b> {t.lessonsDone}{counts.skipped > 0 && <> · {t.skippedCount(counts.skipped)}</>}</p>
      {level.units.map((u) => {
        const done = u.lessons.filter((l) => isFinished(lessons[l.id])).length;
        const isOpen = manual[u.id] ?? u.id === current;
        const hasVideo = !!videos[u.id] || hasClassMaterials(cls, u.id);
        return (
          <section className={`unit ${u.id === current ? "current" : ""}`} key={u.id}>
            <details open={isOpen} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; if (o !== isOpen) setOpen({ at: current, m: { ...manual, [u.id]: o } }); }}>
              <summary className="unit-head">
                <Ring done={done} total={u.lessons.length} />
                <span className="uname">
                  <span className="unum">{unitLabel(u, L)}</span>{u.optional && <span className="badge new">{t.optionalTag}</span>}
                  {u.number != null && <b dir="auto">{L(u.name)}</b>}
                  <small className="muted">{t.unitProgress(done, u.lessons.length)}</small>
                </span>
                <Icon name="back" className="chev" />
              </summary>
              <div className="unit-actions">
                <Link className="btn small secondary" to={`/session/${u.id}?step=practise`}><Icon name="mic" /> {t.practiseUnit}</Link>
                {hasVideo && <Link className="btn small ghost" to={`/session/${u.id}`}><Icon name="video" /> {t.classVideoLink}</Link>}
                <SkipUnitButton unitId={u.id} />
              </div>
              <ol className="lessons">
                {u.lessons.map(({ id }) => {
                  const p = getLesson(id);
                  if (!p) return null;
                  const st = lessons[id];
                  const isNext = nl?.lesson.id === id;
                  const state = lessonStatus(st);
                  return (
                    <li key={id} className={state === "skipped" ? "lrow" : undefined}>
                      <Link className={`lesson ${state} ${isNext ? "next" : ""}`} to={`/lesson/${id}`}>
                        <span className="num">{state === "done" ? <Icon name="check" /> : state === "skipped" ? <Icon name="arrow" className="flip" /> : p.index}</span>
                        <span className="lt">
                          <small className="lek">{p.label}</small>
                          <b lang="de" dir="ltr">{p.lesson.title}</b>
                          <small>{L(p.lesson.subtitle)}</small>
                        </span>
                        <span className="ls">
                          {state === "done" ? <span className="badge good">{st!.best}%</span> : isNext ? <span className="badge">{state === "doing" ? t.inProgress : t.start}</span> : null}
                        </span>
                      </Link>
                      {state === "skipped" && <SkippedBadge lessonId={id} />}
                    </li>
                  );
                })}
              </ol>
            </details>
          </section>
        );
      })}
      </>}
    </>
  );
}

/** Small progress ring: lessons finished (done or skipped) out of the Stunde's lessons. */
function Ring({ done, total }: { done: number; total: number }) {
  const r = 15, c = 2 * Math.PI * r, share = total ? done / total : 0;
  return (
    <svg className={`ring ${share >= 1 ? "full" : ""}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} className="track" />
      <circle cx="18" cy="18" r={r} className="fill" strokeDasharray={`${c * share} ${c}`} transform="rotate(-90 18 18)" />
      {share >= 1 ? <path d="M12 18.5l4 4 8-9" className="tick" /> : <text x="18" y="22.5" textAnchor="middle">{done}</text>}
    </svg>
  );
}
