/**
 * Daily-words cards shared by both learning styles: meet a word (advanced style), choose its
 * meaning, and recall it (advanced style, and the last ladder stage).
 */
import { useEffect, useMemo, useState } from "react";
import { allEntries, type IndexedEntry } from "../../content";
import { distractors } from "../../domain/review";
import { previewDue, waitUnits, type Grade } from "../../domain/srs";
import { audio } from "../../services/audio";
import { sfx } from "../../services/audio/sfx";
import { useApp } from "../../store";
import { useKeys } from "../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../shared/i18n";
import { shuffle } from "../../shared/lib";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { AudioTools } from "../exercises/AudioTools";
import { FeedbackSheet } from "../exercises/FeedbackSheet";
import { MicButton, RecordCompare, SpeechResult, useSpeech } from "../speaking/SpeakCheck";

/** Quiz options: the right meaning + 3 related ones (same lesson/topic first). */
/**
 * Quiz options: the right meaning + 3 related ones. Beginners choose between words they have
 * already met in the same lesson/topic first, then other words of that topic, then anything.
 */
export function useMeaningOptions(entry: IndexedEntry) {
  const meaning = useMeaning();
  return useMemo(() => {
    const met = useApp.getState().cards;
    const pic = (e: IndexedEntry) => (e.visual ? `${e.visual.kind}:${e.visual.value}` : null);
    // same meaning, or the same picture (👦 Bruder / 👦 Junge): never two such options
    const same = (a: IndexedEntry, b: IndexedEntry) => meaning(a) === meaning(b) || (!!pic(a) && pic(a) === pic(b));
    const all = allEntries().filter((e) => e.kind === entry.kind && !same(e, entry));
    const group = all.filter((e) => e.group === entry.group);
    const tiers = [group.filter((e) => (met[e.id]?.stage ?? 0) >= 1), group, all];
    const picks: IndexedEntry[] = [];
    for (const tier of tiers) {
      if (picks.length >= 3) break;
      picks.push(...distractors(entry, tier.filter((e) => !picks.includes(e) && !picks.some((p) => same(p, e))), 3 - picks.length, same));
    }
    return shuffle([entry, ...picks]);
  }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Meet a new word (see, hear, say). It is quizzed a few cards later, then scheduled. */
export function NewWord({ entry, onDone }: { entry: IndexedEntry; onDone: () => void }) {
  const t = useT();
  const meaning = useMeaning();
  const speech = useSpeech(entry.de);
  useEffect(() => audio.later(250, () => void audio.play(entry.de)), [entry.de]);
  useKeys({ " ": () => void audio.play(entry.de), Enter: onDone });
  return (
    <>
      <div className="flashcard">
        <span className="badge new">{t.newWord}</span>
        <button type="button" className="fc-de as-btn" lang="de" dir="ltr" onClick={() => void audio.play(entry.de)}>{entry.de}</button>
        <div className="fc-m" dir="auto">{meaning(entry)}</div>
        {speech.supported ? <SpeechResult speech={speech} /> : <RecordCompare target={entry.de} />}
        <p className="muted small center">{t.meetHint}</p>
      </div>
      <ActionBar>
        <BarRow>
          <AudioTools text={entry.de} />
          {speech.supported && <MicButton speech={speech} />}
          <button className="btn big grow" onClick={onDone}>{t.gotIt} <Icon name="arrow" className="flip" /></button>
        </BarRow>
      </ActionBar>
    </>
  );
}

/** Hear/see the German, tap the meaning (checked at once). Right → good, wrong → again. */
export function ChooseMeaning({ entry, grade, onDone }: { entry: IndexedEntry; grade: boolean; onDone: () => void }) {
  const t = useT();
  const meaning = useMeaning();
  const gradeCard = useApp((s) => s.gradeCard);
  const options = useMeaningOptions(entry);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => audio.later(250, () => void audio.play(entry.de)), [entry.de]);
  const ok = picked != null && meaning(options[picked]) === meaning(entry);
  const pick = (i: number) => {
    if (picked != null) return;
    setPicked(i);
    (meaning(options[i]) === meaning(entry) ? sfx.right : sfx.wrong)();
  };
  const done = () => { if (grade) gradeCard(entry.id, ok ? "good" : "again"); onDone(); };
  useKeys({ ...Object.fromEntries(options.map((_, i) => [String(i + 1), () => pick(i)])), " ": () => void audio.play(entry.de) }, picked == null);
  return (
    <>
      <div className="flashcard">
        <div className="instr">{t.reviewModeListen}</div>
        <button type="button" className="fc-de as-btn" lang="de" dir="ltr" onClick={() => void audio.play(entry.de)}>{entry.de} <Icon name="play" /></button>
        <div className="opts wide">
          {options.map((o, i) => {
            const cls = picked == null ? "" : meaning(o) === meaning(entry) ? "right" : i === picked ? "bad" : "dim";
            return <button key={i} type="button" className={`opt ${cls}`} disabled={picked != null} dir="auto" onClick={() => pick(i)}><kbd aria-hidden="true">{i + 1}</kbd>{meaning(o)}</button>;
          })}
        </div>
      </div>
      {picked == null ? (
        <ActionBar><BarRow><AudioTools text={entry.de} /><span className="barhint">{t.tapAnswer}</span></BarRow></ActionBar>
      ) : (
        <FeedbackSheet ok={ok} onContinue={done}>
          {!ok && <p className="fbsol"><b lang="de" dir="ltr">{entry.de}</b> = {meaning(entry)}</p>}
          {!ok && <p className="muted small">{t.comesBack}</p>}
        </FeedbackSheet>
      )}
    </>
  );
}

/** See the meaning, say the German, check, then say how well you knew it. */
export function Recall({ entry, grade, onDone, onGrade }: { entry: IndexedEntry; grade: boolean; onDone: () => void; onGrade?: (g: Grade) => void }) {
  const t = useT();
  const meaning = useMeaning();
  const card = useApp((s) => s.cards[entry.id]);
  const gradeCard = useApp((s) => s.gradeCard);
  const [revealed, setRevealed] = useState(false);
  // From memory: the generous "recall" timing (the German is not on screen)
  const speech = useSpeech(entry.de, (r) => { if (r.verdict === "great" || r.verdict === "close") setRevealed(true); }, { profile: "recall" });
  const reveal = () => { setRevealed(true); void audio.play(entry.de); };
  const finish = (g: Grade) => { if (grade) (onGrade ?? ((x: Grade) => gradeCard(entry.id, x)))(g); onDone(); };
  const r = speech.result;
  const suggested: Grade | null = r ? (r.verdict === "great" ? "good" : r.verdict === "close" ? "hard" : r.verdict === "retry" ? "again" : null) : null;
  const wait = (g: Grade) => {
    if (!card) return "";
    const w = waitUnits(previewDue(card, g) - Date.now());
    return t.backIn(w.n, w.unit);
  };
  const buttons: [Grade, string][] = [["again", t.gradeAgain], ["hard", t.gradeHard], ["good", t.gradeGood]];
  useKeys(revealed
    ? (grade ? { "1": () => finish("again"), "2": () => finish("hard"), "3": () => finish("good"), " ": () => void audio.play(entry.de) } : { Enter: onDone, " ": () => void audio.play(entry.de) })
    : { Enter: reveal });
  return (
    <>
      <div className="flashcard">
        <div className="instr">{t.reviewModeRecall}</div>
        <div className="fc-m big" dir="auto">{meaning(entry)}</div>
        {!revealed && <p className="muted small">{t.thinkFirst}</p>}
        {speech.supported && <SpeechResult speech={speech} />}
        {revealed && (
          <div className="fc-answer">
            <button type="button" className="fc-de as-btn" lang="de" dir="ltr" onClick={() => void audio.play(entry.de)}>{entry.de} <Icon name="play" /></button>
          </div>
        )}
      </div>
      <ActionBar>
        {revealed ? (
          grade ? (
            <>
              <p className="grade-q">{t.howWell}</p>
              <div className="grade three">
                {buttons.map(([g, label], k) => (
                  <button key={g} className={`btn g-${g} ${suggested === g ? "suggested" : ""}`} onClick={() => finish(g)}>
                    <span><kbd aria-hidden="true">{k + 1}</kbd>{label}</span><small>{wait(g)}</small>
                  </button>
                ))}
              </div>
            </>
          ) : <BarRow><AudioTools text={entry.de} /><button className="btn big grow" onClick={onDone}>{t.next} <Icon name="arrow" className="flip" /></button></BarRow>
        ) : (
          <BarRow>
            {speech.supported && <MicButton speech={speech} wide />}
            <button className="btn big grow" onClick={reveal}>{t.show}</button>
          </BarRow>
        )}
      </ActionBar>
    </>
  );
}
