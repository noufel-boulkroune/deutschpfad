/**
 * The guided path. One block of about 5 minutes at a time; after each block the learner
 * picks "Continue" (the site chooses the next step) or "Finish". Stop any time: every answer is
 * saved as you go. No daily limit, no lock.
 *
 * Routes: #/continue (the path), #/practice/review, #/practice/pack/:id, #/practice/topic/:id
 * (start with that block, then carry on with the path).
 */
import { useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { findEntry, getLesson, getPack, getTopics } from "../../content";
import type { Block, BlockKind } from "../../domain/path";
import { REVIEW_MAX } from "../../domain/path";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { dueCardIds, knownCardIds, nextBlockFor, newWordsInfo, reviewReadyIds } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { blockLabel } from "./blockLabel";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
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
  const navigate = useNavigate();
  const logBlock = useApp((s) => s.logBlock);
  const [last, setLast] = useState<BlockKind | null>(null);
  const [block, setBlock] = useState<Block>(() => start ?? nextBlockFor(useApp.getState(), null));
  const [summary, setSummary] = useState<BlockSummary | null>(null);
  const [n, setN] = useState(0);
  const startedAt = useRef(Date.now());

  const done = (s: BlockSummary) => {
    audio.stop();
    if (s.straightOn) { next(block.kind); return; }
    logBlock((Date.now() - startedAt.current) / 1000, block.kind);
    setLast(block.kind);
    setSummary(s);
    window.scrollTo({ top: 0 });
  };
  const next = (after: BlockKind | null = last) => {
    audio.stop();
    setBlock(nextBlockFor(useApp.getState(), after));
    setSummary(null);
    setN((k) => k + 1);
    startedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  };
  const finish = () => { audio.stop(); navigate("/"); };

  if (block.kind === "free" && !block.ids.length) return <NothingYet />;

  return (
    <>
      <div className="lesson-top"><BackLink to="/" label={t.back} /></div>
      {summary ? (
        <BlockDone summary={summary} upNext={nextBlockFor(useApp.getState(), last)} onContinue={() => next()} onFinish={finish} />
      ) : (
        <>
          {block.kind !== "check" && <BlockHeader block={block} />}
          <BlockView key={n} block={block} onDone={done} />
        </>
      )}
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
    </div>
  );
}

function BlockDone({ summary, upNext, onContinue, onFinish }: { summary: BlockSummary; upNext: Block; onContinue: () => void; onFinish: () => void }) {
  const t = useT();
  const L = useL();
  const lesson = summary.lessonDone ? getLesson(summary.lessonDone)?.lesson : undefined;
  const up = blockLabel(upNext, t, L);
  const parts = [
    summary.newWords ? t.sumNew(summary.newWords) : "",
    summary.answers ? t.sumAnswers(summary.correct, summary.answers) : "",
    summary.score != null ? t.sumScore(summary.score) : "",
  ].filter(Boolean);
  return (
    <>
      <section className="card blockdone" aria-live="polite">
        <div className="confetti" aria-hidden="true">🎉</div>
        <h2>{lesson ? t.lessonDone : t.blockDone}</h2>
        {lesson && <p lang="de" dir="ltr"><b>{lesson.title}</b></p>}
        {parts.length > 0 && <p className="muted">{parts.join(" · ")}</p>}
        <p className="upnext"><small>{t.upNext}</small> <b dir="auto">{up.what}</b>{up.where && <span className="muted" dir="auto"> · {up.where}</span>}</p>
        <p className="muted small">{t.stopAnytime}</p>
      </section>
      {lesson && <AskAI lesson={lesson} />}
      <ActionBar>
        <BarRow>
          <button type="button" className="btn big ghost" onClick={onFinish}>{t.finish}</button>
          <button type="button" className="btn big grow" onClick={onContinue} autoFocus>{t.cont} <Icon name="arrow" className="flip" /></button>
        </BarRow>
      </ActionBar>
    </>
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
