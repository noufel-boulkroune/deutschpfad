/**
 * "I already know this" — the small sheet for a lesson or a whole Stunde: "Skip" or "Quick check
 * first", plus "Add these words to my review" (off by default). Also the "Skipped" badge and its
 * undo sheet ("Study this lesson"). Skipped lessons count as finished (domain/lessonStatus.ts).
 */
import { useState } from "react";
import { useNavigate } from "react-router";
import { getLesson, getUnit, lessonCardIds } from "../../content";
import { isFinished } from "../../domain/lessonStatus";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Dialog } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import { toast } from "../../shared/ui/toast";
import { unitLabel } from "../course/unitLabel";

export type SkipKind = "lesson" | "unit";

/** The lessons a skip / quick check is about: the lesson, or the Stunde's lessons not finished yet. */
export function skipTargets(kind: SkipKind, id: string, lessons: Record<string, { done?: boolean; skipped?: number } | undefined>): string[] {
  if (kind === "lesson") return getLesson(id) ? [id] : [];
  return (getUnit(id)?.lessons ?? []).map((l) => l.id).filter((x) => !isFinished(lessons[x]));
}

/** Card ids of the lessons' words and phrases. */
export const itemsOf = (ids: readonly string[]) => ids.flatMap((id) => { const p = getLesson(id); return p ? lessonCardIds(p.lesson).all : []; });

export function SkipSheet({ kind, id, onClose }: { kind: SkipKind; id: string; onClose: () => void }) {
  const t = useT();
  const L = useL();
  const navigate = useNavigate();
  const lessons = useApp((s) => s.lessons);
  const skipLessons = useApp((s) => s.skipLessons);
  const [words, setWords] = useState(false);
  const ids = skipTargets(kind, id, lessons);
  const unit = kind === "unit" ? getUnit(id) : undefined;
  const title = unit ? t.skipTitleUnit(unitLabel(unit, L)) : t.skipTitleLesson;

  const skip = () => {
    skipLessons(ids, words ? itemsOf(ids) : undefined);
    toast(t.lessonsSkipped(ids.length));
    onClose();
  };
  const check = () => { onClose(); navigate(`/quick/${kind}/${id}${words ? "?words=1" : ""}`); };

  return (
    <Dialog title={title} onClose={onClose}>
      <p className="muted">{t.skipText}</p>
      <label className="toggle">
        <input type="checkbox" checked={words} onChange={(e) => setWords(e.target.checked)} />
        <span><b>{t.skipAddWords}</b><small className="muted">{t.skipAddWordsHint}</small></span>
      </label>
      <button type="button" className="btn big" onClick={skip}>{t.skipBtn} <Icon name="arrow" className="flip" /></button>
      <button type="button" className="btn ghost" onClick={check}><Icon name="target" /> {t.quickCheckBtn}</button>
      <button type="button" className="link" onClick={onClose}>{t.close}</button>
    </Dialog>
  );
}

/** Undo a skip: back to "not started"; nothing else changes. */
export function UnskipSheet({ lessonId, onClose, onStudy }: { lessonId: string; onClose: () => void; onStudy?: () => void }) {
  const t = useT();
  const unskip = useApp((s) => s.unskipLesson);
  const title = getLesson(lessonId)?.lesson.title ?? "";
  return (
    <Dialog title={t.skippedTitle} onClose={onClose}>
      <p><b lang="de" dir="ltr">{title}</b></p>
      <p className="muted">{t.skippedText}</p>
      <button type="button" className="btn big" onClick={() => { unskip(lessonId, itemsOf([lessonId])); onClose(); onStudy?.(); }}>{t.studyThis} <Icon name="arrow" className="flip" /></button>
      <button type="button" className="link" onClick={onClose}>{t.close}</button>
    </Dialog>
  );
}

/** "Skip this Stunde" (hidden when every lesson of it is finished). */
export function SkipUnitButton({ unitId }: { unitId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const left = useApp((s) => skipTargets("unit", unitId, s.lessons).length);
  if (!left) return null;
  return (
    <>
      <button type="button" className="btn small ghost skipbtn" onClick={() => setOpen(true)}>{t.skipUnitClear}</button>
      {open && <SkipSheet kind="unit" id={unitId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The tappable "Skipped" badge on a lesson row. */
export function SkippedBadge({ lessonId }: { lessonId: string }) {
  const t = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="badge skipped" aria-label={`${t.skippedBadge}: ${getLesson(lessonId)?.lesson.title ?? ""}`} onClick={() => setOpen(true)}>{t.skippedBadge}</button>
      {open && <UnskipSheet lessonId={lessonId} onClose={() => setOpen(false)} onStudy={() => navigate(`/lesson/${lessonId}`)} />}
    </>
  );
}
