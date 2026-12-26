import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Entry, Lesson } from "../../content";
import { shadowPause } from "../../domain/shadowing";
import { targetWords } from "../../domain/speech";
import { audio } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ListenButtons } from "../../shared/ui/Say";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { SpeakCheck } from "../speaking/SpeakCheck";
import { ExplainButton } from "../explain/Explain";
import { GoalBox } from "./LessonPage";

type Shadow = { i: number; phase: "play" | "gap" } | null;

/**
 * Listen → slow → say it, one phrase at a time.
 * "Listen → repeat" (shadowing) plays each phrase, then waits for the learner
 * to say it back before moving on.
 */
export function PhrasesStep({ lesson, nextHref, phrases = lesson.phrases, onNext }: { lesson: Lesson; nextHref?: string; phrases?: Entry[]; onNext?: () => void }) {
  const t = useT();
  const meaning = useMeaning();
  const [shadow, setShadow] = useState<Shadow>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);

  const stop = () => { stopRef.current?.(); stopRef.current = null; setShadow(null); };
  const start = () => {
    const items = phrases.map((p) => ({ text: p.de, gapAfterMs: shadowPause(audio.clipSeconds(p.de), targetWords(p.de).length) }));
    stopRef.current = audio.playSequence(items, {
      onItem: (i, phase) => setShadow({ i, phase }),
      onDone: () => { stopRef.current = null; setShadow(null); },
      onCancel: () => { stopRef.current = null; setShadow(null); },
    });
  };
  useEffect(() => () => stopRef.current?.(), []);

  // Keep the phrase being practised in view.
  const current = shadow?.i;
  useEffect(() => {
    if (current == null) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    cards.current[current]?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [current]);

  return (
    <>
      {!lesson.words.length && !onNext && <GoalBox lesson={lesson} />}
      <div className="phrases">
        {phrases.map((p, i) => {
          const on = shadow?.i === i;
          return (
            <div className={`phrase ${on ? "on" : ""}`} key={p.de} ref={(el) => { cards.current[i] = el; }}>
              {on && <span className={`shadowtag ${shadow!.phase}`}>{shadow!.phase === "play" ? t.listenNow : t.yourTurn}</span>}
              <div className="ptext"><b lang="de" dir="ltr">{p.de}</b><span>{meaning(p)}</span></div>
              <div className="pbtns">
                <ListenButtons text={p.de} />
                <ExplainButton target={{ kind: "entry", entry: p }} lessonId={lesson.id} compact />
              </div>
              <SpeakCheck target={p.de} />
            </div>
          );
        })}
      </div>
      <ActionBar>
        <p className="sr-only" aria-live="polite">{shadow ? `${shadow.i + 1}/${phrases.length} · ${shadow.phase === "play" ? t.listenNow : t.yourTurn}` : ""}</p>
        <BarRow>
          <button type="button" className={`btn big ghost shadowbtn ${shadow ? "on" : ""}`} aria-pressed={!!shadow} onClick={shadow ? stop : start}>
            <Icon name={shadow ? "stop" : "play"} /> {shadow ? t.shadowStop : t.shadowStart}
          </button>
          {onNext
            ? <button type="button" className="btn big grow" onClick={() => { stop(); onNext(); }}>{t.next} <Icon name="arrow" className="flip" /></button>
            : <Link className="btn big grow" to={nextHref ?? "/"}>{t.next} <Icon name="arrow" className="flip" /></Link>}
        </BarRow>
      </ActionBar>
    </>
  );
}
