import type { Exercise } from "../../content/types";
import { useL, useT } from "../../shared/i18n";
import { Rich } from "../../shared/ui/Rich";
import { Choice } from "./Choice";
import { Fill } from "./Fill";
import { Match } from "./Match";
import { Order } from "./Order";
import { Conjugate, Dialogue, Dictation, Mistake, Pairs, Picture, Sort, Write } from "./NewTypes";
import { Speak } from "./Speak";
import type { AnswerResult } from "./types";

/** Renders any exercise: instruction, prompt, then the type-specific body. */
export function ExerciseView({ ex, locked, onAnswer }: { ex: Exercise; locked: boolean; onAnswer: (r: AnswerResult) => void }) {
  const t = useT();
  const L = useL();
  const prompt = "prompt" in ex ? L(ex.prompt) : "";
  return (
    <div className="exercise" data-type={ex.type}>
      <div className="instr">{t.instr[ex.type]}</div>
      {prompt && <div className="prompt" dir="auto"><Rich text={prompt} /></div>}
      {ex.translation && <div className={ex.type === "order" ? "translation" : "muted small"} dir="auto">{L(ex.translation)}</div>}
      {ex.type === "choice" || ex.type === "listen" ? <Choice ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "fill" ? <Fill ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "order" ? <Order ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "match" ? <Match ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "dictation" ? <Dictation ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "pairs" ? <Pairs ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "sort" ? <Sort ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "mistake" ? <Mistake ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "conjugate" ? <Conjugate ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "picture" ? <Picture ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "dialogue" ? <Dialogue ex={ex} locked={locked} onAnswer={onAnswer} />
        : ex.type === "write" ? <Write ex={ex} locked={locked} onAnswer={onAnswer} />
        : <Speak ex={ex} locked={locked} onAnswer={onAnswer} />}
    </div>
  );
}
