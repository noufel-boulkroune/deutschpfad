/**
 * "Say it" — listens to the learner, compares with the German target word by
 * word, and shows exactly which words were right, almost right, or wrong.
 *
 * Split in three so the microphone can live in the bottom bar (thumb reach)
 * while the result shows next to the sentence:
 *   useSpeech(target)        state + start/stop
 *   <MicButton speech />     the button
 *   <SpeechResult speech />  what was heard, word by word
 * <SpeakCheck> combines them inline (phrase lists, flashcards).
 */
import { useEffect, useRef, useState } from "react";
import { assessmentToResult } from "../../domain/assessment";
import { soundTips } from "../../domain/soundTips";
import { canCheckSpeech, compareSpeech, targetWords, type SpeechResult as Result } from "../../domain/speech";
import { audio } from "../../services/audio";
import { assessPronunciation, useAssess } from "../../services/speech/assess";
import { listenGerman, MANUAL_MAX_MS, maxListenMs, recognitionSupported, type ListenError, type ListenHandle, type ListenProfile } from "../../services/speech/recognizer";
import { recordingSupported, startRecording, type Recording } from "../../services/speech/recorder";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { useAutoMic, useHandsFree } from "./useAutoMic";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";

type Phase = "idle" | "listening" | "scoring" | "done" | "error";

export interface Speech {
  supported: boolean;
  phase: Phase;
  partial: string;
  result: Result | null;
  error: ListenError | null;
  toggle: () => void;
}

/**
 * replayOnMiss: after the first wrong/almost-right attempt on a sentence, play it
 * once more so the learner hears exactly what to say.
 */
/**
 * `profile`: "reading" (default — the German is on screen) or "recall" (answer from memory: more patience).
 */
export function useSpeech(target: string, onResult?: (r: Result) => void, opts: { replayOnMiss?: boolean; profile?: ListenProfile; auto?: boolean } = {}): Speech {
  const scoringOn = useApp((s) => s.settings.pronScoring === true);
  const assessAvailable = useAssess((s) => s.available && !s.demo); // demo scores only in the labelled pronunciation loop
  const [phase, setPhase] = useState<Phase>("idle");
  const [partial, setPartial] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<ListenError | null>(null);
  const handsFree = useHandsFree();
  const handle = useRef<ListenHandle | null>(null);
  const recording = useRef<Promise<Recording | null> | null>(null);
  /** Turn id: bumped by every new attempt, unmount and sentence change. Old turns check it after each await. */
  const turn = useRef(0);
  const replayed = useRef(false);
  const replayTimer = useRef<(() => void) | undefined>(undefined);
  const cb = useRef(onResult);
  useEffect(() => { cb.current = onResult; });
  /** Stop and throw away a recording that is still running. */
  const dropRecording = () => { void recording.current?.then((r) => r?.stop()); recording.current = null; };
  // Leaving the screen throws the turn away; a new sentence starts fresh.
  useEffect(() => () => { turn.current++; handle.current?.abort(); handle.current = null; dropRecording(); replayTimer.current?.(); }, []);
  useEffect(() => {
    turn.current++;
    handle.current?.abort();
    handle.current = null;
    dropRecording();
    replayed.current = false;
    replayTimer.current?.();
    setPhase("idle"); setResult(null); setError(null);
  }, [target]);

  const finish = (r: Result) => {
    useApp.getState().logActivity({ spoken: 1 }); // progress: sentences spoken
    setResult(r); setPhase("done");
    if (opts.replayOnMiss && !replayed.current && (r.verdict === "close" || r.verdict === "retry")) {
      replayed.current = true;
      replayTimer.current = audio.later(150, () => void audio.play(target));
    }
    cb.current?.(r);
  };

  // only a screen that asks for it (and the learner's choice) lets the site run the microphone
  const manual = !(opts.auto && handsFree);
  const toggle = () => {
    if (phase === "listening") { handle.current?.stop(); return; }
    if (phase === "scoring") return;
    replayTimer.current?.();
    audio.stop();
    setPhase("listening"); setPartial(""); setError(null);
    // Detailed scoring: record the same turn (only if the learner agreed and the Worker offers it).
    const scoring = scoringOn && assessAvailable && recordingSupported();
    const myTurn = ++turn.current;
    const current = () => turn.current === myTurn;
    recording.current = scoring ? startRecording((manual ? MANUAL_MAX_MS : maxListenMs(targetWords(target).length, opts.profile ?? "reading")) + 2000).catch(() => null) : null;
    const rec = recording.current;
    const h: ListenHandle = listenGerman({ onPartial: (t) => { if (current()) setPartial(t); }, expectedWords: targetWords(target).length, profile: opts.profile ?? "reading", target, manual });
    handle.current = h;
    h.result.then(
      async (alts) => {
        if (!current()) return; // an aborted/old turn
        const browser = compareSpeech(target, alts);
        const r = rec ? await rec : null;
        if (!current()) { r?.stop(); return; }
        if (!r) return finish(browser);
        setPhase("scoring");
        r.stop();
        const { blob } = await r.result;
        if (recording.current === rec) recording.current = null;
        if (!current()) return;
        const a = await assessPronunciation(blob, target, undefined, browser);
        if (!current()) return; // left the screen / new sentence while scoring: never answer twice
        finish(a ? assessmentToResult(target, a, browser) : browser);
      },
      (e: ListenError) => { if (!current()) return; dropRecording(); setError(e); setPhase(e === "aborted" ? "idle" : "error"); },
    );
  };
  const supported = recognitionSupported() && canCheckSpeech(target);
  const missed = phase === "done" && !!result && result.verdict !== "great" && result.verdict !== "close";
  useAutoMic(!!opts.auto && supported && (phase === "idle" || missed || (phase === "error" && error === "no-speech")), target, toggle);
  // Letters and sound patterns can't be checked fairly: callers fall back to listen + record.
  return { supported, phase, partial, result, error, toggle };
}

/** Round mic button. `wide` = labelled pill for the bottom bar. */
export function MicButton({ speech, wide }: { speech: Speech; wide?: boolean }) {
  const t = useT();
  const on = speech.phase === "listening";
  return (
    <button type="button" className={`micbtn2 ${on ? "on" : ""} ${wide ? "wide" : ""}`} onClick={speech.toggle} aria-label={on ? t.stopListening : t.speakIt} aria-pressed={on}>
      <Icon name={on ? "stop" : "mic"} />
      {wide && <span>{on ? t.stopListening : speech.result ? t.tryAgain : t.speakIt}</span>}
    </button>
  );
}

/** Live transcript, errors, and the word-by-word verdict. */
export function SpeechResult({ speech, hint }: { speech: Speech; hint?: boolean }) {
  // Always-present live region, so screen readers announce the result when it appears.
  return <div className="speechout" aria-live="polite"><SpeechResultBody speech={speech} hint={hint} /></div>;
}

function SpeechResultBody({ speech, hint }: { speech: Speech; hint?: boolean }) {
  const t = useT();
  const { phase, partial, result, error } = speech;
  if (phase === "listening") return (
    <div className="center">
      <p className="muted small listening" lang="de" dir="ltr">{partial || t.speakNow}</p>
      <p className="muted small">{t.takeYourTime}</p>
    </div>
  );
  if (phase === "scoring") return <p className="muted small listening center">{t.scoring}</p>;
  if (phase === "error") {
    const msg = error === "no-mic" ? t.micDenied : error === "network" ? t.speechNetwork : error === "not-supported" ? t.speechUnsupported : t.noSpeech;
    return <p className="muted small center">{msg}</p>;
  }
  if (!result) return hint ? <p className="muted small center">{t.tapToSpeak}</p> : null;
  const msg = { great: t.speechGreat, close: t.speechClose, retry: t.speechRetry, incomplete: t.speechIncomplete }[result.verdict];
  const tips = soundTips(result);
  const weak = result.words.filter((w) => w.weakSound);
  return (
    <div className={`pron ${result.verdict === "great" ? "ok" : result.verdict === "retry" ? "no" : "mid"}`}>
      <b>{msg}</b>
      {result.source === "azure" && result.scores && <span className="small scoreline">{t.pronScore(result.scores.pron)}</span>}
      <div className="spoken" lang="de" dir="ltr">
        {result.words.map((w, i) => (
          <button key={i} type="button" className={`sw ${w.status}`} title={`${w.status === "ok" ? t.wordOk : w.status === "close" ? t.wordClose : t.wordMissed}${w.score != null ? ` · ${w.score}/100` : ""}`} onClick={() => void audio.play(w.word, { slow: true })}>
            {w.word}
          </button>
        ))}
      </div>
      {(result.verdict === "close" || result.verdict === "retry") && <span className="muted small">{t.tapRedWord}</span>}
      {weak.length > 0 && (
        <ul className="weaksounds">{weak.slice(0, 3).map((w, i) => <li key={i} dir="auto">{t.weakSound(w.word, "\u2066" + w.weakSound! + "\u2069", w.weakScore ?? 0)}</li>)}</ul>
      )}
      {tips.length > 0 && (
        <div className="tips">
          <b>{t.tipsTitle}</b>
          <ul>{tips.map((id) => <li key={id}><Rich text={t.tips[id]} /></li>)}</ul>
        </div>
      )}
      <span className="muted small">{t.heard} <i lang="de" dir="ltr">{result.transcript || "…"}</i></span>
      <ScoringOffer />
    </div>
  );
}

/** One-time, non-blocking offer to turn on detailed scoring (it sends the recording to Microsoft Azure). */
function ScoringOffer() {
  const t = useT();
  const available = useAssess((s) => s.available && !s.demo); // no Azure consent question for the demo
  const choice = useApp((s) => s.settings.pronScoring);
  const setSettings = useApp((s) => s.setSettings);
  if (!available || choice !== null || !recordingSupported()) return null;
  return (
    <div className="offer">
      <p className="small"><b>{t.scoringOfferTitle}</b> {t.scoringOfferText}</p>
      <div className="row gap wrap">
        <button type="button" className="btn small" onClick={() => setSettings({ pronScoring: true })}>{t.scoringOn}</button>
        <button type="button" className="btn ghost small" onClick={() => setSettings({ pronScoring: false })}>{t.noThanks}</button>
      </div>
    </div>
  );
}

/** Inline "Say it" (pill + result) for lists and cards. Falls back to record-and-compare. */
export function SpeakCheck({ target, onResult }: { target: string; onResult?: (r: Result) => void }) {
  const t = useT();
  const speech = useSpeech(target, onResult, { replayOnMiss: true });
  if (!speech.supported) return <RecordCompare target={target} />;
  const on = speech.phase === "listening";
  return (
    <div className="speak">
      <button type="button" className={`micbig small ${on ? "on" : ""}`} onClick={speech.toggle} aria-pressed={on}>
        <Icon name={on ? "stop" : "mic"} /><span>{on ? t.stopListening : t.speakIt}</span>
      </button>
      <SpeechResult speech={speech} />
    </div>
  );
}

/**
 * When the mic can't check this text (letters, syllable rows) or the browser
 * can't recognise speech: record yourself and compare by ear.
 */
export function RecordCompare({ target }: { target: string }) {
  const t = useT();
  const [rec, setRec] = useState<Recording | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  // Leaving the card while recording: stop the mic and throw the take away.
  const live = useRef<Recording | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; live.current?.stop(); live.current = null; };
  }, []);
  // Free the previous recording when a new one replaces it or the card goes away.
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const hint = recognitionSupported() && !canCheckSpeech(target) ? <p className="muted small repeat-hint">{t.repeatAloud}</p> : null;
  if (!recordingSupported()) return hint;
  const toggle = async () => {
    if (rec) { rec.stop(); return; }
    try {
      audio.stop();
      setDenied(false);
      const r = await startRecording();
      if (gone.current) { r.stop(); return; }
      live.current = r;
      setRec(r);
      r.result.then(({ url: u }) => {
        live.current = null;
        if (gone.current) { URL.revokeObjectURL(u); return; }
        setUrl(u); setRec(null);
      }, () => setRec(null));
    } catch {
      setRec(null);
      setDenied(true); // mic blocked or missing: say so instead of doing nothing
    }
  };
  return (
    <div className="speak">
      {hint}
      <button type="button" className={`pbtn rec ${rec ? "on" : ""}`} onClick={() => void toggle()}>
        <Icon name={rec ? "stop" : "mic"} /><span>{rec ? t.recording : t.record}</span>
      </button>
      {denied && <p className="muted small" role="alert">{t.micDenied}</p>}
      {url && (
        <div className="compare">
          <span className="muted small">{t.yourVoice}</span>
          <audio controls src={url} />
          <button type="button" className="pbtn" onClick={() => void audio.play(target)}><Icon name="play" /><span>{t.listen}</span></button>
        </div>
      )}
    </div>
  );
}
