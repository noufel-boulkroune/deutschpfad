/**
 * The guided path. One block of about 5 minutes at a time; after each block the learner
 * picks "Continue" (the site chooses the next step) or "Finish". Stop any time: every answer is
 * saved as you go. No daily limit, no lock.
 *
 * Routes: #/continue (the path), #/practice/review, #/practice/pack/:id, #/practice/topic/:id
 * (start with that block, then carry on with the path).
 */
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { findEntry, getLesson, getPack, getTopics } from "../../content";
import { packOpen } from "../../store/ready";
import type { Block, BlockKind } from "../../domain/path";
import { REVIEW_MAX } from "../../domain/path";
import { cardText } from "../../domain/cards";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { dueCardIds, knownCardIds, nextBlockFor, nextStepFor, newWordsInfo, reviewReadyIds } from "../../store/selectors";
import type { NextStep } from "../../domain/nextStep";
import { LessonParts } from "../next/LessonParts";
import { CompletionCard } from "../next/CompletionCard";
import { useL, useT } from "../../shared/i18n";
import { blockLabel } from "./blockLabel";
import { Icon } from "../../shared/ui/Icon";
import { PlayButton } from "../../shared/ui/Say";
import { AskAI } from "../ai/AskAI";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { BlockView, type BlockSummary } from "./BlockView";

export function StudyPage() {
  return <Study key="path" start={null} />;
}

/** #/practice/review · #/practice/pack/:id · #/practice/topic/:id */
export function StartBlockPage() {
  const { kind = "", id = "" } = useParams();
  const s = useApp.getState();
  let start: Block;
  if (kind === "review") {
    const ready = reviewReadyIds(s);
    const due = ready.length ? ready : dueCardIds(s);
    start = due.length ? { kind: "review", ids: due.slice(0, REVIEW_MAX) } : { kind: "free", ids: knownCardIds(s).slice(0, REVIEW_MAX) };
    if (start.kind === "free" && !start.ids.length) return <Navigate to="/continue" replace />;
  } else if (kind === "pack" && getPack(id)) {
    if (!packOpen(s, id)) return <Navigate to="/practice" replace />;
    start = { kind: "pack", packId: id };
  } else if (kind === "topic") {
    const topic = getTopics().find((x) => x.id === id);
    if (!topic) return <Navigate to="/practice" replace />;
    const per = newWordsInfo(s).perBlock;
    const all = [...new Set(topic.words.flatMap((w) => findEntry(w.de)?.id ?? []))];
    const ids = all.filter((cid) => (s.cards[cid]?.stage ?? 0) === 0).slice(0, per);
    start = ids.length ? { kind: "learn", topicId: topic.id, ids } : { kind: "free", ids: all.filter((cid) => (s.cards[cid]?.stage ?? 0) >= 1).slice(0, REVIEW_MAX) };
  } else {
    return <Navigate to="/practice" replace />;
  }
  return <Study key={`${kind}:${id}`} start={start} />;
}

function Study({ start }: { start: Block | null }) {
  const t = useT();
  const L = useL();
  const logBlock = useApp((s) => s.logBlock);
  const [last, setLast] = useState<BlockKind | null>(null);
  const [block, setBlock] = useState<Block>(() => start ?? nextBlockFor(useApp.getState(), null));
  const [done$, setDone] = useState<{ summary: BlockSummary; seconds: number; step: NextStep; block: Block } | null>(null);
  /** "Next: …" (2 s) before the next set of the same lesson; "Stay here" shows the completion card. */
  const [auto, setAuto] = useState<Block | null>(null);
  const [n, setN] = useState(0);
  const startedAt = useRef(Date.now());

  const done = (s: BlockSummary) => {
    audio.stop();
    if (s.straightOn) { next(block.kind); return; }
    const seconds = (Date.now() - startedAt.current) / 1000;
    logBlock(seconds, block.kind);
    setLast(block.kind);
    // (a review block counts as today's Review: domain/progress.ts — missed words come back later, not in a loop now)
    const step = nextStepFor(useApp.getState(), { finished: block, lessonDone: s.lessonDone });
    setDone({ summary: s, seconds, step, block });
    setAuto(step.kind === "auto" ? step.block : null);
    window.scrollTo({ top: 0 });
  };
  const next = (after: BlockKind | null = last) => {
    audio.stop();
    setBlock(nextBlockFor(useApp.getState(), after));
    setDone(null);
    setAuto(null);
    setN((k) => k + 1);
    startedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  };

  /** "Go to review" from here: start a review block in place (the link would point at this same page). */
  const reviewAgain = () => {
    const s = useApp.getState();
    const ready = reviewReadyIds(s);
    const due = ready.length ? ready : dueCardIds(s);
    if (!due.length) { next(); return; }
    audio.stop();
    setBlock({ kind: "review", ids: due.slice(0, REVIEW_MAX) });
    setDone(null); setAuto(null); setN((k) => k + 1);
    startedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  };

  if (block.kind === "free" && !block.ids.length) return <NothingYet />;

  return (
    <>
      {/* Focus mode: ✕ leaves (progress is saved after every answer), no confirm needed. */}
      <div className="lesson-top"><Link className="backbtn closebtn" to="/" aria-label={t.nx.closeSaved} title={t.nx.closeSaved}><Icon name="x" /></Link></div>
      {done$ && auto ? (
        <AutoNext label={blockLabel(auto, t, L)} onGo={() => next()} onStay={() => setAuto(null)} />
      ) : done$ ? (
        <BlockDone {...done$} onLearn={() => next()} onReview={reviewAgain} />
      ) : (
        <>
          {block.kind !== "check" && <BlockHeader block={block} />}
          <BlockView key={n} block={block} onDone={done} />
        </>
      )}
    </>
  );
}

const AUTO_MS = 2000;

/** Short transition to the next set of the same lesson: goes on by itself after 2 s (not with reduced motion). */
function AutoNext({ label, onGo, onStay }: { label: { where: string; what: string }; onGo: () => void; onStay: () => void }) {
  const t = useT();
  const [reduce] = useState(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const go = useRef(onGo);
  useEffect(() => { go.current = onGo; });
  useEffect(() => { if (reduce) return; const id = setTimeout(() => go.current(), AUTO_MS); return () => clearTimeout(id); }, [reduce]);
  return (
    <>
      <section className="card autonext" aria-live="polite">
        <p className="upnext"><small>{t.nx.upNextAuto}</small> <b dir="auto">{label.what}</b>{label.where && <span className="muted" dir="auto"> · {label.where}</span>}</p>
        {!reduce && <div className="autobar" aria-hidden="true"><span style={{ animationDuration: `${AUTO_MS}ms` }} /></div>}
      </section>
      <ActionBar>
        <BarRow>
          <button type="button" className="btn big ghost" data-stay onClick={onStay}>{t.nx.stayHere}</button>
          <button type="button" className="btn big grow" data-primary onClick={onGo}>{t.nx.goNow} <Icon name="arrow" className="flip" /></button>
        </BarRow>
      </ActionBar>
    </>
  );
}

function BlockHeader({ block }: { block: Block }) {
  const t = useT();
  const L = useL();
  const { where, what } = blockLabel(block, t, L);
  return (
    <div className="lt-title">
      <small dir="auto">{where || t.block.path}</small>
      <b>{what}</b>
      {"lessonId" in block && block.lessonId && <LessonParts lessonId={block.lessonId} />}
    </div>
  );
}

/** End of a learning block: the German the learner can now say (no XP — owner decision), each playable. */
function CanSay({ block }: { block: Block }) {
  const t = useT();
  if (block.kind !== "learn" && block.kind !== "phrases") return null;
  const items = block.ids.slice(0, 4).map(cardText);
  if (!items.length) return null;
  return (
    <div className="cansay">
      <p className="small"><b>{t.nx.canSay}</b></p>
      <ul>{items.map((de) => <li key={de}><PlayButton text={de} label={`${t.listen}: ${de}`} /><span lang="de" dir="ltr">{de}</span></li>)}</ul>
    </div>
  );
}

function BlockDone({ summary, seconds, step, block, onLearn, onReview }: { summary: BlockSummary; seconds: number; step: NextStep; block: Block; onLearn: () => void; onReview: () => void }) {
  const t = useT();
  const lesson = summary.lessonDone ? getLesson(summary.lessonDone)?.lesson : undefined;
  const lessonId = "lessonId" in block ? block.lessonId : undefined;
  const unitId = lessonId ? getLesson(lessonId)?.unit.id : undefined;
  const stats = [
    summary.newWords ? t.sumNew(summary.newWords) : "",
    summary.answers ? t.sumAnswers(summary.correct, summary.answers) : "",
    summary.answers ? t.nx.sumMistakes(summary.answers - summary.correct) : "",
    summary.score != null ? t.sumScore(summary.score) : "",
    t.nx.sumMinutes(Math.max(1, Math.round(seconds / 60))),
  ].filter(Boolean);
  return (
    <CompletionCard
      title={lesson ? t.lessonDone : t.blockDone}
      subtitle={lesson && <p lang="de" dir="ltr"><b>{lesson.title}</b></p>}
      stats={stats}
      step={step}
      mapUnit={unitId}
      onLearn={onLearn}
      onReview={onReview}
    >
      {lessonId && !lesson && <LessonParts lessonId={lessonId} finished />}
      <CanSay block={block} />
      <p className="muted small">{t.stopAnytime}</p>
      {lesson && <AskAI lesson={lesson} />}
    </CompletionCard>
  );
}

function NothingYet() {
  const t = useT();
  return (
    <div className="card empty">
      <p>{t.nothingToPractise}</p>
      <Link className="btn" to="/course">{t.course}</Link>
    </div>
  );
}
