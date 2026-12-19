import { create } from "zustand";
import { useT } from "../shared/i18n";

/** Set by the service worker when a new version is downloaded. */
export const useUpdate = create<{ apply: (() => void) | null }>(() => ({ apply: null }));

export function UpdateBanner() {
  const t = useT();
  const apply = useUpdate((s) => s.apply);
  if (!apply) return null;
  return (
    <div className="update" role="status">
      <span>{t.updateReady}</span>
      <button type="button" className="btn small" onClick={apply}>{t.reload}</button>
    </div>
  );
}
