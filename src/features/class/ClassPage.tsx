import { Link, useParams } from "react-router";
import { getLesson, getLevel } from "../../content";
import { isGermanText } from "../../domain/german";
import { audio } from "../../services/audio";
import { hasClassMaterials, useClass } from "../../services/class";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { unitLabel } from "../course/unitLabel";
import { ClassVideo } from "../videos/ClassVideo";
import { UnlockClass } from "../videos/UnlockClass";

export function ClassPage() {
  const { unit: unitId } = useParams();
  const t = useT();
  const L = useL();
  const cls = useClass();
  const units = getLevel()!.units;
  const u = units.find((x) => x.id === unitId) ?? units[1];

  // Tap a German line in the teacher's notes to hear it.
  const onNotesClick = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest("td, li");
    const text = el?.textContent?.trim();
    if (text && isGermanText(text)) void audio.play(text);
  };

  const video = cls.data?.videos[u.id];
  const notes = cls.data?.notes[u.id] ?? [];
  return (
    <>
      <div className="lesson-top">
        <Link className="backbtn" to="/me/class"><Icon name="back" className="flip-rtl" /> {t.meClass}</Link>
        <div className="lt-title"><small>{t.classMat}</small><b>{unitLabel(u, L)} · {L(u.name)}</b></div>
      </div>
      <div className="row gap wrap section">
        {u.lessons.map(({ id, label }) => (
          <Link key={id} className="chip" to={`/lesson/${id}`}>{label} · <span lang="de" dir="ltr">{getLesson(id)?.lesson.title}</span></Link>
        ))}
      </div>
      {!cls.data ? (
        <UnlockClass />
      ) : (
        <>
          {video && <ClassVideo unitId={u.id} title={`${unitLabel(u, L)} · ${L(u.name)}`} compact />}
          <Link className="btn big" to={`/session/${u.id}`}><Icon name="mic" /> {t.watchPractise}</Link>
          {notes.map((n, i) => (
            <details key={i} className="card notes" open={i === 0}>
              <summary><Icon name="doc" /> <b>{n.title}</b></summary>
              {/* Teacher's notes: converted from the teacher's own .docx files by tools/make_private.py */}
              <div className="notebody" dir="auto" onClick={onNotesClick} dangerouslySetInnerHTML={{ __html: n.html }} />
            </details>
          ))}
        </>
      )}
      <div className="row gap wrap unitnav">
        {units.filter((x) => hasClassMaterials(cls, x.id)).map((x) => (
          <Link key={x.id} className={`chip ${x.id === u.id ? "on" : ""}`} to={`/class/${x.id}`}>{x.number == null ? "Rev." : x.number}</Link>
        ))}
      </div>
    </>
  );
}
