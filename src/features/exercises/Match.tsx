import { useMemo, useState } from "react";
import type { MatchExercise } from "../../content/types";
import { audio } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { derange } from "../../shared/lib";
import { allShow, Visual } from "../../shared/ui/Visual";
import type { ExerciseProps } from "./types";

export function Match({ ex, locked, onAnswer }: ExerciseProps<MatchExercise>) {
  const t = useT();
  const meaning = useMeaning();
  const right = useMemo(() => derange(ex.pairs.length), [ex]);
  const pictures = allShow(ex.pairs.map((p) => p.visual));
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const pickLeft = (i: number) => { setSel(i); void audio.play(ex.pairs[i].de); };
  const pickRight = (i: number) => {
    if (sel == null) return;
    if (i === sel) {
      const d = new Set(done).add(i);
      setDone(d); setSel(null);
      if (d.size === ex.pairs.length) onAnswer({ ok: mistakes === 0, note: mistakes ? t.matchedWithMistakes : undefined });
    } else {
      setMistakes(mistakes + 1); setShake(i);
      setTimeout(() => setShake(null), 450);
    }
  };

  return (
    <div className="match">
      <div className="mcol">
        {ex.pairs.map((p, i) => (
          <button key={i} type="button" className={`mitem ${done.has(i) ? "done" : sel === i ? "sel" : ""}`} disabled={locked || done.has(i)} lang="de" dir="ltr" onClick={() => pickLeft(i)}>{p.de}</button>
        ))}
      </div>
      <div className="mcol">
        {right.map((i) => (
          <button key={i} type="button" className={`mitem ${done.has(i) ? "done" : ""} ${shake === i ? "shake" : ""}`} disabled={locked || done.has(i)} dir="auto" onClick={() => pickRight(i)}>{pictures && <Visual v={ex.pairs[i].visual} size="sm" />} {meaning(ex.pairs[i])}</button>
        ))}
      </div>
    </div>
  );
}
