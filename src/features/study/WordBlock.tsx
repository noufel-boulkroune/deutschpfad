/**
 * A block of word cards on the learning ladder: reviews at each card's stage, and/or a batch of
 * new words (MEET all → listen → read → choose the German → match). A mistake brings the MEET
 * card back and the word is retried later in the same block. Ends when the queue is empty.
 * `graded: false` = free practice: nothing is scheduled.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { findEntry, syllablesOf, type IndexedEntry } from "../../content";
import { buildTiles } from "../../domain/sounds";
import { cardText } from "../../domain/cards";
import { dayKey } from "../../domain/journey";
import { exerciseFor, isDueWord } from "../../domain/ladder";
import { answerStep, current, planSession, type Step, type WordSession } from "../../domain/wordSession";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Recall } from "../practice/cards";
import { BuildWord } from "../practice/ladder/BuildWord";
import { LadderChoice } from "../practice/ladder/LadderChoice";
import { MatchGame } from "../practice/ladder/MatchGame";
import { MeetCard } from "../practice/ladder/MeetCard";

export interface WordBlockResult { answers: number; correct: number; met: number }

export function WordBlock({ due, batch, graded = true, onDone }: { due: readonly string[]; batch: readonly string[]; graded?: boolean; onDone: (r: WordBlockResult) => void }) {
  const t = useT();
  const [session, setSession] = useState<WordSession>(() => planSession({ due, batch }));
  const stats = useRef<WordBlockResult>({ answers: 0, correct: 0, met: 0 });
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; });
  const restCard = useApp((s) => s.restCard);
  const step = current(session);

  useEffect(() => { if (!step) doneRef.current({ ...stats.current }); }, [step]);

  const finish = (ok: boolean, id?: string, graded_?: boolean) => {
    audio.stop(); // moving to the next card: nothing from this one may keep playing
    if (graded_) { stats.current.answers++; if (ok) stats.current.correct++; }
    const card = id && graded ? useApp.getState().cards[id] : undefined;
    const next = answerStep(session, { ok, stillDue: !!card && isDueWord(card) });
    if (graded) for (const r of next.rest) if (!session.rest.includes(r)) restCard(r); // kept slipping: tomorrow
    setSession(next);
  };

  if (!step) return null;
  const total = session.done + session.queue.length;
  const progress = total ? Math.round((session.done / total) * 100) : 0;
  return (
    <>
      <div className="progress slim" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t.sessionProgress(session.done + 1, total)}><i style={{ width: `${progress}%` }} /></div>
      <StepView key={session.done} step={step} graded={graded} onMeet={() => { stats.current.met++; }} onFinish={finish} />
    </>
  );
}

function StepView({ step, graded, onMeet, onFinish }: {
  step: Step;
  graded: boolean;
  onMeet: () => void;
  onFinish: (ok: boolean, id?: string, graded?: boolean) => void;
}) {
  const cards = useApp((s) => s.cards);
  const meetCard = useApp((s) => s.meetCard);
  const answerCard = useApp((s) => s.answerCard);
  const entries = useMemo(
    () => (step.kind === "match" ? step.ids.flatMap((id) => findEntry(cardText(id)) ?? []) : []),
    [step],
  );
  if (step.kind === "match") return entries.length >= 2 ? <MatchGame entries={entries} onDone={() => onFinish(true)} /> : <Skip onSkip={() => onFinish(true)} />;
  const entry: IndexedEntry | undefined = findEntry(cardText(step.id));
  if (!entry) return <Skip onSkip={() => onFinish(true)} />;
  const card = cards[step.id];
  const rung = step.meet || !card || card.stage === 0 ? "meet" : exerciseFor(card.stage, { metToday: card.metOn === dayKey() });
  // a single tile is no puzzle ("Ei" = E + one tile): choose the German instead
  const ex = rung === "build" && buildTiles(entry.de, { syllables: syllablesOf(entry.de) ?? undefined }).tiles.length < 2 ? "chooseDe" : rung;
  const answered = (ok: boolean) => { if (graded) answerCard(step.id, ok ? "good" : "again"); onFinish(ok, step.id, true); };
  switch (ex) {
    case "meet": return <MeetCard entry={entry} again={!!card && card.stage > 0} onDone={() => { if (graded) { if (!card || card.stage === 0) onMeet(); meetCard(step.id); } onFinish(true, step.id); }} />;
    case "listen": case "read": case "chooseDe": return <LadderChoice entry={entry} mode={ex} graded={graded} onAnswer={answered} />;
    case "build": return <BuildWord entry={entry} onAnswer={answered} />;
    case "recall": {
      let ok = true; // Recall calls onGrade, then onDone, in the same tap
      return <Recall entry={entry} grade={graded} onGrade={(g) => { ok = g !== "again"; answerCard(step.id, g === "easy" ? "good" : g); }} onDone={() => onFinish(ok, step.id, graded)} />;
    }
  }
}

function Skip({ onSkip }: { onSkip: () => void }) {
  useEffect(() => { onSkip(); }, [onSkip]);
  return null;
}
