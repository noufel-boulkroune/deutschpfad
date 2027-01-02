import { useMemo } from "react";
import type { Lesson } from "../../content";
import { audio, useAudioState } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { allShow, Visual } from "../../shared/ui/Visual";
import { ExplainButton } from "../explain/Explain";
import { GoalBox, NextBar } from "./LessonPage";
import { PlayerBar } from "../audio/PlayerBar";
import { usePlaylist } from "../audio/usePlaylist";

export function WordsStep({ lesson, nextHref }: { lesson: Lesson; nextHref: string }) {
  const t = useT();
  const meaning = useMeaning();
  const playing = useAudioState((s) => s.playing);
  const items = useMemo(() => lesson.words.map((w) => ({ text: w.de, gapAfterMs: 350 })), [lesson]);
  const pl = usePlaylist(items);
  const active = pl.pos.status !== "idle";

  const pictures = allShow(lesson.words.map((w) => w.visual));
  return (
    <>
      <GoalBox lesson={lesson} />
      <div className="row end">
        <button type="button" className="btn ghost small" onClick={() => (active ? pl.stop() : pl.play(0))}>
          <Icon name={active ? "stop" : "play"} /> {active ? t.stop : t.playAll}
        </button>
      </div>
      {active && <div className="card pb-inline"><PlayerBar pl={pl} label={t.playAll} /></div>}
      <div className="wordgrid">
        {lesson.words.map((w) => (
          <div className="wordcell" key={w.de}>
            <button type="button" className={`word ${playing === w.de ? "playing" : ""}`} onClick={() => void audio.play(w.de)}>
              {pictures && <Visual v={w.visual} />}
              <b lang="de" dir="ltr">{w.de}</b>
              <span>{meaning(w)}</span>
              <Icon name="play" className="pl" />
            </button>
            <ExplainButton target={{ kind: "entry", entry: w }} lessonId={lesson.id} compact />
          </div>
        ))}
      </div>
      <NextBar to={nextHref} />
    </>
  );
}
