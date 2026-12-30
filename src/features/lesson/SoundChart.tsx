/**
 * Letters and sound rows: a chart to tap and repeat (they are never quiz words, domain/drill.ts).
 * "Hear and repeat" plays them one by one with a pause to say each back.
 */
import { useMemo } from "react";
import type { Entry } from "../../content";
import { shadowPause } from "../../domain/shadowing";
import { audio, useAudioState } from "../../services/audio";
import { useMeaning, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PlayerBar } from "../audio/PlayerBar";
import { usePlaylist } from "../audio/usePlaylist";

export function SoundChart({ items }: { items: Entry[] }) {
  const t = useT();
  const meaning = useMeaning();
  const playing = useAudioState((s) => s.playing);
  const lines = useMemo(() => items.map((x) => ({ text: x.de, gapAfterMs: shadowPause(audio.clipSeconds(x.de), 1) })), [items]);
  const pl = usePlaylist(lines, { endOnInterrupt: true });
  const active = pl.pos.status !== "idle";
  return (
    <section className="card soundchart">
      <h3>{t.chartTitle}</h3>
      <p className="muted small" dir="auto">{t.chartHint}</p>
      <div className="row end">
        <button type="button" className="btn ghost small" onClick={() => (active ? pl.stop() : pl.play(0))}>
          <Icon name={active ? "stop" : "play"} /> {active ? t.stop : t.chartPlay}
        </button>
      </div>
      {active && <div className="pb-inline"><PlayerBar pl={pl} label={t.chartPlay} /></div>}
      <div className="wordgrid">
        {items.map((x) => (
          <button key={x.de} type="button" className={`word ${x.de.length > 3 ? "wide" : ""} ${playing === x.de ? "playing" : ""}`} onClick={() => void audio.play(x.de)}>
            <b lang="de" dir="ltr">{x.de}</b>
            <span dir="auto">{meaning(x)}</span>
            <Icon name="play" className="pl" />
          </button>
        ))}
      </div>
    </section>
  );
}
