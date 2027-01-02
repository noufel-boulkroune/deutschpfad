/**
 * The first screen of a new topic: what you will learn, and one button. No quiz before teaching
 * (owner 2026-12-30); learners who already know it use "I already know this" instead.
 */
import { getLesson, lessonCardIds } from "../../content";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { ActionBar } from "../exercises/ActionBar";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo, useHasVideo } from "../videos/ClassVideo";

export function CheckBlock({ lessonId, onDone }: { lessonId: string; onDone: () => void }) {
  const t = useT();
  const L = useL();
  const placed = getLesson(lessonId)!;
  const topicCheck = useApp((s) => s.topicCheck);
  const items = lessonCardIds(placed.lesson).all;
  // A new Stunde starts here: its class video comes first, on the same screen.
  const firstOfUnit = placed.unit.lessons[0]?.id === lessonId;
  const hasVideo = useHasVideo(placed.unit.id);

  return (
    <>
      {firstOfUnit && hasVideo && (
        <>
          <p className="hint"><Icon name="video" /> {t.watchFirst}</p>
          <ClassVideo unitId={placed.unit.id} title={`${unitLabel(placed.unit, L)} · ${L(placed.unit.name)}`} compact />
        </>
      )}
      <section className="card checkask">
        <div className="eyebrow"><span dir="auto">{unitLabel(placed.unit, L)}</span></div>
        <h2 lang="de" dir="ltr">{placed.lesson.title}</h2>
        <p className="muted">{L(placed.lesson.subtitle)}</p>
        <div className="goal"><Icon name="star" /><div><small>{t.goal}</small><p><Rich text={L(placed.lesson.goal)} /></p></div></div>
      </section>
      <ActionBar sticky>
        <button type="button" className="btn big grow" onClick={() => { topicCheck(lessonId, "skip", items); onDone(); }}>{t.startLearning} <Icon name="arrow" className="flip" /></button>
      </ActionBar>
    </>
  );
}
