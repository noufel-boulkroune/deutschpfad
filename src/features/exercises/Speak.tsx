import { useEffect, useState } from "react";
import { audio } from "../../services/audio";
import type { SpeakExercise } from "../../content/types";
import { useT } from "../../shared/i18n";
import { MicButton, RecordCompare, SpeechResult, useSpeech } from "../speaking/SpeakCheck";
import { ActionBar, BarRow } from "./ActionBar";
import { AudioTools } from "./AudioTools";
import type { ExerciseProps } from "./types";

const MAX_TRIES = 3;

/** Listen, then say the sentence. Passes on a great/close attempt, fails after 3 tries. */
export function Speak({ ex, locked, onAnswer }: ExerciseProps<SpeakExercise>) {
  const t = useT();
  const [tries, setTries] = useState(0);
  const speech = useSpeech(ex.text, (r) => {
    if (r.verdict === "incomplete") return; // stopped early: just try again, it doesn't count
    const n = tries + 1;
    setTries(n);
    if (r.verdict === "great" || r.verdict === "close") onAnswer({ ok: true, note: r.verdict === "close" ? t.speechClose : undefined });
    else if (n >= MAX_TRIES) onAnswer({ ok: false, solution: ex.text, given: r.transcript });
  }, { replayOnMiss: true, auto: !locked });
  // Hear it first, then say it.
  useEffect(() => audio.later(300, () => void audio.play(ex.text)), [ex.text]);
  return (
    <>
      <div className="prompt" lang="de" dir="ltr">{ex.text}</div>
      {speech.supported ? <SpeechResult speech={speech} hint /> : <RecordCompare target={ex.text} />}
      {!locked && (
        <ActionBar>
          <BarRow>
            <AudioTools text={ex.text} />
            {speech.supported
              ? <MicButton speech={speech} wide />
              : <button className="btn big grow" onClick={() => onAnswer({ ok: true, skipped: true })}>{t.cont}</button>}
          </BarRow>
          {speech.supported && <button type="button" className="link small barlink" onClick={() => onAnswer({ ok: true, skipped: true })}>{t.cantSpeak}</button>}
        </ActionBar>
      )}
    </>
  );
}
