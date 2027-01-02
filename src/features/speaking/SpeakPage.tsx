/**
 * #/speak — pronunciation drills (U4.1): today's weakest sound (from the skill log) or a sound the learner
 * picks; 6 short items, each through the pronunciation loop. Results feed the skill log (sound tags).
 */
import { useState } from "react";
import { useSearchParams } from "react-router";
import { dailyDrill, DRILLS, drillItems, type DrillId } from "../../domain/pronunciation";
import { exerciseTags } from "../../domain/skills";
import { useDevice } from "../../services/device";
import { useApp } from "../../store";
import { nextStepFor } from "../../store/selectors";
import { taughtEntries } from "../../store/taught";
import { CompletionCard } from "../next/CompletionCard";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ProgressBar } from "../../shared/ui/Progress";
import { PronLoop } from "./PronLoop";
import { useHandsFree } from "./useAutoMic";

export function SpeakPage() {
  const t = useT();
  const today = useApp((s) => dailyDrill(s.skills));
  const auto = useHandsFree();
  const setPrefs = useDevice((s) => s.setPrefs);
  // #/speak?start=today (Today's plan, finish screens): straight into today's drill, no extra tap
  const [params] = useSearchParams();
  const [drill, setDrill] = useState<DrillId | null>(() => (params.get("start") === "today" ? [today, ...DRILLS.map((d) => d.id)].find((d) => d && ready(d)) ?? null : null));
  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.pronTitle} hint={t.pronHint} />
      <label className="card micmode">
        <input type="checkbox" checked={auto} onChange={(e) => setPrefs({ handsFree: e.target.checked })} />
        <span><b>{t.micAuto}</b><small className="muted">{auto ? t.micAutoOn : t.micAutoOff}</small></span>
      </label>
      {drill ? <Drill key={drill} drill={drill} onExit={() => setDrill(null)} /> : (
        <>
          {today && ready(today) && (
            <button type="button" className="card goalcard drillstart" onClick={() => setDrill(today)}>
              <Icon name="mic" />
              <span><b>{t.pronToday}</b><small>{t.drill[today]}</small></span>
              <Icon name="arrow" className="flip go" />
            </button>
          )}
          <h2 className="sectionh">{t.pronPick}</h2>
          {DRILLS.some((d) => !ready(d.id)) && <p className="small muted">{t.drillLater}</p>}
          <div className="drillgrid">
            {DRILLS.map((d) => <button key={d.id} type="button" className="chip drillchip" disabled={!ready(d.id)} onClick={() => setDrill(d.id)}>{t.drill[d.id]}</button>)}
          </div>
        </>
      )}
    </>
  );
}

/** Enough words already shown to practise this sound. */
const ready = (d: DrillId) => drillItems(d, taughtEntries()).length >= 2;

function Drill({ drill, onExit }: { drill: DrillId; onExit: () => void }) {
  const t = useT();
  const recordExercise = useApp((s) => s.recordExercise);
  const markPlanDone = useApp((s) => s.markPlanDone);
  const [items] = useState(() => drillItems(drill, taughtEntries()));
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  if (i >= items.length) {
    return (
      <CompletionCard title={t.drillDone} stats={[t.sumAnswers(right, items.length)]} step={nextStepFor(useApp.getState())}>
        <p><button type="button" className="btn ghost small" onClick={onExit}>{t.drillAgain}</button></p>
      </CompletionCard>
    );
  }
  const item = items[i];
  return (
    <>
      <p className="eyebrow">{t.drill[drill]}</p>
      <ProgressBar value={i / items.length} />
      <PronLoop key={item.de} item={item} drill={drill} onDone={(ok) => {
        recordExercise(`drill:${drill}#${item.de}`, ok, { tags: exerciseTags({ type: "speak", text: item.de }) });
        if (ok) setRight((r) => r + 1);
        if (i + 1 >= items.length) markPlanDone("speak"); // also without a microphone (self-check)
        setI(i + 1);
      }} />
    </>
  );
}
