import { audio } from "../../services/audio";
import { usePlaying } from "../../shared/ui/Say";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

/** Round "play" + "slow" buttons for the bottom bar. */
export function AudioTools({ text }: { text: string }) {
  const t = useT();
  const playing = usePlaying(text);
  return (
    <>
      <button type="button" className={`roundbtn ${playing ? "playing" : ""}`} aria-label={t.listen} title={`${t.listen} (Space)`} onClick={() => void audio.play(text)}><Icon name="play" /></button>
      <button type="button" className="roundbtn" aria-label={t.slow} title={t.slow} onClick={() => void audio.play(text, { slow: true })}><Icon name="slow" /></button>
    </>
  );
}
