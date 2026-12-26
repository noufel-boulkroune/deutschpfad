import { useEffect, useState } from "react";
import type { Lesson } from "../../content";
import { audio, useAudioState } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ExplainButton } from "../explain/Explain";
import { GoalBox, NextBar } from "./LessonPage";

export function WordsStep({ lesson, nextHref }: { lesson: Lesson; nextHref: string }) {
  const t = useT();
  const meaning = useMeaning();
  const playing = useAudioState((s) => s.playing);
  const [stopAll, setStopAll] = useState<null | (() => void)>(null);
  useEffect(() => () => stopAll?.(), [stopAll]);

  const toggleAll = () => {
    if (stopAll) { stopAll(); setStopAll(null); return; }
    const stop = audio.playAll(lesson.words.map((w) => w.de), () => setStopAll(null));
    setStopAll(() => stop);
  };

  return (
    <>
      <GoalBox lesson={lesson} />
      <div className="row end">
        <button type="button" className="btn ghost small" onClick={toggleAll}>
          <Icon name={stopAll ? "stop" : "play"} /> {stopAll ? t.stop : t.playAll}
        </button>
      </div>
      <div className="wordgrid">
        {lesson.words.map((w) => (
          <div className="wordcell" key={w.de}>
            <button type="button" className={`word ${playing === w.de ? "playing" : ""}`} onClick={() => void audio.play(w.de)}>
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
