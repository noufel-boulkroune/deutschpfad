import { useNavigate } from "react-router";
import { lessonCardIds, type Lesson } from "../../content";
import { stepsOf } from "../../domain/journey";
import { buildQueue } from "../../domain/practice";
import { shortSession } from "../../domain/session";
import { itemWeight } from "../../domain/skills";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { unitCompletedBy } from "../../store/selectors";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "./practiceSession";

export function PracticeStep({ lesson }: { lesson: Lesson }) {
  const navigate = useNavigate();
  const completeLesson = useApp((s) => s.completeLesson);
  const reset = usePractice((s) => s.reset);
  return (
    <ExerciseRunner
      sessionKey={lesson.id}
      build={() => shortSession(lesson, buildQueue(lesson, { speaking: recognitionSupported() }), { speaking: recognitionSupported(), weight: (k) => itemWeight(useApp.getState().mistakes[k]) })}
      onFinish={(sc) => {
        // the Stunde celebrates once: only when this lesson is the one that finishes it
        const before = unitCompletedBy(useApp.getState(), lesson.id);
        const added = completeLesson(lesson.id, sc, stepsOf(lesson).length - 1, lessonCardIds(lesson).all);
        const after = unitCompletedBy(useApp.getState(), lesson.id);
        reset(lesson.id);
        navigate(`/lesson/${lesson.id}/done`, { replace: true, state: { score: sc, added, unitDone: !before && after ? after : null } });
      }}
    />
  );
}
