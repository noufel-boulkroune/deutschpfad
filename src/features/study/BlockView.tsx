/**
 * One learning block of about 5 minutes. Which screen it shows depends on the block kind
 * (domain/path.ts). Calls onDone with a short summary when the block is finished.
 */
import { useEffect } from "react";
import { getLesson, lessonCardIds, type Lesson } from "../../content";
import { collectAudioTexts } from "../../content/audioTexts";
import { isDrillable } from "../../domain/drill";
import { completesLesson, type Block } from "../../domain/path";
import { buildPartQueue } from "../../domain/practice";
import { shortSession } from "../../domain/session";
import { audio } from "../../services/audio";
import { recognitionSupported } from "../../services/speech/recognizer";
import { useApp } from "../../store";
import { pathLesson } from "../../store/selectors";
import { ExerciseRunner } from "../exercises/ExerciseRunner";
import { GrammarStep } from "../lesson/GrammarStep";
import { SoundChart } from "../lesson/SoundChart";
import { PhrasesStep } from "../lesson/PhrasesStep";
import { usePractice } from "../lesson/practiceSession";
import { useT } from "../../shared/i18n";
import { CheckBlock } from "./CheckBlock";
import { PackBlock } from "./PackBlock";
import { WordBlock } from "./WordBlock";

/** The lesson's letters and sound rows, to tap and repeat (they are not quiz cards). */
function Chart({ lesson }: { lesson: Lesson }) {
  const items = [...lesson.words, ...lesson.phrases].filter((e) => !isDrillable(e.de));
  return items.length ? <SoundChart items={items} /> : null;
}

export interface BlockSummary {
  newWords: number;
  answers: number;
  correct: number;
  /** Score 0–100 of an exercise block. */
  score?: number;
  /** The block finished a whole lesson. */
  lessonDone?: string;
  /** Go straight on (no "Block done" screen): the topic check already showed its own result. */
  straightOn?: boolean;
}

export function BlockView({ block, onDone }: { block: Block; onDone: (s: BlockSummary) => void }) {
  const t = useT();
  const finishLessonBlock = useApp((s) => s.finishLessonBlock);
  const meetCard = useApp((s) => s.meetCard);
  const reset = usePractice((s) => s.reset);
  const lessonId = "lessonId" in block ? block.lessonId : undefined;
  const placed = lessonId ? getLesson(lessonId) : undefined;

  useEffect(() => {
    if (!placed) return;
    audio.preload(placed.lesson.id);
    audio.preloadTexts(collectAudioTexts([placed.lesson]).map((x) => x.text));
  }, [placed]);

  /** Mark a lesson block done; completes the lesson when it was the last one. */
  const lessonBlock = (id: string, extra: Partial<BlockSummary> = {}) => {
    if (!placed) return onDone({ newWords: 0, answers: 0, correct: 0, ...extra });
    const pl = pathLesson(placed.lesson.id)!;
    const progress = useApp.getState().lessons[placed.lesson.id];
    const complete = completesLesson(pl, progress?.blocks, id);
    finishLessonBlock(placed.lesson.id, id, { score: extra.score, complete, items: lessonCardIds(placed.lesson).all });
    onDone({ newWords: 0, answers: 0, correct: 0, ...extra, ...(complete ? { lessonDone: placed.lesson.id } : {}) });
  };

  switch (block.kind) {
    case "review":
    case "free":
      return <WordBlock due={block.ids} batch={[]} graded={block.kind === "review"} onDone={(r) => onDone({ newWords: 0, answers: r.answers, correct: r.correct })} />;
    case "learn":
      return <WordBlock due={[]} batch={block.ids} onDone={(r) => onDone({ newWords: r.met, answers: r.answers, correct: r.correct })} />;
    case "check":
      return <CheckBlock lessonId={block.lessonId} onDone={() => onDone({ newWords: 0, answers: 0, correct: 0, straightOn: true })} />;
    case "phrases": {
      if (!placed) return null;
      const phrases = placed.lesson.phrases.filter((p) => block.ids.some((id) => id.slice(2) === p.de));
      return (
        <>
          {block.part === 0 && <Chart lesson={placed.lesson} />}
          <p className="hint">{t.stepHint.phrases}</p>
          <PhrasesStep lesson={placed.lesson} phrases={phrases} onNext={() => { block.ids.forEach((id) => meetCard(id)); lessonBlock(`phrases:${block.part}`, { newWords: block.ids.length }); }} />
        </>
      );
    }
    case "grammar":
      if (!placed) return null;
      return (
        <>
          <p className="hint">{t.stepHint.grammar}</p>
          <GrammarStep lesson={placed.lesson} nextLabel={t.cont} onNext={() => lessonBlock("grammar")} />
        </>
      );
    case "practice": {
      if (!placed) return null;
      const key = `${placed.lesson.id}#part${block.part}`;
      return (
        <ExerciseRunner
          sessionKey={key}
          build={() => shortSession(placed.lesson, buildPartQueue(placed.lesson, block.part, { speaking: recognitionSupported() }), { speaking: recognitionSupported() })}
          onFinish={(score) => { reset(key); lessonBlock(`practice:${block.part}`, { score }); }}
        />
      );
    }
    case "pack":
      return <PackBlock packId={block.packId} onDone={(score) => onDone({ newWords: 0, answers: 0, correct: 0, score })} />;
  }
}
