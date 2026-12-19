import { Link } from "react-router";
import { getLesson, getLevel } from "../../content";
import { hasClassMaterials, useClass } from "../../services/class";
import { useApp } from "../../store";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo } from "./ClassVideo";
import { UnlockClass } from "./UnlockClass";

/** All class recordings in one place, in class order. */
export function VideosPage() {
  const t = useT();
  const L = useL();
  const cls = useClass();
  const lessons = useApp((s) => s.lessons);
  const units = getLevel()!.units.filter((u) => hasClassMaterials(cls, u.id));
  return (
    <>
      <PageIntro title={t.videos} hint={t.videosHint} />
      {!cls.ready ? null : !units.length ? (
        <div className="card empty"><Icon name="video" /><p>{t.noVideos}</p></div>
      ) : (
        <>
          {!cls.data && <UnlockClass />}
          {units.map((u) => {
            const video = cls.data?.videos[u.id];
            const notes = cls.data?.notes[u.id]?.length ?? 0;
            const done = u.lessons.every((l) => lessons[l.id]?.done);
            return (
              <section key={u.id} className="card unitvideo">
                <div className="row between">
                  <div><span className="unum">{unitLabel(u, L)}</span> <b>{u.number == null ? "" : L(u.name)}</b></div>
                  {done && <span className="badge good"><Icon name="check" /></span>}
                </div>
                {video ? <ClassVideo url={video} title={`${unitLabel(u, L)} · ${L(u.name)}`} /> : cls.data ? null : <p className="muted small"><Icon name="lock" /> {t.lockedShort}</p>}
                <Link className="btn big" to={`/session/${u.id}`}><Icon name="mic" /> {t.watchPractise}</Link>
                <div className="row gap wrap">
                  {u.lessons.map(({ id, label }) => (
                    <Link key={id} className="chip" to={`/lesson/${id}`}>{label} · <span lang="de" dir="ltr">{getLesson(id)?.lesson.title}</span></Link>
                  ))}
                  {notes > 0 && <Link className="chip" to={`/class/${u.id}`}><Icon name="doc" /> {t.notes}</Link>}
                </div>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
