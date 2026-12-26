/**
 * The pronunciation loop (U4.1): native normal → slow → repeat (mic + recording) → score →
 * your voice and the native one back to back. Strict pass (domain/pronunciation.ts): every word right
 * and the key-sound words pass; otherwise a slow replay and another try (MAX_TRIES).
 * Scores: browser recognition; Azure (via the Worker) or the labelled demo when available + agreed.
 * Without speech recognition: record, compare by ear, judge yourself.
 */
import { useEffect, useRef, useState } from "react";
import type { Entry } from "../../content/types";
import { assessmentToResult } from "../../domain/assessment";
import { coachingRequest, keySoundWords, MAX_TRIES, strictPass, type DrillId } from "../../domain/pronunciation";
import { compareSpeech, targetWords, type SpeechResult } from "../../domain/speech";
import { audio } from "../../services/audio";
import { saveRecording } from "../../services/device/recordings";
import { assessPronunciation, useAssess } from "../../services/speech/assess";
import { listenGerman, maxListenMs, recognitionSupported, type ListenHandle } from "../../services/speech/recognizer";
import { recordingSupported, startRecording, type Recording } from "../../services/speech/recorder";
import { aiComplete, useTutorReady } from "../../services/tutor";
import { useApp } from "../../store";
import { useLang, useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar, BarRow } from "../exercises/ActionBar";

type Phase = "listen" | "ready" | "listening" | "scoring" | "result";

export function PronLoop({ item, drill, onDone }: { item: Entry; drill?: DrillId; onDone: (passed: boolean) => void }) {
  const t = useT();
  const lang = useLang();
  const meaning = useMeaning();
  const target = item.de;
  const keys = keySoundWords(target, drill);
  const words = targetWords(target);
  const canListen = recognitionSupported();
  const scoringAgreed = useApp((s) => s.settings.pronScoring === true);
  const { available: assessOn, demo } = useAssess();
  const aiReady = useTutorReady((s) => s.ready);
  const [phase, setPhase] = useState<Phase>("listen");
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [passed, setPassed] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [coach, setCoach] = useState<string | null>(null);
  const turn = useRef(0);
  const handle = useRef<ListenHandle | null>(null);
  const rec = useRef<Recording | null>(null);

  // A new item: native normal, then slow. Everything stops when the item changes or the loop leaves.
  useEffect(() => {
    const my = ++turn.current;
    setPhase("listen"); setTries(0); setResult(null); setPassed(false); setUrl(null); setCoach(null);
    const stop = audio.playSequence([{ text: target, gapAfterMs: 500 }, { text: target, slow: true, gapAfterMs: 0 }], {
      onDone: () => { if (turn.current === my) setPhase("ready"); },
      onCancel: () => { if (turn.current === my) setPhase("ready"); },
    });
    return () => { turn.current++; stop(); handle.current?.abort(); rec.current?.stop(); }; // eslint-disable-line react-hooks/exhaustive-deps -- turn is a counter, not a DOM ref
  }, [target]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const conclude = (r: SpeechResult | null, ok: boolean, blob: Blob | null) => {
    const n = tries + 1;
    setTries(n); setResult(r); setPassed(ok); setPhase("result");
    if (blob) void saveRecording({ text: target, at: Date.now(), blob, score: r?.score, passed: ok });
    if (!ok && n < MAX_TRIES) audio.later(700, () => void audio.play(target, { slow: true })); // fail → slow replay, then try again
  };

  const start = async () => {
    if (phase === "listening") { handle.current?.stop(); rec.current?.stop(); return; }
    audio.stop();
    const my = ++turn.current;
    setCoach(null);
    let r: Recording | null = null;
    if (recordingSupported()) {
      try { r = await startRecording(maxListenMs(words.length, "reading") + 2000); } catch { r = null; }
    }
    if (turn.current !== my) { r?.stop(); return; }
    rec.current = r;
    setPhase("listening");
    if (!canListen) return; // record-only: the learner taps again to stop, then judges
    const h = listenGerman({ expectedWords: words.length, profile: "reading" });
    handle.current = h;
    h.result.then(async (alts) => {
      if (turn.current !== my) return;
      const browser = compareSpeech(target, alts);
      r?.stop();
      const rr = r ? await r.result : null;
      if (turn.current !== my) return;
      if (rr) setUrl(rr.url);
      let res = browser;
      if (rr && assessOn && (demo || scoringAgreed)) {
        setPhase("scoring");
        const a = await assessPronunciation(rr.blob, target, undefined, browser);
        if (turn.current !== my) return;
        if (a) res = assessmentToResult(target, a, browser);
      }
      conclude(res, strictPass(res, keys), rr?.blob ?? null);
    }, () => { if (turn.current === my) { r?.stop(); setPhase("ready"); } });
  };

  // Record-only mode: stop → compare → judge yourself.
  const stopRecordOnly = async () => {
    const r = rec.current;
    if (!r) return;
    r.stop();
    const rr = await r.result;
    setUrl(rr.url);
    setPhase("result");
  };

  const playBoth = () => {
    if (!url) { void audio.play(target); return; }
    audio.stop();
    const a = new Audio(url);
    a.onended = () => void audio.play(target);
    void a.play().catch(() => void audio.play(target));
  };

  const askCoach = async () => {
    if (!result) return;
    setCoach("");
    const req = coachingRequest(target, result, drill, lang);
    try { setCoach(await aiComplete(req.system, [{ role: "user", content: req.question }], { onText: (x) => setCoach(x) })); } catch { setCoach(t.explainError); }
  };

  const finished = phase === "result" && result != null && (passed || tries >= MAX_TRIES);

  return (
    <div className="pronloop">
      <p className="pron-target"><b lang="de" dir="ltr">{
        words.map((w, i) => <span key={i} className={`${keys.includes(i) ? "key" : ""} ${result ? `st-${result.words[i]?.status ?? "missed"}` : ""}`}>{w} </span>)
      }</b></p>
      <p className="muted" dir="auto">{meaning(item)}</p>
      {keys.length > 0 && <p className="small muted"><span className="keydot" aria-hidden="true" /> {t.keySound}</p>}
      <p className="pron-status" aria-live="polite">
        {phase === "listen" ? t.loopListen
          : phase === "ready" ? t.loopYourTurn
          : phase === "listening" ? t.speakNow
          : phase === "scoring" ? t.scoring
          : result ? (passed ? t.loopGood : tries >= MAX_TRIES ? t.loopMoveOn : t.loopAgain)
          : t.loopNoMic}
      </p>
      {phase === "result" && result && <p className="pron-score"><b>{result.score}</b> / 100 {demo && <small className="badge demo">{t.demoScore}</small>}</p>}
      {phase === "result" && tries > 0 && <p className="small muted">{t.loopTries(tries, MAX_TRIES)}</p>}
      {coach != null && <p className="explain-msg assistant" dir="auto">{coach || t.explainThinking}</p>}

      <ActionBar>
        {phase === "result" ? (
          <BarRow>
            <button type="button" className="roundbtn" aria-label={t.loopBoth} title={t.loopBoth} onClick={playBoth}><Icon name="play" /></button>
            {aiReady && result && !passed && <button type="button" className="btn big ghost" onClick={() => void askCoach()}>{t.coachMe}</button>}
            {!canListen && result == null
              ? <>
                  <button type="button" className="btn big ghost" onClick={() => { setTries(tries + 1); setPhase("ready"); }}>{t.loopNotSame}</button>
                  <button type="button" className="btn big grow" onClick={() => onDone(true)}>{t.loopSame}</button>
                </>
              : finished
                ? <button type="button" className="btn big grow" onClick={() => { audio.stop(); onDone(passed); }}>{t.loopNext} <Icon name="arrow" className="flip" /></button>
                : <button type="button" className="btn big grow" onClick={() => void start()}><Icon name="mic" /> {t.loopTry}</button>}
          </BarRow>
        ) : (
          <BarRow>
            <button type="button" className="roundbtn" aria-label={t.slow} title={t.slow} onClick={() => void audio.play(target, { slow: true })}><Icon name="slow" /></button>
            {phase === "listening" && !canListen
              ? <button type="button" className="btn big grow on" onClick={() => void stopRecordOnly()}><Icon name="stop" /> {t.recording}</button>
              : <button type="button" className={`btn big grow ${phase === "listening" ? "on" : ""}`} disabled={phase === "scoring"} aria-pressed={phase === "listening"} onClick={() => void start()}>
                  <Icon name={phase === "listening" ? "stop" : "mic"} /> {phase === "listening" ? t.stopListening : t.speakIt}
                </button>}
          </BarRow>
        )}
      </ActionBar>
    </div>
  );
}
