import { useEffect, useMemo, useState } from "react";
import type { OrderExercise } from "../../content/types";
import { isPunctuation, joinSentence } from "../../domain/answers";
import { audio } from "../../services/audio";
import { useKeys } from "../../shared/hooks/useKeys";
import { useT } from "../../shared/i18n";
import { PlacedChips } from "../../shared/ui/PlacedChips";
import { shuffleNotIdentity } from "../../shared/lib";
import { ActionBar, BarRow } from "./ActionBar";
import { AudioTools } from "./AudioTools";
import type { ExerciseProps } from "./types";

/**
 * Build the sentence from word tiles. Beginners hear the sentence first
 * (it plays automatically, and can be replayed or slowed from the bottom bar).
 */
export function Order({ ex, locked, onAnswer }: ExerciseProps<OrderExercise>) {
  const t = useT();
  const words = useMemo(() => ex.words.filter((w) => !isPunctuation(w)), [ex]);
  const sentence = useMemo(() => joinSentence(ex.words), [ex]);
  const order = useMemo(() => shuffleNotIdentity(words.length), [words]);
  const [built, setBuilt] = useState<number[]>([]);
  const [state, setState] = useState<"" | "right" | "bad">("");

  useEffect(() => audio.later(300, () => void audio.play(sentence)), [sentence]);

  const add = (i: number) => { if (!locked && !built.includes(i)) setBuilt([...built, i]); };
  const complete = built.length === words.length;
  const check = () => {
    if (!complete || locked) return;
    const got = built.map((i) => words[i]).join(" ");
    const ok = got === words.join(" ");
    setState(ok ? "right" : "bad");
    onAnswer({ ok, solution: sentence, given: got });
  };
  useKeys({ " ": () => void audio.play(sentence), Enter: check, Backspace: () => setBuilt(built.slice(0, -1)) }, !locked);

  return (
    <>
      <p className="muted small">{t.orderHint}</p>
      <div className={`answerline ${state}`} dir="ltr">
        <PlacedChips className="inline" items={built} label={(i) => words[i]!} disabled={locked} onChange={setBuilt} />
      </div>
      {!locked && built.length > 1 && <p className="muted small">{t.dragHint}</p>}
      <div className="chips" dir="ltr">
        {order.map((i) => (
          <button key={i} type="button" className={`wchip ${built.includes(i) ? "used" : ""}`} lang="de" disabled={locked || built.includes(i)} onClick={() => add(i)}>{words[i]}</button>
        ))}
      </div>
      {!locked && (
        <ActionBar>
          <BarRow>
            <AudioTools text={sentence} />
            <button className="btn big grow" disabled={!complete} onClick={check}>{t.check}</button>
          </BarRow>
        </ActionBar>
      )}
    </>
  );
}
