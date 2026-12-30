/**
 * Say it back, one line at a time: the line plays → the learner repeats it → the site shows which words
 * were understood (or records it to compare by ear) → next line. No typing.
 */
import { useEffect, useState } from "react";
import { audio } from "../../services/audio";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ListenButtons } from "../../shared/ui/Say";
import { RecordCompare, SpeakCheck } from "../speaking/SpeakCheck";
import { useHandsFree } from "../speaking/useAutoMic";

export interface RepeatLine { de: string; tr: string; male?: boolean }

export function RepeatLines({ lines, onHeard, onDone, onClose }: { lines: RepeatLine[]; onHeard: (l: RepeatLine) => void; onDone: () => void; onClose: () => void }) {
  const t = useT();
  const [i, setI] = useState(0);
  const line = lines[i];
  const last = i === lines.length - 1;
  const handsFree = useHandsFree();
  const play = (slow = false) => void audio.play(line.de, { male: line.male, slow });

  // each new line plays by itself
  useEffect(() => audio.later(300, () => { void audio.play(line.de, { male: line.male }); onHeard(line); }), [i]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="card repeatlines">
      <p className="muted small">{t.repeatStep(i + 1, lines.length)}</p>
      <p className="rl-de"><b lang="de" dir="ltr">{line.de}</b></p>
      <p className="muted" dir="auto">{line.tr}</p>
      {/* speaker B has a male voice: play it with that voice, not the default one */}
      <div className="row gap wrap">
        {line.male
          ? <button type="button" className="pbtn" onClick={() => play()}><Icon name="play" /><span>{t.listen}</span></button>
          : <ListenButtons text={line.de} />}
      </div>
      <div key={line.de}>
        <SpeakCheck target={line.de} auto onResult={(r) => {
          if (handsFree && (r.verdict === "great" || r.verdict === "close")) audio.later(1800, () => { if (last) { onDone(); onClose(); } else setI((k) => (k === i ? i + 1 : k)); });
        }} />
        {/* without recognition SpeakCheck already is the recorder */}
        {recognitionSupported() && <details className="small"><summary>{t.compareVoice}</summary><RecordCompare target={line.de} /></details>}
      </div>
      <div className="row gap wrap">
        <button type="button" className="btn ghost" onClick={() => { audio.stop(); onClose(); }}>{t.close}</button>
        {i > 0 && <button type="button" className="btn ghost" onClick={() => { audio.stop(); setI(i - 1); }}>{t.prevLine}</button>}
        <button type="button" className="btn grow" onClick={() => { audio.stop(); if (last) { onDone(); onClose(); } else setI(i + 1); }}>
          {last ? t.repeatFinish : t.nextLineBtn} <Icon name="arrow" className="flip" />
        </button>
      </div>
    </div>
  );
}
