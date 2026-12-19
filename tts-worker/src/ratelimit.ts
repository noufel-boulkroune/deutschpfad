/**
 * Per-IP limit on NEW clips (cache hits are free). Uses the Workers Rate Limiting
 * binding when configured, else a best-effort in-memory window per isolate.
 */
export type Limiter = (ip: string) => Promise<boolean>;

export function memoryLimiter(perMinute: number, now: () => number = Date.now): Limiter {
  const hits = new Map<string, number[]>();
  return async (ip) => {
    const t = now();
    const recent = (hits.get(ip) ?? []).filter((x) => t - x < 60_000);
    if (recent.length >= perMinute) { hits.set(ip, recent); return false; }
    recent.push(t);
    hits.set(ip, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => t - x < 60_000)) hits.delete(k); // drop idle IPs only
    return true;
  };
}

export interface RateLimitBinding { limit(o: { key: string }): Promise<{ success: boolean }> }
export const bindingLimiter = (b: RateLimitBinding): Limiter => async (ip) => (await b.limit({ key: ip })).success;

/** Daily character budget kept in R2 (one small JSON object per UTC day). Approximate under heavy concurrency. */
export interface BudgetBucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string): Promise<unknown>;
}
export function r2Budget(bucket: BudgetBucket, perDay: number, now: () => Date = () => new Date(), name = "budget") {
  return {
    async take(chars: number) {
      const key = `${name}/${now().toISOString().slice(0, 10)}.json`;
      const used = Number((await (await bucket.get(key))?.text()) ?? 0) || 0;
      if (used + chars > perDay) return false;
      await bucket.put(key, String(used + chars));
      return true;
    },
  };
}
/** Same budget in memory (per isolate) when no R2 bucket is bound. */
export function memoryBudget(perDay: number, now: () => Date = () => new Date()) {
  let day = "", used = 0;
  return {
    async take(chars: number) {
      const d = now().toISOString().slice(0, 10);
      if (d !== day) { day = d; used = 0; }
      if (used + chars > perDay) return false;
      used += chars;
      return true;
    },
  };
}
