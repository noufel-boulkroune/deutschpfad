/**
 * Stage 0 — MEET (no test). Big German word with its tricky sounds marked, audio normal then slow,
 * meaning, visual cue, syllables, one sound tip, an example sentence. "Say it" is optional.
 */
import { useEffect, useRef } from "react";
import { exampleSentence, syllablesOf, type IndexedEntry } from "../../../content";
import { soundSpans, soundTip } from "../../../domain/sounds";
import { canCheckSpeech } from "../../../domain/speech";
import { audio } from "../../../services/audio";
import { useKeys } from "../../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../../shared/i18n";
import { Icon } from "../../../shared/ui/Icon";
import { Visual } from "../../../shared/ui/Visual";
import { ActionBar, BarRow } from "../../exercises/ActionBar";
import { AudioTools } from "../../exercises/AudioTools";
import { MicButton, RecordCompare, SpeechResult, useSpeech } from "../../speaking/SpeakCheck";
import { useHandsFree } from "../../speaking/useAutoMic";

/** The German text with its tricky sounds underlined. */
export function SoundWord({ de }: { de: string }) {
  return <span className="sndword">{soundSpans(de).map((s, i) => (s.sound ? <span key={i} className={`snd snd-${s.sound}`}>{s.text}</span> : <span key={i}>{s.text}</span>))}</span>;
}

export function MeetCard({ entry, again, onDone }: { entry: IndexedEntry; again?: boolean; onDone: () => void }) {
  const t = useT();
  const meaning = useMeaning();
  const handsFree = useHandsFree();
  const speech = useSpeech(entry.de, undefined, { auto: true });
  const verdict = speech.result?.verdict;
  // said well → the next card comes by itself
  const next = useRef(onDone);
  useEffect(() => { next.current = onDone; });
  useEffect(() => {
    if (!handsFree || (verdict !== "great" && verdict !== "close")) return;
    const id = setTimeout(() => next.current(), 1800);
    return () => clearTimeout(id);
  }, [handsFree, verdict]);
  const checkable = speech.supported && canCheckSpeech(entry.de);
  const syll = syllablesOf(entry.de);
  const tip = soundTip(entry.de);
  const example = entry.kind === "word" ? exampleSentence(entry) : null;
  // Hear it first: normal, then slow.
  useEffect(() => {
    let stopSeq: (() => void) | undefined;
    const cancel = audio.later(250, () => { stopSeq = audio.playSequence([{ text: entry.de, gapAfterMs: 600 }, { text: entry.de, slow: true, gapAfterMs: 0 }]); });
    return () => { cancel(); stopSeq?.(); };
  }, [entry.de]);
  useKeys({ " ": () => void audio.play(entry.de), Enter: onDone });
  return (
    <>
      <div className="flashcard meet">
        <span className={`badge ${again ? "warn" : "new"}`}>{again ? t.meetAgain : t.newWord}</span>
        <Visual v={entry.visual} size="lg" />
        <button type="button" className="fc-de as-btn" lang="de" dir="ltr" aria-label={`${t.playWord}: ${entry.de}`} onClick={() => void audio.play(entry.de)}>
          <SoundWord de={entry.de} /> <Icon name="play" />
        </button>
        {syll && <div className="syll" lang="de" dir="ltr">{syll}</div>}
        <div className="fc-m" dir="auto">{meaning(entry)}</div>
        {tip && <p className="tipline" dir="auto"><b>{t.soundTipLabel}:</b> {t.sound[tip]}</p>}
        {example && (
          <button type="button" className="example" onClick={() => void audio.play(example)}>
            <small className="muted">{t.exampleLabel}</small>
            <span lang="de" dir="ltr"><Icon name="play" /> {example}</span>
          </button>
        )}
        {checkable && <SpeechResult speech={speech} />}
        {/* your voice next to the native one: record, then play both */}
        <RecordCompare target={entry.de} />
        <p className="muted small center">{t.meetHint}</p>
      </div>
      <ActionBar>
        <BarRow>
          <AudioTools text={entry.de} />
          {checkable && <MicButton speech={speech} />}
          <button className="btn big grow" onClick={onDone}>{t.gotIt} <Icon name="arrow" className="flip" /></button>
        </BarRow>
      </ActionBar>
    </>
  );
}
