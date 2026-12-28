/**
 * #/placement — "A few words" on the first visit (Phase 2, 2026-12-28).
 * Goes Stunde by Stunde in class order (the quick check: 2 questions per lesson, no speaking).
 * A passed Stunde (≥ 80 %) is marked done with that score and the next one starts by itself;
 * the first Stunde that isn't passed is where the learner starts. "Stop here" ends it any time.
 * Not counted as mistakes, no retries. Everything stays undoable in Learn.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { getLesson, getLevel } from "../../content";
import { buildQuickCheck, checkPassed } from "../../domain/check";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ActionBar } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";
import { unitLabel } from "../course/unitLabel";

/** The Stunden a placement test walks through: class order, no optional sections, only lessons that exist. */
export function placementUnits() {
  return getLevel()!.units
    .filter((u) => !u.optional && (u.number != null || u.id === "rev"))
    .map((u) => ({ unit: u, ids: u.lessons.map((l) => l.id).filter((id) => !!getLesson(id)) }))
    .filter((x) => x.ids.length > 0);
}

export function PlacementPage() {
  const t = useT();
  const L = useL();
  const passQuickCheck = useApp((s) => s.passQuickCheck);
  const reset = usePractice((s) => s.reset);
  // A fresh test every time the page opens (an unfinished old one is dropped).
  const [units] = useState(() => { const u = placementUnits(); for (const x of u) usePractice.getState().reset(`placement:${x.unit.id}`); return u; });
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<null | { passed: number }>(null);
  const key = (i: number) => `placement:${units[i]?.unit.id}`;
  // Next Stunde or the result: focus its heading, so screen readers announce what changed.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (index > 0 || done) heading.current?.focus(); }, [index, done]);

  if (done) {
    const start = units[done.passed];
    return (
      <>
        <section className="card checkres" data-testid="placement-result">
          <div className="confetti" aria-hidden="true">{start ? "🧭" : "🎉"}</div>
          <h1 ref={heading} tabIndex={-1}>{start ? t.pl.resultTitle(unitLabel(start.unit, L)) : t.pl.allTitle}</h1>
          {start && start.unit.number != null && <p dir="auto"><b>{L(start.unit.name)}</b></p>}
          <p className="muted">{start ? t.pl.resultText(done.passed) : t.pl.allText}</p>
        </section>
        <ActionBar>
          <Link className="btn big" data-primary to="/continue">{t.pl.start} <Icon name="arrow" className="flip" /></Link>
        </ActionBar>
      </>
    );
  }

  const cur = units[index];
  const stop = () => { reset(key(index)); setDone({ passed: index }); };
  return (
    <>
      <PageIntro title={t.pl.title} hint={t.pl.hint} />
      <div className="placement-head">
        <h2 className="small" ref={heading} tabIndex={-1}>{t.pl.unitOf(index + 1, units.length)} · <span dir="auto">{unitLabel(cur.unit, L)}</span></h2>
      </div>
      <ExerciseRunner
        key={cur.unit.id}
        sessionKey={key(index)}
        retry={false}
        mistakes={false}
        build={() => buildQuickCheck(cur.ids.map((id) => getLesson(id)!.lesson))}
        onFinish={(score) => {
          reset(key(index));
          if (!checkPassed(score)) { setDone({ passed: index }); return; }
          passQuickCheck(cur.ids, score);
          if (index + 1 >= units.length) setDone({ passed: units.length });
          else setIndex(index + 1);
        }}
      />
      <p className="center"><button type="button" className="link" onClick={stop}>{t.pl.stop}</button></p>
    </>
  );
}
