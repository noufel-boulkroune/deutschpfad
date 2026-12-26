import { useNavigate } from "react-router";
import { lessonCardIds, type Lesson } from "../../content";
import { stepsOf } from "../../domain/journey";
import { practiceSet } from "../../domain/exercisePool";
import { itemWeight } from "../../domain/skills";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { usePractice } from "./practiceSession";

export function PracticeStep({ lesson }: { lesson: Lesson }) {
  const navigate = useNavigate();
  const completeLesson = useApp((s) => s.completeLesson);
  const reset = usePractice((s) => s.reset);
  return (
    <ExerciseRunner
      sessionKey={lesson.id}
      build={() => practiceSet(lesson, { speaking: recognitionSupported(), weight: (k) => itemWeight(useApp.getState().mistakes[k]) })}
      onFinish={(sc) => {
        const added = completeLesson(lesson.id, sc, stepsOf(lesson).length - 1, lessonCardIds(lesson).all);
        reset(lesson.id);
        navigate(`/lesson/${lesson.id}/done`, { replace: true, state: { score: sc, added } });
      }}
    />
  );
}
