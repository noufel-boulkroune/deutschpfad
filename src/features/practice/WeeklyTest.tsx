/**
 * #/test — the weekly cumulative test (U3.3): ~20 questions from every lesson done (not skipped), weighted toward
 * the learner's mistakes (domain/exercisePool.ts mixedReview + domain/skills.ts). The result is saved like a
 * Stunde practice under "test:weekly" (best score, last date); answers feed the mistakes log.
 */
import { useState } from "react";
import { Link } from "react-router";
import { getLessons } from "../../content";
import { mixedReview, WEEKLY_TEST_SIZE } from "../../domain/exercisePool";
import { gapPool, noTyping } from "../../domain/session";
import { itemWeight } from "../../domain/skills";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ScoreRing } from "../../shared/ui/Progress";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "../lesson/practiceSession";

export const WEEKLY_TEST_ID = "test:weekly";
const KEY = "test:weekly";

/** Lessons really studied (done; skipped ones aren't tested — the learner said they know them). */
export function testLessons(lessons: Record<string, { done?: boolean } | undefined>) {
  return getLessons().map((p) => p.lesson).filter((l) => !!lessons[l.id]?.done && l.exercises.length > 0);
}

export function WeeklyTest() {
  const t = useT();
  const completeUnit = useApp((s) => s.completeUnit);
  const reset = usePractice((s) => s.reset);
  const [score, setScore] = useState<number | null>(null);
  const lessons = testLessons(useApp.getState().lessons);

  if (score != null) {
    return (
      <div className="donebox">
        <div className="confetti" aria-hidden="true">🎯</div>
        <h2>{t.weeklyTestDone}</h2>
        <ScoreRing value={score} label={t.score} />
        <div className="col">
          <Link className="btn big" to="/continue">{t.cont} <Icon name="arrow" className="flip" /></Link>
          <Link className="link" to="/practice">{t.practiceTitle}</Link>
        </div>
      </div>
    );
  }
  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.weeklyTest} hint={lessons.length ? t.weeklyTestHint : t.weeklyTestNone} />
      {lessons.length > 0 && (
        <ExerciseRunner
          sessionKey={KEY}
          retry={false}
          build={() => {
            const st = useApp.getState();
            const perLesson = new Map<string, number>();
            for (const [k, m] of Object.entries(st.mistakes)) if (m.count > 0) perLesson.set(k.split("#")[0], (perLesson.get(k.split("#")[0]) ?? 0) + m.count);
            return noTyping(mixedReview(lessons, { size: WEEKLY_TEST_SIZE, speaking: recognitionSupported(), weight: (k) => itemWeight(st.mistakes[k]), lessonWeight: (id) => 1 + Math.min(4, (perLesson.get(id) ?? 0) / 3) }), gapPool(lessons));
          }}
          onFinish={(sc) => { completeUnit(WEEKLY_TEST_ID, sc); reset(KEY); setScore(sc); }}
        />
      )}
    </>
  );
}
