import type { ReactNode } from "react";
import { audio } from "../../services/audio";
import { useKeys } from "../../shared/hooks/useKeys";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { ActionBar } from "./ActionBar";

/**
 * Result of an answer, shown in the bottom bar where the learner's thumb
 * already is: right/wrong, the correct answer (playable), why, and Continue.
 */
export function FeedbackSheet({ ok, title, solution, children, onContinue, label, autoFocus = true }: {
  ok: boolean;
  title?: ReactNode;
  solution?: string;
  children?: ReactNode;
  onContinue: () => void;
  label?: string;
  /** Focus Continue when shown (default). Off for previews (#/dev/design) so the page doesn't jump. */
  autoFocus?: boolean;
}) {
  const t = useT();
  useKeys({ Enter: onContinue });
  return (
    <ActionBar tone={ok ? "ok" : "no"}>
      <div className="fbhead" role="status" aria-live="polite">
        <Icon name={ok ? "check" : "x"} /><b>{title ?? (ok ? t.correct : t.wrong)}</b>
      </div>
      {solution && (
        <p className="fbsol">
          {t.answer} <b lang="de" dir="ltr">{solution}</b>
          <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(solution)}><Icon name="play" /></button>
        </p>
      )}
      {children}
      <button className={`btn big ${ok ? "go" : "warn"}`} autoFocus={autoFocus} onClick={onContinue}>{label ?? t.cont} <Icon name="arrow" className="flip" /></button>
    </ActionBar>
  );
}
