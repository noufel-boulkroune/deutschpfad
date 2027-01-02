import { useState } from "react";
import { SupaError, type SupaErrorCode } from "../../services/sync/supabase";
import { useT } from "../../shared/i18n";

/** Runs an auth action; resolves with its result, or undefined after showing the error. */
export function useAuthAction() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<SupaErrorCode | null>(null);
  async function run<T>(f: () => Promise<T>): Promise<T | undefined> {
    setBusy(true); setErr(null);
    try { return await f(); } catch (e) { setErr(e instanceof SupaError ? e.code : "other"); return undefined; } finally { setBusy(false); }
  }
  return { busy, run, err, errText: err ? t.authErr[err] : null };
}
