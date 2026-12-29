/**
 * Me → Class (#/me/class): the class code, all class recordings in class order (watch a Stunde here,
 * then practise it on its Stunde page) and the learner's own class links. Was the "Videos" tab.
 */
import { Link } from "react-router";
import { getLesson, getLevel } from "../../content";
import { forgetClass, useClass } from "../../services/class";
import { useDevice } from "../../services/device";
import { isFinished } from "../../domain/lessonStatus";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ListGroup, ListRow } from "../../shared/ui/ListRow";
import { BackLink } from "../../shared/ui/BackLink";
import { MyLinks } from "../me/MePage";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo } from "./ClassVideo";
import { UnlockClass } from "./UnlockClass";

export function VideosPage() {
  const t = useT();
  const L = useL();
  const cls = useClass();
  const own = useDevice((s) => s.videos);
  const lessons = useApp((s) => s.lessons);
  // Only real class sessions (Stunden + Revision): Grundlagen and Vorschau are the site's own units, with no class video.
  const units = getLevel()!.units.filter((u) => u.number != null || u.id === "rev");
  const needsCode = !cls.data && cls.lockedUnits.length > 0;
  // unlocked with a code on this device (not the owner's private copy, which has nothing to forget)
  const classCode = useApp((s) => s.classCode);
  const setClassCode = useApp((s) => s.setClassCode);
  const unlocked = !!cls.data && !!classCode;
  return (
    <>
      <BackLink to="/me" label={t.meTitle} />
      <PageIntro title={t.meClass} hint={t.classHint} />
      {needsCode && <UnlockClass />}
      {unlocked && (
        <p className="card row between" data-class="unlocked">
          <span><Icon name="check" /> {t.classUnlocked}</span>
          <button type="button" className="btn small ghost" data-forget-class onClick={() => { forgetClass(); setClassCode(null); }}>{t.classForget}</button>
        </p>
      )}
      {/* Locked: no wall of identical cards — the unlock form, then a compact list of the class sessions (Phase 8). */}
      {needsCode ? (
        <ListGroup>
          {units.map((u) => (
            <ListRow key={u.id} icon={u.lessons.every((l) => isFinished(lessons[l.id])) ? "done" : own[u.id] ? "video" : "mic"} title={<><bdi>{unitLabel(u, L)}</bdi>{u.number != null && <> · <bdi>{L(u.name)}</bdi></>}</>} sub={cls.lockedUnits.includes(u.id) && !own[u.id] ? t.classVideoNeedsCode : undefined} to={`/session/${u.id}`} />
          ))}
        </ListGroup>
      ) : units.map((u) => {
        const title = `${unitLabel(u, L)} · ${L(u.name)}`;
        const hasVideo = !!cls.data?.videos[u.id] || !!own[u.id];
        const notes = cls.data?.notes[u.id]?.length ?? 0;
        const done = u.lessons.every((l) => isFinished(lessons[l.id]));
        return (
          <section key={u.id} className="card unitvideo">
            <div className="row between">
              <div><span className="unum">{unitLabel(u, L)}</span> <b>{u.number == null ? "" : L(u.name)}</b></div>
              {done && <span className="badge good"><Icon name="check" /></span>}
            </div>
            <ClassVideo unitId={u.id} title={title} compact />
            <Link className="btn big" to={`/session/${u.id}`}>
              <Icon name={hasVideo ? "video" : "mic"} /> {hasVideo ? t.watchPractise : t.practiseUnit}
            </Link>
            <div className="row gap wrap">
              {u.lessons.map(({ id, label }) => (
                <Link key={id} className="chip" to={`/lesson/${id}`}>{label} · <span lang="de" dir="ltr">{getLesson(id)?.lesson.title}</span></Link>
              ))}
              {notes > 0 && <Link className="chip" to={`/class/${u.id}`}><Icon name="doc" /> {t.notes}</Link>}
              {!hasVideo && !cls.lockedUnits.includes(u.id) && <Link className="chip" to={`/session/${u.id}`}><Icon name="video" /> {t.videoAttach}</Link>}
            </div>
          </section>
        );
      })}
      <MyLinks />
    </>
  );
}
