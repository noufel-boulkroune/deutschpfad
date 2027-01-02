/**
 * Stages 1–3: LISTEN & CHOOSE (hear, no text → meaning), READ & CHOOSE (see German → meaning),
 * CHOOSE THE GERMAN (meaning + visual → German). Checked on tap; German plays after the answer.
 */
import { useEffect, useState } from "react";
import type { IndexedEntry } from "../../../content";
import { audio } from "../../../services/audio";
import { sfx } from "../../../services/audio/sfx";
import { useKeys } from "../../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../../shared/i18n";
import { Icon } from "../../../shared/ui/Icon";
import { allShow, Visual } from "../../../shared/ui/Visual";
import { ActionBar, BarRow } from "../../exercises/ActionBar";
import { AudioTools } from "../../exercises/AudioTools";
import { FeedbackSheet } from "../../exercises/FeedbackSheet";
import { useMeaningOptions } from "../cards";
import { useGermanOptions } from "./options";

export type ChoiceMode = "listen" | "read" | "chooseDe";

export function LadderChoice({ entry, mode, onAnswer, graded = true }: { entry: IndexedEntry; mode: ChoiceMode; onAnswer: (ok: boolean) => void; graded?: boolean }) {
  const t = useT();
  const meaning = useMeaning();
  const meaningOpts = useMeaningOptions(entry);
  const germanOpts = useGermanOptions(entry);
  const options = mode === "chooseDe" ? germanOpts : meaningOpts;
  const pictures = mode !== "chooseDe" && allShow(options.map((o) => o.visual));
  const [picked, setPicked] = useState<number | null>(null);
  const isRight = (o: IndexedEntry) => (mode === "chooseDe" ? o.de === entry.de : meaning(o) === meaning(entry));
  const ok = picked != null && isRight(options[picked]);

  useEffect(() => {
    if (mode !== "listen") return;
    return audio.later(300, () => void audio.play(entry.de));
  }, [entry.de, mode]);

  const pick = (i: number) => {
    if (picked != null) return;
    setPicked(i);
    (isRight(options[i]) ? sfx.right : sfx.wrong)();
    if (mode !== "listen") audio.later(350, () => void audio.play(entry.de)); // hear it after answering (cancelled by Continue)
  };
  useKeys({ ...Object.fromEntries(options.map((_, i) => [String(i + 1), () => pick(i)])), ...(mode === "listen" ? { " ": () => void audio.play(entry.de) } : {}) }, picked == null);

  const instr = mode === "listen" ? t.ladderListen : mode === "read" ? t.ladderRead : t.ladderChooseDe;
  return (
    <>
      <div className={`flashcard ladder ${mode}`}>
        <div className="instr">{instr}</div>
        {mode === "listen" && (
          <button type="button" className="bigplay" aria-label={t.listen} onClick={() => void audio.play(entry.de)}><Icon name="play" /></button>
        )}
        {mode === "read" && <div className="fc-de" lang="de" dir="ltr">{entry.de}</div>}
        {mode === "chooseDe" && (
          <div className="prompt-meaning">
            <Visual v={entry.visual} size="lg" />
            <div className="fc-m big" dir="auto">{meaning(entry)}</div>
          </div>
        )}
        <div className="opts wide">
          {options.map((o, i) => {
            const cls = picked == null ? "" : isRight(o) ? "right" : i === picked ? "bad" : "dim";
            return (
              <button key={o.id} type="button" className={`opt ${cls}`} disabled={picked != null} onClick={() => pick(i)}
                {...(mode === "chooseDe" ? { lang: "de", dir: "ltr" } : { dir: "auto" })}>
                <kbd aria-hidden="true">{i + 1}</kbd>
                {pictures && <Visual v={o.visual} size="sm" />}
                <span>{mode === "chooseDe" ? o.de : meaning(o)}</span>
              </button>
            );
          })}
        </div>
      </div>
      {picked == null ? (
        <ActionBar><BarRow>{mode === "listen" && <AudioTools text={entry.de} />}<span className="barhint">{t.tapAnswer}</span></BarRow></ActionBar>
      ) : (
        <FeedbackSheet ok={ok} onContinue={() => onAnswer(ok)}>
          <p className="fbsol"><b lang="de" dir="ltr">{entry.de}</b> = <span dir="auto">{meaning(entry)}</span>
            <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(entry.de)}><Icon name="play" /></button>
          </p>
          {!ok && graded && <p className="muted small">{t.comesBack}</p>}
        </FeedbackSheet>
      )}
    </>
  );
}
