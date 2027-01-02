/** Shared word cards: quiz options, and RECALL (the last ladder stage). */
import { useMemo, useState } from "react";
import type { IndexedEntry } from "../../content";
import { kindDistance } from "../../domain/drill";
import { distractors } from "../../domain/review";
import { previewDue, waitUnits, type Grade } from "../../domain/srs";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { taughtEntries } from "../../store/taught";
import { useKeys } from "../../shared/hooks/useKeys";
import { useMeaning, useT } from "../../shared/i18n";
import { shuffle } from "../../shared/lib";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { AudioTools } from "../exercises/AudioTools";
import { MicButton, SpeechResult, useSpeech } from "../speaking/SpeakCheck";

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
    const all = taughtEntries(entry).filter((e) => e.kind === entry.kind && !same(e, entry));
    const group = all.filter((e) => e.group === entry.group);
    // the same kind of word first (a country among countries), then words of this topic
    const ofKind = all.filter((e) => kindDistance(entry.de, e.de) === 0);
    const tiers = [ofKind.filter((e) => e.group === entry.group), ofKind, group.filter((e) => (met[e.id]?.stage ?? 0) >= 1), group, all];
    const picks: IndexedEntry[] = [];
    for (const tier of tiers) {
      if (picks.length >= 3) break;
      picks.push(...distractors(entry, tier.filter((e) => !picks.includes(e) && !picks.some((p) => same(p, e))), 3 - picks.length, same));
    }
    return shuffle([entry, ...picks]);
  }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** See the meaning, say the German, check, then say how well you knew it. */
export function Recall({ entry, grade, onDone, onGrade }: { entry: IndexedEntry; grade: boolean; onDone: () => void; onGrade?: (g: Grade) => void }) {
  const t = useT();
  const meaning = useMeaning();
  const card = useApp((s) => s.cards[entry.id]);
  const [revealed, setRevealed] = useState(false);
  // From memory: the generous "recall" timing (the German is not on screen)
  const speech = useSpeech(entry.de, (r) => { if (r.verdict === "great" || r.verdict === "close") setRevealed(true); }, { profile: "recall", auto: !revealed });
  const reveal = () => { setRevealed(true); void audio.play(entry.de); };
  const finish = (g: Grade) => { if (grade) onGrade?.(g); onDone(); };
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
