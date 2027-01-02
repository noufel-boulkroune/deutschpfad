import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type { Entry, Lesson } from "../../content";
import { shadowPause } from "../../domain/shadowing";
import { targetWords } from "../../domain/speech";
import { audio } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Sentence } from "../../shared/ui/Sentence";
import { ListenButtons } from "../../shared/ui/Say";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { SpeakCheck } from "../speaking/SpeakCheck";
import { ExplainButton } from "../explain/Explain";
import { GoalBox } from "./LessonPage";
import { PlayerBar } from "../audio/PlayerBar";
import { usePlaylist } from "../audio/usePlaylist";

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
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  // Listen → repeat on the one player: each phrase, then a pause long enough to say it back.
  const items = useMemo(() => phrases.map((p) => ({ text: p.de, gapAfterMs: shadowPause(audio.clipSeconds(p.de), targetWords(p.de).length) })), [phrases]);
  const pl = usePlaylist(items, {
    onLine: (i) => setShadow({ i, phase: "play" }),
    onHeard: (i) => setShadow({ i, phase: "gap" }),
    onHalt: () => setShadow(null),
    endOnInterrupt: true, // the mic (Say it) or a ▶ ends the whole "Listen → repeat"
  });
  const active = pl.pos.status !== "idle";
  const stop = () => pl.stop();
  const start = () => pl.play(0);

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
              <div className="ptext"><b lang="de" dir="ltr"><Sentence de={p.de} /></b><span>{meaning(p)}</span></div>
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
        {active && <PlayerBar pl={pl} label={t.shadowStart} />}
        <BarRow>
          <button type="button" className={`btn big ghost shadowbtn ${active ? "on" : ""}`} aria-pressed={active} onClick={active ? stop : start}>
            <Icon name={active ? "stop" : "play"} /> {active ? t.shadowStop : t.shadowStart}
          </button>
          {onNext
            ? <button type="button" className="btn big grow" onClick={() => { stop(); onNext(); }}>{t.next} <Icon name="arrow" className="flip" /></button>
            : <Link className="btn big grow" to={nextHref ?? "/"}>{t.next} <Icon name="arrow" className="flip" /></Link>}
        </BarRow>
      </ActionBar>
    </>
  );
}
