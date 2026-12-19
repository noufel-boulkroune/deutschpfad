import { audio, useAudioState } from "../../services/audio";
import { useT } from "../i18n";
import { Icon } from "./Icon";

/** Is this text playing right now? */
export const usePlaying = (text: string) => useAudioState((s) => s.playing === text.trim());

/** Small round play button. */
export function PlayButton({ text, slow, label, className = "iconbtn sm" }: { text: string; slow?: boolean; label?: string; className?: string }) {
  const t = useT();
  const playing = usePlaying(text);
  return (
    <button type="button" className={`${className} ${playing ? "playing" : ""}`} aria-label={label ?? (slow ? t.slow : t.listen)} onClick={() => void audio.play(text, { slow })}>
      <Icon name={slow ? "slow" : "play"} />
    </button>
  );
}

/** Pill buttons "Listen" + "Slow". */
export function ListenButtons({ text }: { text: string }) {
  const t = useT();
  const playing = usePlaying(text);
  return (
    <>
      <button type="button" className={`pbtn ${playing ? "playing" : ""}`} onClick={() => void audio.play(text)}>
        <Icon name="play" /><span>{t.listen}</span>
      </button>
      <button type="button" className="pbtn" onClick={() => void audio.play(text, { slow: true })}>
        <Icon name="slow" /><span>{t.slow}</span>
      </button>
    </>
  );
}
