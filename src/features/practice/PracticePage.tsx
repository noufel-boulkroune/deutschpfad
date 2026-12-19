/**
 * Daily words. Two learning styles (Settings → Learning style; automatic by level):
 * - Beginner (default up to A2): learn first, test later — the learning ladder (LadderSession).
 * - Advanced (default from B1): meet a word, then recall it (pickNext + NewWord / Recall).
 * "Keep practising" (endless) cycles through known words; in beginner style each word gets the
 * exercise of its ladder stage, so recall never comes before stage 5.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useShallow } from "zustand/react/shallow";
import { DEFAULT_LEVEL, findEntry, type IndexedEntry } from "../../content";
import { cardText } from "../../domain/cards";
import { dayKey } from "../../domain/journey";
import { effectiveStyle, exerciseFor, type LearningStyle } from "../../domain/ladder";
import { styleFor } from "../../domain/review";
import { pickNext, type SessionItem } from "../../domain/session";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { bankLeft, dueCardIds, liveCards, newCandidates, newLeftToday, todayLog } from "../../store/selectors";
import { useT } from "../../shared/i18n";
import { Dialog } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { BackLink } from "../../shared/ui/BackLink";
import { ChooseMeaning, NewWord, Recall } from "./cards";
import { DailyAmountPicker } from "./DailyAmount";
import { BuildWord } from "./ladder/BuildWord";
import { LadderChoice } from "./ladder/LadderChoice";
import { LadderSession } from "./ladder/LadderSession";

type Mode = "daily" | "endless";

function next(history: SessionItem[], mode: Mode, pending: string[]): SessionItem | null {
  const s = useApp.getState();
  return pickNext({ cards: liveCards(s), newCandidates: newCandidates(s), newLeft: newLeftToday(s), history, mode, pending });
}

export function PracticePage() {
  const t = useT();
  const chosen = useApp((s) => s.settings.newPerDayChosen);
  const newPerDay = useApp((s) => s.settings.newPerDay);
  const style = useApp((s) => effectiveStyle(s.settings.learningStyle, DEFAULT_LEVEL));
  const today = useApp(useShallow(todayLog));
  const due = useApp((s) => dueCardIds(s).length);
  const knownCount = useApp((s) => Object.values(s.cards).filter((c) => c.stage >= 1).length);
  const left = useApp(bankLeft);
  const addBonusNew = useApp((s) => s.addBonusNew);
  const [mode, setMode] = useState<Mode>("daily");
  const [history, setHistory] = useState<SessionItem[]>([]);
  const [currentItem, setCurrent] = useState<SessionItem | null>(null);
  /** Words met this session, waiting for their first quiz (advanced style). */
  const [pending, setPending] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [started, setStarted] = useState(false);
  /** Beginner daily session: bumped to start a fresh plan; null = finished. */
  const [ladderRun, setLadderRun] = useState<number | null>(0);
  const ladder = style === "beginner" && mode === "daily";

  // Advanced style and endless practice: first card (and whenever the mode or limits change while nothing is shown).
  useEffect(() => {
    if (!chosen || currentItem || ladder) return;
    setCurrent(next(history, mode, pending));
    setStarted(true);
  }, [chosen, mode, currentItem, history, pending, newPerDay, today.bonusNew, ladder]);

  const finish = () => {
    audio.stop(); // next card: stop this card's audio
    if (!currentItem) return;
    const h = [...history, currentItem];
    const p = currentItem.kind === "new" ? [...pending, currentItem.id] : currentItem.kind === "check" ? pending.filter((id) => id !== currentItem.id) : pending;
    setHistory(h);
    setPending(p);
    setCurrent(next(h, mode, p));
  };

  const goEndless = () => { audio.stop(); setMode("endless"); setCurrent(null); };
  const restart = () => { audio.stop(); setCurrent(null); setLadderRun((n) => (n ?? 0) + 1); };
  const moreWords = () => { addBonusNew(5); restart(); };
  const ladderDone = useCallback(() => { setLadderRun(null); setStarted(true); }, []);

  const newGoal = newPerDay == null ? "∞" : String(newPerDay + today.bonusNew);
  const showDone = ladder ? ladderRun == null : !currentItem && started;
  return (
    <>
      <div className="lesson-top"><BackLink to="/" label={t.home} /></div>
      <PageIntro title={mode === "endless" ? t.endlessTitle : t.practiceTitle} hint={mode === "endless" ? t.endlessHint : t.practiceHint}>
        {mode === "endless" && <button type="button" className="btn ghost small" onClick={() => { setMode("daily"); restart(); }}>{t.stop}</button>}
      </PageIntro>
      <div className="chips-row">
        <span className="pill"><Icon name="star" /> {t.newToday} <b>{today.newCards}/{newGoal}</b></span>
        <span className="pill"><Icon name="cards" /> {t.toReview} <b>{due}</b></span>
        <button type="button" className="pill link-pill" onClick={() => setAsking(true)}><Icon name="gear" /> {t.wordsPerDay}</button>
      </div>

      {(!chosen || asking) && (
        <Dialog title={t.amountTitle} onClose={chosen ? () => setAsking(false) : undefined}>
          <p className="muted">{t.amountSub}</p>
          <DailyAmountPicker onDone={() => { setAsking(false); restart(); }} />
        </Dialog>
      )}

      {chosen && ladder && ladderRun != null ? (
        <LadderSession key={ladderRun} onEmpty={ladderDone} />
      ) : currentItem ? (
        <PracticeCard key={`${currentItem.id}@${history.length}`} item={currentItem} style={style} onDone={finish} />
      ) : showDone && chosen ? (
        <div className="card empty">
          <div className="confetti" aria-hidden="true">🎉</div>
          <h2>{mode === "endless" ? t.nothingToPractise : t.doneToday}</h2>
          <p className="muted">{t.doneSummary(today.newCards, today.reviews)}</p>
          <div className="col narrow">
            {mode === "daily" && newPerDay != null && left > 0 && <button type="button" className="btn big" onClick={moreWords}>{t.learnMore(5)}</button>}
            {knownCount > 0 && mode === "daily" && <button type="button" className="btn ghost" onClick={goEndless}><Icon name="infinity" /> {t.keepPractising}</button>}
            <button type="button" className="btn ghost" onClick={() => setAsking(true)}>{t.changeAmount}</button>
            <Link className="link" to="/">{t.backHome}</Link>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Advanced style (daily) and endless practice: one card. */
function PracticeCard({ item, style, onDone }: { item: SessionItem; style: LearningStyle; onDone: () => void }) {
  const card = useApp((s) => s.cards[item.id]);
  const entry: IndexedEntry | undefined = findEntry(cardText(item.id));
  if (!entry) return <MissingEntry onDone={onDone} />;
  if (style === "beginner" && card && card.stage >= 1) {
    // Endless practice in beginner style: the exercise of the word's stage, not graded.
    const ex = exerciseFor(card.stage, { style, metToday: card.metOn === dayKey() });
    if (ex === "listen" || ex === "read" || ex === "chooseDe") return <LadderChoice entry={entry} mode={ex} graded={false} onAnswer={onDone} />;
    if (ex === "build") return <BuildWord entry={entry} onAnswer={onDone} />;
    return <Recall entry={entry} grade={false} onDone={onDone} />;
  }
  if (item.kind === "new") return <NewWord entry={entry} onDone={onDone} />;
  if (item.kind === "check") return <ChooseMeaning entry={entry} grade onDone={onDone} />;
  const look = card ? styleFor(card) : "listen";
  return look === "listen"
    ? <ChooseMeaning entry={entry} grade={item.kind === "review"} onDone={onDone} />
    : <Recall entry={entry} grade={item.kind === "review"} onDone={onDone} />;
}

function MissingEntry({ onDone }: { onDone: () => void }) {
  useEffect(() => { onDone(); }, [onDone]);
  return null;
}
