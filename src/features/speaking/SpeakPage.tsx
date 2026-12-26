/**
 * #/speak — pronunciation drills (U4.1): today's weakest sound (from the skill log) or a sound the learner
 * picks; 6 short items, each through the pronunciation loop. Results feed the skill log (sound tags).
 */
import { useState } from "react";
import { Link } from "react-router";
import { allEntries } from "../../content";
import { dailyDrill, DRILLS, drillItems, type DrillId } from "../../domain/pronunciation";
import { exerciseTags } from "../../domain/skills";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ProgressBar } from "../../shared/ui/Progress";
import { PronLoop } from "./PronLoop";

export function SpeakPage() {
  const t = useT();
  const today = useApp((s) => dailyDrill(s.skills));
  const [drill, setDrill] = useState<DrillId | null>(null);
  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.pronTitle} hint={t.pronHint} />
      {drill ? <Drill key={drill} drill={drill} onExit={() => setDrill(null)} /> : (
        <>
          {today && (
            <button type="button" className="card goalcard drillstart" onClick={() => setDrill(today)}>
              <Icon name="mic" />
              <span><b>{t.pronToday}</b><small lang="de">{t.drill[today]}</small></span>
              <Icon name="arrow" className="flip go" />
            </button>
          )}
          <h2 className="sectionh">{t.pronPick}</h2>
          <div className="drillgrid">
            {DRILLS.map((d) => <button key={d.id} type="button" className="chip drillchip" onClick={() => setDrill(d.id)}>{t.drill[d.id]}</button>)}
          </div>
        </>
      )}
    </>
  );
}

function Drill({ drill, onExit }: { drill: DrillId; onExit: () => void }) {
  const t = useT();
  const recordExercise = useApp((s) => s.recordExercise);
  const [items] = useState(() => drillItems(drill, allEntries()));
  const [i, setI] = useState(0);
  if (i >= items.length) {
    return (
      <div className="donebox">
        <div className="confetti" aria-hidden="true">🗣️</div>
        <h2>{t.drillDone}</h2>
        <div className="col">
          <button type="button" className="btn big" onClick={onExit}>{t.drillAgain}</button>
          <Link className="link" to="/practice">{t.practiceTitle}</Link>
        </div>
      </div>
    );
  }
  const item = items[i];
  return (
    <>
      <p className="eyebrow">{t.drill[drill]}</p>
      <ProgressBar value={i / items.length} />
      <PronLoop key={item.de} item={item} drill={drill} onDone={(ok) => {
        recordExercise(`drill:${drill}#${item.de}`, ok, { tags: exerciseTags({ type: "speak", text: item.de }) });
        setI(i + 1);
      }} />
    </>
  );
}
