/** Stage 4 — BUILD IT: meaning (+ visual) → build the German from tiles; first letter given; audio after. */
import { useMemo, useState } from "react";
import { syllablesOf, type IndexedEntry } from "../../../content";
import { buildTiles } from "../../../domain/sounds";
import { audio } from "../../../services/audio";
import { sfx } from "../../../services/audio/sfx";
import { useKeys } from "../../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../../shared/i18n";
import { Icon } from "../../../shared/ui/Icon";
import { PlacedChips } from "../../../shared/ui/PlacedChips";
import { Visual } from "../../../shared/ui/Visual";
import { ActionBar, BarRow } from "../../exercises/ActionBar";
import { FeedbackSheet } from "../../exercises/FeedbackSheet";

export function BuildWord({ entry, onAnswer }: { entry: IndexedEntry; onAnswer: (ok: boolean) => void }) {
  const t = useT();
  const meaning = useMeaning();
  const plan = useMemo(() => buildTiles(entry.de, { syllables: syllablesOf(entry.de) ?? undefined }), [entry.de]);
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const built = plan.given + placed.map((i) => plan.tiles[i]).join(plan.joiner);
  const complete = placed.length === plan.tiles.length;

  const add = (i: number) => { if (result == null && !placed.includes(i)) setPlaced([...placed, i]); };
  const remove = (k: number) => { if (result == null) setPlaced(placed.filter((_, j) => j !== k)); };
  const check = () => {
    if (!complete || result != null) return;
    const ok = built === plan.target;
    setResult(ok);
    (ok ? sfx.right : sfx.wrong)();
    audio.later(300, () => void audio.play(entry.de));
  };
  useKeys({ Enter: check, Backspace: () => remove(placed.length - 1) }, result == null);

  return (
    <>
      <div className="flashcard ladder build">
        <div className="instr">{plan.joiner === " " ? t.ladderBuildPhrase : t.ladderBuild}</div>
        <div className="prompt-meaning">
          <Visual v={entry.visual} size="lg" />
          <div className="fc-m big" dir="auto">{meaning(entry)}</div>
        </div>
        <div className={`answerline ${result == null ? "" : result ? "right" : "bad"}`} lang="de" dir="ltr">
          <span className="wchip given">{plan.given.trim()}</span>
          <PlacedChips items={placed} label={(i) => plan.tiles[i]!} disabled={result != null} onChange={setPlaced} />
        </div>
        {result == null && placed.length > 1 && <p className="muted small center">{t.dragHint}</p>}
        <div className="chips tiles" lang="de" dir="ltr">
          {plan.tiles.map((tile, i) => (
            <button key={i} type="button" className={`wchip ${placed.includes(i) ? "used" : ""}`} disabled={placed.includes(i) || result != null} onClick={() => add(i)}>{tile}</button>
          ))}
        </div>
      </div>
      {result == null ? (
        <ActionBar>
          <BarRow>
            <button type="button" className="btn ghost" disabled={!placed.length} onClick={() => remove(placed.length - 1)}>{t.buildUndo}</button>
            <button type="button" className="btn big grow" disabled={!complete} onClick={check}>{t.buildCheck}</button>
          </BarRow>
        </ActionBar>
      ) : (
        <FeedbackSheet ok={result} solution={result ? undefined : plan.target} onContinue={() => onAnswer(result)}>
          {result && <p className="fbsol"><b lang="de" dir="ltr">{entry.de}</b> <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(entry.de)}><Icon name="play" /></button></p>}
        </FeedbackSheet>
      )}
    </>
  );
}
