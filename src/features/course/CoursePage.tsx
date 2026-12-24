import { Link } from "react-router";
import { DEFAULT_LEVEL, getLesson, getLevel, LEVELS } from "../../content";
import { hasClassMaterials, useClass } from "../../services/class";
import { useDevice } from "../../services/device";
import { useApp } from "../../store";
import { nextLesson } from "../../store/selectors";
import { useL, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { unitLabel } from "./unitLabel";

export function CoursePage() {
  const t = useT();
  const L = useL();
  const lessons = useApp((s) => s.lessons);
  const nl = useApp((s) => nextLesson(s));
  const videos = useDevice((s) => s.videos);
  const cls = useClass();
  const level = getLevel(DEFAULT_LEVEL)!;
  return (
    <>
      <PageIntro title={t.course} hint={t.courseHint} />
      <div className="levels">
        {LEVELS.map((lv) => (
          <button key={lv.id} type="button" className={`level ${lv.id === level.id ? "on" : ""}`} disabled={!lv.ready} title={lv.ready ? "" : t.comingSoon}>
            {lv.id}{!lv.ready && <Icon name="lock" />}
          </button>
        ))}
      </div>
      <p className="muted">{L(level.name)}</p>
      {level.units.map((u) => (
        <section className="unit" key={u.id}>
          <div className="unit-head">
            <div><span className="unum">{unitLabel(u, L)}</span><b>{u.number == null ? "" : L(u.name)}</b></div>
            <Link className="btn small videobtn" to={`/session/${u.id}`}><Icon name={videos[u.id] || hasClassMaterials(cls, u.id) ? "video" : "mic"} /> {videos[u.id] || hasClassMaterials(cls, u.id) ? t.watchPractise : t.practiseUnitShort}</Link>
          </div>
          <ol className="lessons">
            {u.lessons.map(({ id }) => {
              const p = getLesson(id);
              if (!p) return null;
              const st = lessons[id];
              const isNext = nl?.lesson.id === id;
              const state = st?.done ? "done" : st && st.step > 0 ? "doing" : "todo";
              return (
                <li key={id}>
                  <Link className={`lesson ${state} ${isNext ? "next" : ""}`} to={`/lesson/${id}`}>
                    <span className="num">{state === "done" ? <Icon name="check" /> : p.index}</span>
                    <span className="lt">
                      <small className="lek">{p.label}</small>
                      <b lang="de" dir="ltr">{p.lesson.title}</b>
                      <small>{L(p.lesson.subtitle)}</small>
                    </span>
                    <span className="ls">
                      {state === "done" ? <span className="badge good">{st!.best}%</span> : isNext ? <span className="badge">{state === "doing" ? t.inProgress : t.start}</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </>
  );
}
