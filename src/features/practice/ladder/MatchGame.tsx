/** End of a batch: a short match game (German ↔ visual + meaning). Fun, not graded. */
import { useMemo, useRef, useState } from "react";
import type { IndexedEntry } from "../../../content";
import type { MatchExercise } from "../../../content/types";
import { useT } from "../../../shared/i18n";
import { Match } from "../../exercises/Match";
import { FeedbackSheet } from "../../exercises/FeedbackSheet";
import { ActionBar, BarRow } from "../../exercises/ActionBar";

export function MatchGame({ entries, onDone }: { entries: IndexedEntry[]; onDone: () => void }) {
  const t = useT();
  const ex = useMemo<MatchExercise>(() => ({ type: "match", pairs: entries.map(({ de, en, ar, visual }) => ({ de, en, ar, visual })) }), [entries]);
  const started = useRef(Date.now());
  const [secs, setSecs] = useState<number | null>(null);
  return (
    <>
      <div className="flashcard ladder matchgame">
        <div className="instr">{t.matchTitle}</div>
        <Match ex={ex} locked={secs != null} onAnswer={() => setSecs(Math.max(1, Math.round((Date.now() - started.current) / 1000)))} />
      </div>
      {secs == null
        ? <ActionBar><BarRow><span className="barhint">{t.tapAnswer}</span></BarRow></ActionBar>
        : <FeedbackSheet ok title={t.matchTime(secs)} onContinue={onDone} />}
    </>
  );
}
