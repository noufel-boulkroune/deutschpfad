/**
 * An extra practice pack (W vs V, du/er/ihr, introduce yourself): first see + hear the rule,
 * the words and the sentences, then practise. Learners always hear German before they say it.
 */
import { useEffect, useState } from "react";
import { getPack } from "../../content";
import { buildQueue } from "../../domain/practice";
import { gapPool, noTyping } from "../../domain/session";
import { audio, useAudioState } from "../../services/audio";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { INTRO_PACK } from "../../store/selectors";
import { useL, useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ListenButtons } from "../../shared/ui/Say";
import { ActionBar } from "../exercises/ActionBar";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { GrammarTables } from "../lesson/GrammarStep";
import { usePractice } from "../lesson/practiceSession";
import { IntroBuilder } from "./IntroBuilder";

export function PackBlock({ packId, onDone }: { packId: string; onDone: (score: number) => void }) {
  const t = useT();
  const L = useL();
  const meaning = useMeaning();
  const pack = getPack(packId);
  const completePack = useApp((s) => s.completePack);
  const reset = usePractice((s) => s.reset);
  const playing = useAudioState((s) => s.playing);
  const [phase, setPhase] = useState<"learn" | "practise">("learn");
  useEffect(() => { if (pack) audio.preload(pack.id); }, [pack]);
  if (!pack) return null;
  const key = `pack:${pack.id}`;

  if (phase === "practise") {
    return (
      <ExerciseRunner
        sessionKey={key}
        build={() => noTyping(buildQueue(pack, { speaking: recognitionSupported() }), gapPool([pack]))}
        onFinish={(sc) => { reset(key); completePack(pack.id, sc); onDone(sc); }}
      />
    );
  }
  return (
    <>
      <div className="goal"><Icon name="star" /><div><small>{t.goal}</small><p><Rich text={L(pack.goal)} /></p></div></div>
      {pack.grammar.length > 0 && <GrammarTables grammar={pack.grammar} lessonId={pack.id} />}
      {pack.words.length > 0 && (
        <div className="wordgrid">
          {pack.words.map((w) => (
            <button key={w.de} type="button" className={`word ${playing === w.de ? "playing" : ""}`} onClick={() => void audio.play(w.de)}>
              <b lang="de" dir="ltr">{w.de}</b>
              <span>{meaning(w)}</span>
              <Icon name="play" className="pl" />
            </button>
          ))}
        </div>
      )}
      {pack.phrases.length > 0 && (
        <div className="phrases">
          {pack.phrases.map((p) => (
            <div className="phrase" key={p.de}>
              <div className="ptext"><b lang="de" dir="ltr">{p.de}</b><span>{meaning(p)}</span></div>
              <div className="pbtns"><ListenButtons text={p.de} /></div>
            </div>
          ))}
        </div>
      )}
      {pack.id === INTRO_PACK && <IntroBuilder />}
      <ActionBar>
        <button type="button" className="btn big" onClick={() => { audio.stop(); setPhase("practise"); window.scrollTo({ top: 0 }); }}>{t.step.practice} <Icon name="arrow" className="flip" /></button>
      </ActionBar>
    </>
  );
}
