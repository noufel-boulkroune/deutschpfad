import type { Exercise } from "../../content/types";
import { useL, useT } from "../../shared/i18n";
import { Rich } from "../../shared/ui/Rich";
import { Choice } from "./Choice";
import { Fill } from "./Fill";
import { Match } from "./Match";
import { Order } from "./Order";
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
        : <Speak ex={ex} locked={locked} onAnswer={onAnswer} />}
    </div>
  );
}
