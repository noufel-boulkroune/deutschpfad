/**
 * Daily words, beginner style ("learn first, test later"): due reviews at their stage, then
 * one-topic batches (MEET all → listen → read → choose German → match). The plan comes from the
 * same selectors Home uses, so both always count the same words.
 */
import { useEffect, useMemo, useState } from "react";
import { findEntry, type IndexedEntry } from "../../../content";
import { cardText } from "../../../domain/cards";
import { dayKey } from "../../../domain/journey";
import { exerciseFor, isDueWord } from "../../../domain/ladder";
import { answerStep, buildBatch, current, planSession, type WordSession } from "../../../domain/wordSession";
import { audio } from "../../../services/audio";
import { useApp } from "../../../store";
import { dueCardIds, newCandidates, newLeftToday } from "../../../store/selectors";
import { useT } from "../../../shared/i18n";
import { Icon } from "../../../shared/ui/Icon";
import { Recall } from "../cards";
import { BuildWord } from "./BuildWord";
import { LadderChoice } from "./LadderChoice";
import { MatchGame } from "./MatchGame";
import { MeetCard } from "./MeetCard";

/** What Daily words would do now: due words + the next one-topic batch. */
export function planNow(): { due: string[]; batch: string[] } {
  const s = useApp.getState();
  const cands = newCandidates(s).flatMap((id) => { const e = findEntry(cardText(id)); return e ? [{ id, group: e.group }] : []; });
  return { due: dueCardIds(s), batch: buildBatch(cands, newLeftToday(s)) };
}

export function LadderSession({ onEmpty }: { onEmpty: () => void }) {
  const t = useT();
  const [session, setSession] = useState<WordSession>(() => planSession(planNow()));
  const [between, setBetween] = useState<number | null>(null); // "batch done" screen: next batch size
  const meetCard = useApp((s) => s.meetCard);
  const answerCard = useApp((s) => s.answerCard);
  const step = current(session);

  // Queue empty: plan again from the store (new due words / next batch), or finish.
  useEffect(() => {
    if (step || between != null) return;
    const next = planNow();
    if (!next.due.length && !next.batch.length) { onEmpty(); return; }
    // Words still due (e.g. one that kept slipping): just carry on. A new batch: short break screen first.
    if (session.done === 0 || !next.batch.length) { setSession(planSession(next)); return; }
    setBetween(next.batch.length);
  }, [step, between, session.done, onEmpty]);

  const restCard = useApp((s) => s.restCard);
  const finish = (ok: boolean, id?: string) => {
    audio.stop(); // moving to the next card: nothing from this one may keep playing
    const card = id ? useApp.getState().cards[id] : undefined;
    const next = answerStep(session, { ok, stillDue: !!card && isDueWord(card) });
    for (const r of next.rest) if (!session.rest.includes(r)) restCard(r); // kept slipping: tomorrow
    setSession(next);
  };

  const total = session.done + session.queue.length;
  const progress = total ? Math.round((session.done / total) * 100) : 0;

  if (between != null) {
    return (
      <div className="card empty">
        <div className="confetti" aria-hidden="true">🎉</div>
        <h2>{t.batchDone}</h2>
        <div className="col narrow">
          <button type="button" className="btn big" onClick={() => { audio.stop(); setBetween(null); setSession(planSession(planNow())); }}>
            {t.batchNext(between)} <Icon name="arrow" className="flip" />
          </button>
        </div>
      </div>
    );
  }
  if (!step) return null;
  return (
    <>
      <div className="progress slim" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t.sessionProgress(session.done + 1, total)}><i style={{ width: `${progress}%` }} /></div>
      <StepView key={session.done} step={step} meetCard={meetCard} answerCard={answerCard} onFinish={finish} />
    </>
  );
}

function StepView({ step, meetCard, answerCard, onFinish }: {
  step: NonNullable<ReturnType<typeof current>>;
  meetCard: (id: string) => void;
  answerCard: (id: string, g: "again" | "hard" | "good") => void;
  onFinish: (ok: boolean, id?: string) => void;
}) {
  const cards = useApp((s) => s.cards);
  const entries = useMemo(
    () => (step.kind === "match" ? step.ids.flatMap((id) => findEntry(cardText(id)) ?? []) : []),
    [step],
  );
  if (step.kind === "match") return entries.length >= 2 ? <MatchGame entries={entries} onDone={() => onFinish(true)} /> : <Skip onSkip={() => onFinish(true)} />;
  const entry: IndexedEntry | undefined = findEntry(cardText(step.id));
  if (!entry) return <Skip onSkip={() => onFinish(true)} />;
  const card = cards[step.id];
  const ex = step.meet || !card || card.stage === 0 ? "meet" : exerciseFor(card.stage, { style: "beginner", metToday: card.metOn === dayKey() });
  const answered = (ok: boolean) => { answerCard(step.id, ok ? "good" : "again"); onFinish(ok, step.id); };
  switch (ex) {
    case "meet": return <MeetCard entry={entry} again={!!card && card.stage > 0} onDone={() => { meetCard(step.id); onFinish(true, step.id); }} />;
    case "listen": case "read": case "chooseDe": return <LadderChoice entry={entry} mode={ex} onAnswer={answered} />;
    case "build": return <BuildWord entry={entry} onAnswer={answered} />;
    case "recall": {
      let ok = true; // Recall calls onGrade, then onDone, in the same tap
      return <Recall entry={entry} grade onGrade={(g) => { ok = g !== "again"; answerCard(step.id, g === "easy" ? "good" : g); }} onDone={() => onFinish(ok, step.id)} />;
    }
  }
}

function Skip({ onSkip }: { onSkip: () => void }) {
  useEffect(() => { onSkip(); }, [onSkip]);
  return null;
}
