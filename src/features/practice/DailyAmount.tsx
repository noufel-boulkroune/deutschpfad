import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

export const AMOUNTS: (number | null)[] = [3, 5, 8, 10, 20, null];
/** Beginners learn best with a few words a day (batches of 3–5 from one topic). */
export const RECOMMENDED = 5;

/** Choose how many NEW words per day (null = as many as I want). Used in onboarding, practice and settings. */
export function DailyAmountPicker({ onDone }: { onDone?: () => void }) {
  const t = useT();
  const current = useApp((s) => s.settings.newPerDay);
  const chosen = useApp((s) => s.settings.newPerDayChosen);
  const setSettings = useApp((s) => s.setSettings);
  const pick = (n: number | null) => { setSettings({ newPerDay: n, newPerDayChosen: true }); onDone?.(); };
  return (
    <div className="amounts">
      {AMOUNTS.map((n) => (
        <button key={String(n)} type="button" className={`amount ${chosen && current === n ? "on" : ""}`} onClick={() => pick(n)}>
          <b>{n == null ? <Icon name="infinity" /> : n}</b>
          <span>{n == null ? t.amountUnlimited : t.amountWords(n)}{n === RECOMMENDED && <em className="rec"> · {t.recommended}</em>}</span>
          <small className="muted">{n == null ? t.amountUnlimitedSub : t.amountMinutes(Math.max(2, Math.round(n * 0.6 + 3)))}</small>
        </button>
      ))}
    </div>
  );
}
