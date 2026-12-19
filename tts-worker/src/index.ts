/** Cloudflare Worker entry: wires env bindings into the testable handler. */
import { handle, type BucketLike } from "./handler";
import { ProviderError, selectAssessor, selectProvider, type ProviderEnv } from "./providers";
import { bindingLimiter, memoryBudget, memoryLimiter, r2Budget, type BudgetBucket, type Limiter, type RateLimitBinding } from "./ratelimit";

interface Env extends ProviderEnv {
  ALLOWED_ORIGINS?: string;
  RATE_LIMIT_PER_MIN?: string;
  DAILY_CHAR_BUDGET?: string;
  DAILY_ASSESS_SECONDS?: string;
  AUDIO_CACHE?: BucketLike & BudgetBucket;
  RATE_LIMITER?: RateLimitBinding;
}

let fallbackLimiter: Limiter | null = null;
let fallbackBudget: ReturnType<typeof memoryBudget> | null = null;
let fallbackAssessBudget: ReturnType<typeof memoryBudget> | null = null;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    let provider, voice;
    try {
      ({ provider, voice } = selectProvider(env));
    } catch (e) {
      return new Response(JSON.stringify({ error: e instanceof ProviderError ? e.message : "config" }), { status: 500 });
    }
    fallbackLimiter ??= memoryLimiter(Number(env.RATE_LIMIT_PER_MIN ?? 60));
    const perDay = Number(env.DAILY_CHAR_BUDGET ?? 15000);
    fallbackBudget ??= memoryBudget(perDay);
    const assessSeconds = Number(env.DAILY_ASSESS_SECONDS ?? 600);
    fallbackAssessBudget ??= memoryBudget(assessSeconds);
    return handle(req, {
      provider,
      assessor: selectAssessor(env),
      voice,
      allowedOrigins: (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      cache: caches.default,
      bucket: env.AUDIO_CACHE ?? null,
      limiter: env.RATE_LIMITER ? bindingLimiter(env.RATE_LIMITER) : fallbackLimiter,
      budget: env.AUDIO_CACHE ? r2Budget(env.AUDIO_CACHE, perDay) : fallbackBudget,
      assessBudget: env.AUDIO_CACHE ? r2Budget(env.AUDIO_CACHE, assessSeconds, undefined, "assess-seconds") : fallbackAssessBudget,
      defer: (p) => ctx.waitUntil(p),
    });
  },
};
