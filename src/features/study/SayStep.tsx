/**
 * Listen → read → say, one sentence at a time, before any practice (owner 2027-01-02).
 * A sentence is passed by saying it; after 3 tries it can be skipped (that sentence only).
 * "I can't speak now" keeps listening and reading required, without the microphone, for 15 minutes.
 */
import { useEffect, useState } from "react";
import type { Entry } from "../../content";
import { audio } from "../../services/audio";
import { useKeys } from "../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ProgressBar } from "../../shared/ui/Progress";
import { Sentence } from "../../shared/ui/Sentence";
import { useDevice } from "../../services/device";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { AudioTools } from "../exercises/AudioTools";
import { MicButton, RecordCompare, SpeechResult, useSpeech } from "../speaking/SpeakCheck";

export const SAY_TRIES = 3;
export const QUIET_MS = 15 * 60_000;

export function SayStep({ phrases, onDone }: { phrases: Entry[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const p = phrases[i];
  if (!p) return null;
  const last = i === phrases.length - 1;
  return <SaySentence key={p.de} entry={p} i={i} n={phrases.length} onNext={() => { audio.stop(); if (last) onDone(); else setI(i + 1); }} />;
}

function SaySentence({ entry, i, n, onNext }: { entry: Entry; i: number; n: number; onNext: () => void }) {
  const t = useT();
  const meaning = useMeaning();
  const quietUntil = useDevice((s) => s.quietUntil ?? 0);
  const setPrefs = useDevice((s) => s.setPrefs);
  const [quiet, setQuiet] = useState(() => quietUntil > Date.now());
  const [tries, setTries] = useState(0);
  const [passed, setPassed] = useState(false);
  const speech = useSpeech(entry.de, (r) => {
    setTries((x) => x + 1);
    if (r.verdict === "great" || r.verdict === "close") setPassed(true);
  }, { replayOnMiss: true });
  // silence counts as a try; a blocked or broken microphone never traps the learner
  useEffect(() => { if (speech.phase === "error" && speech.error === "no-speech") setTries((x) => x + 1); }, [speech.phase, speech.error]);
  const broken = speech.phase === "error" && speech.error !== "no-speech";
  const mic = speech.supported && !quiet;
  const canGo = !mic || broken || passed || tries >= SAY_TRIES;
  const next = () => onNext();
  useEffect(() => audio.later(250, () => { void audio.play(entry.de); }), [entry.de]);
  useKeys({ " ": () => void audio.play(entry.de), ...(canGo ? { Enter: next } : {}) });
  const quietly = (on: boolean) => { setQuiet(on); setPrefs({ quietUntil: on ? Date.now() + QUIET_MS : 0 }); };
  const label = !passed && tries >= SAY_TRIES && mic ? t.skipSentence : i === n - 1 ? t.next : t.nextSentence;
  return (
    <div className="say">
      <p className="muted small center">{t.sayCount(i + 1, n)}{mic && !passed && tries < SAY_TRIES ? ` · ${t.sayTry(tries + 1, SAY_TRIES)}` : ""}</p>
      <ProgressBar slim value={(i + (canGo && mic ? 1 : 0)) / n} label={t.sayCount(i + 1, n)} />
      <div className="flashcard saycard">
        <p className="say-de"><b lang="de" dir="ltr"><Sentence de={entry.de} /></b></p>
        <p className="say-tr" dir="auto">{meaning(entry)}</p>
        <p className="muted small center">{t.tapAWord}</p>
        {mic && <SpeechResult speech={speech} />}
        {!speech.supported && <RecordCompare target={entry.de} />}
        {speech.supported && (
          <button type="button" className="link say-quiet" onClick={() => { if (speech.phase === "listening") speech.toggle(); quietly(!quiet); }}>
            {quiet ? t.canSpeak : t.cantSpeak}
          </button>
        )}
        {quiet && <p className="muted small center">{t.quietOn}</p>}
      </div>
      <ActionBar>
        <BarRow>
          <AudioTools text={entry.de} />
          {mic && !canGo && <span className="grow saymic"><MicButton speech={speech} wide /></span>}
          {mic && canGo && <MicButton speech={speech} />}
          {canGo && <button type="button" className="btn big grow" onClick={next}>{label} <Icon name="arrow" className="flip" /></button>}
        </BarRow>
      </ActionBar>
    </div>
  );
}
