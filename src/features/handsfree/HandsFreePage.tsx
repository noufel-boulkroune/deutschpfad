/**
 * #/handsfree — practise while your hands are busy. Per sentence: hear it → repeat → feedback in your
 * language → say "Weiter" (or "Was?", "Nochmal", "Langsam", "Stopp"), or wait and it goes on.
 */
import { useEffect, useRef, useState } from "react";
import { findEntry, getLessons } from "../../content";
import { PHRASES_PER_PART } from "../../domain/path";
import { commandOf, handsKey, pickRound, type Command, type HandsItem } from "../../domain/handsfree";
import { compareSpeech, targetWords } from "../../domain/speech";
import { audio } from "../../services/audio";
import { sayFeedback, stopFeedback } from "../../services/speech/feedbackVoice";
import { listenGerman, recognitionSupported, type ListenHandle } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { useMeaning, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ActionBar } from "../exercises/ActionBar";

const round = (): HandsItem[] => {
  const { lessons, cards, mistakes } = useApp.getState();
  const course = getLessons().filter((l) => !l.unit.optional).map((l) => l.lesson);
  const missed = Object.fromEntries(course.flatMap((l) => l.phrases).map((p) => [handsKey(p.de), mistakes[handsKey(p.de)]?.streak === 0]));
  // shown = the lesson is finished or skipped, its sentence block is done, or the sentence has a met card
  const met = (de: string, id: string, i: number) => {
    const p = lessons[id];
    return !!p?.done || !!p?.skipped || !!p?.blocks?.includes(`phrases:${Math.floor(i / PHRASES_PER_PART)}`) || (cards[findEntry(de)?.id ?? ""]?.stage ?? 0) >= 1;
  };
  return pickRound(course, met, missed);
};

export function HandsFreePage() {
  const t = useT();
  const meaning = useMeaning();
  const lang = useApp((s) => (s.settings.lang === "ar" ? "ar" : "en"));
  const [items, setItems] = useState(round);
  const [i, setI] = useState(0);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  /** The last verdict or meaning stays visible, also on devices with no voice for this language. */
  const [feedback, setFeedback] = useState("");
  const [done, setDone] = useState(false);
  /** Bumped by Stop and by leaving the page: an old loop sees it and ends. */
  const turn = useRef(0);
  const mic = useRef<ListenHandle | null>(null);
  const lock = useRef<{ release(): Promise<void> } | null>(null);

  const halt = () => {
    turn.current++;
    mic.current?.abort();
    stopFeedback();
    audio.stop();
    void lock.current?.release().catch(() => {});
    lock.current = null;
    setRunning(false);
  };
  useEffect(() => {
    const onHide = () => { if (document.hidden) halt(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); halt(); };
  }, []);

  /** Listen once. Returns what was heard, [] for silence, null when the microphone can't be used. */
  const hear = async (words: number, target?: string): Promise<string[] | null> => {
    mic.current = listenGerman({ expectedWords: words, target });
    try {
      return await mic.current.result;
    } catch (e) {
      return e === "no-speech" || e === "aborted" ? [] : null;
    }
  };

  const run = async (list: HandsItem[], from: number) => {
    const me = ++turn.current;
    const alive = () => me === turn.current;
    setRunning(true); setDone(false);
    // the microphone stops when the phone locks, so keep the screen on where the browser allows it
    try { lock.current = await (navigator as Navigator & { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen") ?? null; } catch { /* not allowed: the hint says so */ }
    if (!alive()) { void lock.current?.release().catch(() => {}); lock.current = null; return; }
    const tell = async (text: string) => { setStatus(""); setFeedback(text); await sayFeedback(text, lang); };
    let silent = 0;
    for (let k = from; k < list.length && alive(); k++) {
      const item = list[k];
      setI(k);
      setFeedback("");
      let slow = false, tries = 0, next = false;
      while (!next && alive()) {
        setStatus(t.hfListen);
        await audio.play(item.de, { slow });
        if (!alive()) return;
        setStatus(t.hfYourTurn);
        const heard = await hear(targetWords(item.de).length, item.de);
        if (!alive()) return;
        if (heard === null) { setStatus(t.hfNoMic); halt(); return; }
        if (!heard.length) {
          if (++silent >= 3) { await tell(t.hfPaused); if (alive()) halt(); return; }
          continue;
        }
        silent = 0;
        const result = compareSpeech(item.de, heard);
        const ok = result.verdict === "great" || result.verdict === "close";
        const command: Command | null = result.verdict === "great" ? null : commandOf(heard);
        if (command === "stop") { halt(); setStatus(t.hfStopped); return; }
        if (command === "next") break;
        if (command === "slow") { slow = true; continue; }
        if (command === "repeat") continue;
        if (command === "meaning") { await tell(meaning(item)); continue; }

        tries++;
        useApp.getState().logActivity({ spoken: 1 });
        useApp.getState().recordExercise(handsKey(item.de), ok);
        if (result.verdict === "great") await tell(t.hfGood);
        else if (ok) await tell(t.hfClose);
        else if (tries < 2) { await tell(t.hfAgain); continue; }
        else await tell(t.hfLater);
        if (!alive()) return;
        await new Promise((r) => setTimeout(r, 400));
        if (!alive()) return;
        if (result.verdict !== "great") await audio.play(item.de); // hear it right once more

        // A short window for "Was?", "Nochmal", "Langsam": silence or "Weiter" goes on.
        setStatus(t.hfCommands);
        const after = await hear(1);
        if (!alive()) return;
        const c = after ? commandOf(after) : null;
        if (c === "stop") { halt(); setStatus(t.hfStopped); return; }
        if (c === "meaning") { await tell(meaning(item)); next = true; }
        else if (c === "repeat" || c === "slow") { slow = c === "slow"; tries = 0; }
        else next = true;
      }
    }
    if (!alive()) return;
    setDone(true); setStatus("");
    halt();
    await sayFeedback(t.hfDone, lang);
  };

  const item = items[i];
  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.hfTitle} hint={t.hfHint} />
      {!recognitionSupported() ? <p className="card">{t.speechUnsupported}</p> : done ? (
        <section className="card checkres">
          <h2>{t.hfDone}</h2>
          <p><button type="button" className="btn" onClick={() => { const next = round(); setItems(next); setI(0); void run(next, 0); }}>{t.hfAnother}</button></p>
        </section>
      ) : item ? (
        <>
          <section className="card checkres">
            <p className="small muted">{t.stepOf(i + 1, items.length)}</p>
            <h2 lang="de" dir="ltr">{item.de}</h2>
            <p className="muted" dir="auto">{meaning(item)}</p>
            {feedback && <p dir="auto">{feedback}</p>}
            <p role="status" aria-live="polite"><b>{status}</b></p>
          </section>
          <ul className="card small">
            <li><b lang="de">Weiter</b>: {t.hfCmdNext}</li>
            <li><b lang="de">Nochmal</b>: {t.hfCmdRepeat}</li>
            <li><b lang="de">Langsam</b>: {t.hfCmdSlow}</li>
            <li><b lang="de">Was?</b>: {t.hfCmdMeaning}</li>
            <li><b lang="de">Stopp</b>: {t.hfCmdStop}</li>
          </ul>
          <p className="small muted">{t.hfScreen}</p>
          <ActionBar>
            {running
              ? <button type="button" className="btn big ghost" onClick={() => { halt(); setStatus(t.hfStopped); }}><Icon name="stop" /> {t.stop}</button>
              : <button type="button" className="btn big" onClick={() => void run(items, i)}><Icon name="mic" /> {t.hfStart}</button>}
          </ActionBar>
        </>
      ) : <p className="card">{t.hfNothing}</p>}
    </>
  );
}
