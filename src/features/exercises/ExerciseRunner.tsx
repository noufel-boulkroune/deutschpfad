/**
 * Runs a queue of exercises: one at a time, wrong answers come back once at the
 * end, feedback in the bottom sheet, progress at the top. Used by lesson
 * practice and by Stunde sessions ("watch, then practise").
 */
import { useEffect, useRef, useState } from "react";
import type { QueueItem } from "../../domain/practice";
import { isFinished, score } from "../../domain/practice";
import { audio } from "../../services/audio";
import { sfx } from "../../services/audio/sfx";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { ProgressBar } from "../../shared/ui/Progress";
import { Rich } from "../../shared/ui/Rich";
import { usePractice } from "../lesson/practiceSession";
import { ExerciseView } from "./ExerciseView";
import { FeedbackSheet } from "./FeedbackSheet";
import { exerciseTags } from "../../domain/skills";
import { ExplainButton, lessonIdFromKey } from "../explain/Explain";
import type { AnswerResult } from "./types";

/**
 * `retry: false` = wrong answers don't come back (the "Can I do this?" check);
 * `mistakes: false` = answers don't go to "Exercises you missed".
 */
export function ExerciseRunner({ sessionKey, build, onFinish, retry = true, mistakes = true }: { sessionKey: string; build: () => QueueItem[]; onFinish: (score: number) => void; retry?: boolean; mistakes?: boolean }) {
  const t = useT();
  const L = useL();
  const ensure = usePractice((s) => s.ensure);
  const session = usePractice((s) => s.sessions[sessionKey]);
  const answerQ = usePractice((s) => s.answer);
  const nextQ = usePractice((s) => s.next);
  const recordExercise = useApp((s) => s.recordExercise);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const buildRef = useRef(build);
  const finishRef = useRef(onFinish);
  useEffect(() => { buildRef.current = build; finishRef.current = onFinish; });

  useEffect(() => { ensure(sessionKey, () => buildRef.current(), { retry }); }, [ensure, sessionKey, retry]);
  useEffect(() => { if (session && isFinished(session)) finishRef.current(score(session)); }, [session]);

  if (!session || isFinished(session)) return null;
  const item = session.queue[session.pos];
  const ex = item.ex;

  // Continue: stop this exercise's audio (incl. a delayed solution play) before the next one appears
  const next = () => { audio.stop(); setResult(null); nextQ(sessionKey); window.scrollTo({ top: 0 }); };

  const onAnswer = (r: AnswerResult) => {
    audio.stop(); // answered: this exercise's audio (a dialogue, a clip) ends now
    if (r.skipped) { answerQ(sessionKey, true, true); next(); return; }
    setResult(r);
    if (!(item.key in session.first)) recordExercise(item.key, r.ok, { mistake: mistakes, tags: exerciseTags(ex, lessonIdFromKey(item.key)) });
    answerQ(sessionKey, r.ok);
    (r.ok ? sfx.right : sfx.wrong)();
    if ((ex.type === "fill" || ex.type === "order") && r.solution) audio.later(250, () => void audio.play(r.solution!)); // cancelled by Continue
  };


  const comesBack = result && !result.ok && session.queue.lastIndexOf(item) > session.pos;
  // For choice/listen the right option is already highlighted above; show the solution text for the rest.
  const showSolution = result && !result.ok && ex.type !== "choice" && ex.type !== "listen" ? result.solution : undefined;

  return (
    <>
      <ProgressBar slim value={session.pos / session.queue.length} />
      <ExerciseView key={`${item.key}@${session.pos}`} ex={ex} locked={!!result} onAnswer={onAnswer} />
      {result && (
        <FeedbackSheet ok={result.ok} solution={showSolution} onContinue={next}>
          {result.note && <p className="fbnote">{result.note}</p>}
          {ex.explain && <p className="expl"><Rich text={L(ex.explain)} /></p>}
          {comesBack && <p className="muted small">{t.again}</p>}
          {!result.ok && <ExplainButton target={{ kind: "mistake", exercise: ex, given: result.given }} lessonId={lessonIdFromKey(item.key)} />}
        </FeedbackSheet>
      )}
    </>
  );
}
