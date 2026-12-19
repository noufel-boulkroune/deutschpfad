import type { ReactNode } from "react";
import type { Exercise } from "../../content/types";

export interface AnswerResult {
  ok: boolean;
  /** Extra note shown with a correct answer (spelling, capitals…). */
  note?: ReactNode;
  /** The correct answer, shown when wrong. Also played as audio. */
  solution?: string;
  /** What the learner gave (for the tutor). */
  given?: string;
  /** Learner skipped (e.g. "I can't speak now"). Not scored. */
  skipped?: boolean;
}

export interface ExerciseProps<E extends Exercise = Exercise> {
  ex: E;
  /** True after answering: inputs are frozen. */
  locked: boolean;
  onAnswer: (r: AnswerResult) => void;
}
