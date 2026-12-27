/**
 * The player bar for multi-line audio. Lives inside the bottom ActionBar (thumb reach).
 * Media controls keep their left-to-right order in Arabic too (dir="ltr" on the row), like every
 * media player; labels and the line counter follow the page language.
 */
import type { ReactNode } from "react";
import { lineCounter } from "../../domain/playlist";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import type { Playlist } from "./usePlaylist";

/** `extra`: a small control next to the speed chip (e.g. the dialogue's "Text" toggle). */
export function PlayerBar({ pl, label, extra }: { pl: Playlist; label?: string; extra?: ReactNode }) {
  const t = useT();
  const playing = pl.pos.status === "playing";
  const c = lineCounter(pl.pos, pl.count);
  const atEnd = pl.pos.index != null && pl.pos.index >= pl.count - 1;
  return (
    <div className="playerbar" role="group" aria-label={label ?? t.player.label}>
      <div className="pb-info">
        <span className="pb-line" aria-live="polite">{c ? t.player.line(c.line, c.of) : label ?? t.player.ready(pl.count)}</span>
        <span className="pb-tools">
        {extra}
        <button type="button" dir="ltr" className={`chip pb-speed ${pl.speed !== 1 ? "on" : ""}`} aria-pressed={pl.speed !== 1} onClick={pl.toggleSpeed} title={t.player.speedHint}>
          {pl.speed === 1 ? "1×" : "0.75×"}<span className="sr-only"> {t.player.speedHint}</span>
        </button>
        </span>
      </div>
      <div className="pb-ctrls" dir="ltr">
        <button type="button" className="pb-btn" aria-label={t.player.prev} title={t.player.prev} onClick={pl.prev} disabled={pl.pos.index == null || pl.pos.index === 0}><Icon name="prev" /></button>
        <button type="button" className="pb-btn" aria-label={t.player.replay} title={t.player.replay} onClick={pl.replay} disabled={pl.pos.index == null}><Icon name="replay" /></button>
        <button type="button" className="pb-main" data-player="toggle" aria-label={playing ? t.player.pause : t.player.play} title={playing ? t.player.pause : t.player.play} onClick={() => (playing ? pl.pause() : pl.play())}>
          <Icon name={playing ? "pause" : "play"} />
        </button>
        <button type="button" className="pb-btn" aria-label={t.player.next} title={t.player.next} onClick={pl.next} disabled={atEnd}><Icon name="next" /></button>
        <button type="button" className="pb-btn" data-player="stop" aria-label={t.player.stop} title={t.player.stop} onClick={pl.stop} disabled={pl.pos.status === "idle"}><Icon name="stop" /></button>
      </div>
    </div>
  );
}
