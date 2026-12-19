import { useEffect, useMemo, useState } from "react";
import type { ChoiceExercise, ListenExercise } from "../../content/types";
import { audio } from "../../services/audio";
import { useKeys } from "../../shared/hooks/useKeys";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { shuffle } from "../../shared/lib";
import { ActionBar, BarRow } from "./ActionBar";
import { AudioTools } from "./AudioTools";
import type { ExerciseProps } from "./types";

/** Multiple choice (also "listen"). Tapping an answer checks it at once — no extra Check button. */
export function Choice({ ex, locked, onAnswer }: ExerciseProps<ChoiceExercise | ListenExercise>) {
  const t = useT();
  const L = useL();
  const order = useMemo(() => shuffle(ex.options.map((_, i) => i)), [ex]);
  const [picked, setPicked] = useState<number | null>(null);
  const listen = ex.type === "listen";

  useEffect(() => {
    if (!listen) return;
    return audio.later(300, () => void audio.play(ex.audio));
  }, [ex, listen]);

  const pick = (i: number) => {
    if (locked || picked != null) return;
    setPicked(i);
    onAnswer({ ok: i === ex.answer, solution: L(ex.options[ex.answer]), given: L(ex.options[i]) });
  };
  useKeys({
    ...Object.fromEntries(order.map((i, k) => [String(k + 1), () => pick(i)])),
    " ": listen ? () => void audio.play(ex.audio) : undefined,
  }, !locked);

  return (
    <>
      {listen && (
        <button type="button" className="bigplay center-self" onClick={() => void audio.play(ex.audio)} aria-label={t.listen}><Icon name="play" /></button>
      )}
      <div className="opts">
        {order.map((i, k) => {
          const cls = picked == null && !locked ? "" : i === ex.answer ? "right" : i === picked ? "bad" : "dim";
          return (
            <button key={i} type="button" className={`opt ${cls}`} disabled={locked || picked != null} dir="auto" onClick={() => pick(i)}>
              <kbd aria-hidden="true">{k + 1}</kbd><Rich text={L(ex.options[i])} />
            </button>
          );
        })}
      </div>
      {!locked && listen && (
        <ActionBar>
          <BarRow><AudioTools text={ex.audio} /><span className="barhint">{t.tapAnswer}</span></BarRow>
        </ActionBar>
      )}
    </>
  );
}
