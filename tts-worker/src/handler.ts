/**
 * GET /tts?text=…&rate=normal|slow → German audio (MP3; WAV for the mock).
 * Validation → CORS allow-list → cache (Cache API, then optional R2) → rate limit → provider.
 * All dependencies are injected so this runs in unit tests without Cloudflare.
 */
import { checkTtsText, ttsCacheMaterial, type TtsRate } from "../../src/domain/germanSpeech";
import type { Limiter } from "./ratelimit";
import { ProviderError, type Assessor, type TtsProvider } from "./providers";

export interface CacheLike {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
}
export interface BucketLike {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
}

/** Characters synthesised per UTC day across the whole Worker (protects the Azure quota from abuse). */
export interface Budget {
  /** Reserve `chars` for today; false when the daily budget is used up. */
  take(chars: number): Promise<boolean>;
}

/** Max upload: 30 s of 16 kHz mono 16-bit WAV ≈ 960 KB. */
export const MAX_ASSESS_BYTES = 1_000_000;

/** Read a request body, giving up past `max` bytes (works without Content-Length / with chunked uploads). */
export async function readCapped(req: Request, max: number): Promise<ArrayBuffer | null> {
  if (!req.body) return new ArrayBuffer(0);
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out.buffer;
}

export interface Deps {
  provider: TtsProvider;
  assessor?: Assessor | null;
  /** Daily budget for assessment, in seconds of audio (Azure bills speech recognition per audio second). */
  assessBudget?: Budget | null;
  budget?: Budget | null;
  voice: string;
  allowedOrigins: string[];
  cache: CacheLike | null;
  bucket: BucketLike | null;
  limiter: Limiter;
  /** Run work after the response (ctx.waitUntil in Workers). */
  defer: (p: Promise<unknown>) => void;
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

/** The calling site: Origin header (fetch/CORS) or the Referer's origin (<audio src>). */
export function callerOrigin(req: Request): string | null {
  const o = req.headers.get("Origin");
  if (o && o !== "null") return o;
  const r = req.headers.get("Referer");
  if (!r) return null;
  try { return new URL(r).origin; } catch { return null; }
}

/**
 * A person opened a /tts link in a browser tab (e.g. from an AI chat via the MCP `pronounce` tool).
 * Browsers set these headers themselves and pages can't fake them, so other sites still can't
 * embed our audio; rate limit and daily budget still apply.
 */
export const isLinkOpen = (req: Request) =>
  req.method === "GET" && req.headers.get("Sec-Fetch-Mode") === "navigate" && req.headers.get("Sec-Fetch-Dest") === "document";

const corsHeaders = (origin: string): Record<string, string> => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
});

/**
 * Answer byte-range requests (Safari/iOS <audio> needs 206 responses).
 * "bytes=a-b" / "bytes=a-" / "bytes=-n" → [start, end] inclusive, or null if invalid.
 */
export function parseRange(header: string | null, size: number): [number, number] | null {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number, end: number;
  if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
  return start <= end && start < size ? [start, end] : null;
}

function audioResponse(req: Request, body: ArrayBuffer, headers: Record<string, string>): Response {
  const h = { ...headers, "Accept-Ranges": "bytes" };
  const range = req.headers.get("Range");
  if (!range) return new Response(body, { status: 200, headers: { ...h, "Content-Length": String(body.byteLength) } });
  const r = parseRange(range, body.byteLength);
  if (!r) return new Response(null, { status: 416, headers: { ...h, "Content-Range": `bytes */${body.byteLength}` } });
  const [a, b] = r;
  return new Response(body.slice(a, b + 1), { status: 206, headers: { ...h, "Content-Range": `bytes ${a}-${b}/${body.byteLength}`, "Content-Length": String(b - a + 1) } });
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === "/health") return json(200, { ok: true, provider: deps.provider.id, voice: deps.voice, assess: !!deps.assessor }, { "Access-Control-Allow-Origin": "*" });
  if (url.pathname === "/assess") return handleAssess(req, url, deps);
  if (url.pathname !== "/tts") return json(404, { error: "not found" });

  const origin = callerOrigin(req);
  const allowed = !!origin && deps.allowedOrigins.includes(origin);
  if (!allowed && !isLinkOpen(req)) return json(403, { error: "origin not allowed" });
  const cors: Record<string, string> = allowed ? corsHeaders(origin) : {};
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET") return json(405, { error: "GET only" }, cors);

  const check = checkTtsText(url.searchParams.get("text") ?? "");
  if (!check.ok) return json(400, { error: check.reason }, cors);
  const rateParam = url.searchParams.get("rate") ?? "normal";
  if (rateParam !== "normal" && rateParam !== "slow") return json(400, { error: "rate must be normal or slow" }, cors);
  const rate: TtsRate = rateParam;

  const key = await sha256Hex(ttsCacheMaterial(deps.provider.id, deps.voice, rate, check.text));
  const cacheReq = new Request(`https://tts-cache.internal/${key}`);
  const audioHeaders = { ...cors, "Content-Type": deps.provider.contentType, "Cache-Control": "public, max-age=31536000, immutable" };

  const cached = await deps.cache?.match(cacheReq);
  if (cached) return audioResponse(req, await cached.arrayBuffer(), { ...audioHeaders, "X-Cache": "HIT" });

  const stored = await deps.bucket?.get(key);
  if (stored) {
    const body = await stored.arrayBuffer();
    if (deps.cache) deps.defer(deps.cache.put(cacheReq, new Response(body.slice(0), { headers: audioHeaders })));
    return audioResponse(req, body, { ...audioHeaders, "X-Cache": "R2" });
  }

  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await deps.limiter(ip))) return json(429, { error: "too many new clips, try again in a minute" }, { ...cors, "Retry-After": "60" });
  if (deps.budget && !(await deps.budget.take(check.text.length))) return json(429, { error: "daily audio budget used up" }, { ...cors, "Retry-After": "3600" });

  let audio: ArrayBuffer;
  try {
    audio = await deps.provider.synthesize({ text: check.text, rate, voice: deps.voice });
  } catch (e) {
    const status = e instanceof ProviderError ? e.status : 502;
    return json(status, { error: "tts failed" }, cors); // never echo provider details or keys
  }
  if (deps.cache) deps.defer(deps.cache.put(cacheReq, new Response(audio.slice(0), { headers: audioHeaders })));
  if (deps.bucket) deps.defer(deps.bucket.put(key, audio.slice(0), { httpMetadata: { contentType: deps.provider.contentType } }));
  return audioResponse(req, audio, { ...audioHeaders, "X-Cache": "MISS" });
}

/**
 * POST /assess?text=<German reference> with a 16 kHz mono WAV body → { assessment }.
 * The recording is passed to the provider and never stored or logged.
 */
async function handleAssess(req: Request, url: URL, deps: Deps): Promise<Response> {
  const origin = callerOrigin(req);
  if (!origin || !deps.allowedOrigins.includes(origin)) return json(403, { error: "origin not allowed" });
  const cors = corsHeaders(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { error: "POST only" }, cors);
  if (!deps.assessor) return json(501, { error: "assessment not configured" }, cors);
  const check = checkTtsText(url.searchParams.get("text") ?? "");
  if (!check.ok) return json(400, { error: check.reason }, cors);
  if (!/^audio\/wav/i.test(req.headers.get("Content-Type") ?? "")) return json(415, { error: "send audio/wav (16 kHz mono)" }, cors);
  const declared = Number(req.headers.get("Content-Length") ?? 0);
  if (declared > MAX_ASSESS_BYTES) return json(413, { error: "recording too long (max 30 s)" }, cors);
  // Limit BEFORE reading the upload, so nobody can make us buffer large bodies for free.
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  if (!(await deps.limiter(ip))) return json(429, { error: "too many attempts, try again in a minute" }, { ...cors, "Retry-After": "60" });
  const wav = await readCapped(req, MAX_ASSESS_BYTES);
  if (!wav) return json(413, { error: "recording too long (max 30 s)" }, cors);
  if (wav.byteLength < 1000) return json(400, { error: "recording too short" }, cors);
  const seconds = Math.ceil(wav.byteLength / 32000); // 16 kHz × 16-bit mono
  if (deps.assessBudget && !(await deps.assessBudget.take(seconds))) return json(429, { error: "daily budget used up" }, { ...cors, "Retry-After": "3600" });
  try {
    const assessment = await deps.assessor.assess(wav, check.text);
    return json(200, { assessment }, { ...cors, "Cache-Control": "no-store" });
  } catch (e) {
    return json(e instanceof ProviderError ? e.status : 502, { error: "assessment failed" }, cors);
  }
}
