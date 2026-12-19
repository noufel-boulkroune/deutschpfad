import { useNavigate } from "react-router";
import type { Lesson } from "../../content";
import { stepsOf } from "../../domain/journey";
import { buildQueue } from "../../domain/practice";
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
      build={() => buildQueue(lesson, { speaking: recognitionSupported() })}
      onFinish={(sc) => {
        const added = completeLesson(lesson.id, sc, stepsOf(lesson).length - 1, { words: lesson.words.map((w) => w.de), phrases: lesson.phrases.map((p) => p.de) });
        reset(lesson.id);
        navigate(`/lesson/${lesson.id}/done`, { replace: true, state: { score: sc, added } });
      }}
    />
  );
}
