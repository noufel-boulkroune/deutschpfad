/**
 * Direct browser calls to the learner's own AI provider, with the learner's own key.
 * Checked 2026-12-24: all three APIs answer browser (CORS) requests —
 *   Claude   api.anthropic.com (the official SDK, which sends the browser opt-in header)
 *   OpenAI   api.openai.com/v1/responses (streamed)
 *   Gemini   generativelanguage.googleapis.com …:streamGenerateContent?alt=sse
 * The key goes to that provider's host only, never anywhere else, and is never logged.
 * Errors are mapped to a few codes; provider error text is not shown (it can echo request data).
 */
import { AI_PROVIDER_INFO, chatModels, type AiProviderId } from "../../domain/aiModels";
import { readSSE } from "./sse";

export interface ChatMessage { role: "user" | "assistant"; content: string }

export interface ChatRequest {
  model: string;
  system: string;
  messages: ChatMessage[];
  /** Called with the whole reply so far. */
  onText?: (text: string) => void;
  signal?: AbortSignal;
}

export type AiErrorCode = "auth" | "quota" | "model" | "refused" | "network" | "other";
export class AiError extends Error {
  constructor(public code: AiErrorCode) { super(`AI request failed: ${code}`); this.name = "AiError"; }
}

const codeOf = (status: number): AiErrorCode => (status === 401 || status === 403 ? "auth" : status === 429 || status === 402 ? "quota" : status === 404 ? "model" : "other");

async function call(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new AiError("network");
  }
  if (!res.ok) throw new AiError(codeOf(res.status));
  return res;
}

/** Thinking models (Claude Opus/Sonnet 5.x, Fable) can use the server-side refusal fallback. */
const claudeFallbackOk = (model: string) => /^claude-(opus|sonnet)-5|^claude-fable-/.test(model);

async function claudeClient(key: string) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  // The learner's own key in the learner's own browser: the SDK's browser opt-in.
  return { Anthropic, client: new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 }) };
}

async function claudeChat(key: string, r: ChatRequest): Promise<string> {
  const { Anthropic, client } = await claudeClient(key);
  try {
    let text = "";
    const stream = client.beta.messages.stream(
      {
        model: r.model,
        max_tokens: 8000,
        system: r.system,
        messages: r.messages,
        // Short tutor replies: medium effort, set explicitly.
        output_config: { effort: "medium" },
        ...(claudeFallbackOk(r.model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal: r.signal },
    );
    stream.on("text", (delta) => { text += delta; r.onText?.(text); });
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") throw new AiError("refused");
    const out = final.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return out || text;
  } catch (e) {
    if (e instanceof AiError || (e as Error)?.name === "AbortError") throw e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("auth");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("quota");
    if (e instanceof Anthropic.NotFoundError) throw new AiError("model");
    if (e instanceof Anthropic.APIConnectionError) throw new AiError("network");
    throw new AiError("other");
  }
}

async function claudeModels(key: string): Promise<string[]> {
  const { Anthropic, client } = await claudeClient(key);
  try {
    const ids: string[] = [];
    for await (const m of client.models.list({ limit: 100 })) ids.push(m.id);
    return ids;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("auth");
    if (e instanceof Anthropic.APIConnectionError) throw new AiError("network");
    throw new AiError("other");
  }
}

async function openaiChat(key: string, r: ChatRequest): Promise<string> {
  const res = await call(`${AI_PROVIDER_INFO.openai.origin}/v1/responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: r.model, instructions: r.system, input: r.messages, stream: true, max_output_tokens: 8000, store: false }),
    signal: r.signal,
  });
  let text = "";
  let failed: AiErrorCode | null = null;
  await readSSE(res.body!, (data) => {
    let ev: { type?: string; delta?: string; response?: { status?: string; incomplete_details?: { reason?: string } } };
    try { ev = JSON.parse(data); } catch { return; }
    if (ev.type === "response.output_text.delta" && ev.delta) { text += ev.delta; r.onText?.(text); }
    else if (ev.type === "response.refusal.delta") failed = "refused";
    else if (ev.type === "response.failed" || ev.type === "error") failed = "other";
  });
  if (failed && !text) throw new AiError(failed);
  return text;
}

async function openaiModels(key: string): Promise<string[]> {
  const res = await call(`${AI_PROVIDER_INFO.openai.origin}/v1/models`, { headers: { Authorization: `Bearer ${key}` } });
  const j = (await res.json()) as { data?: { id: string }[] };
  return (j.data ?? []).map((m) => m.id);
}

async function geminiChat(key: string, r: ChatRequest): Promise<string> {
  const model = encodeURIComponent(r.model.replace(/^models\//, ""));
  const res = await call(`${AI_PROVIDER_INFO.gemini.origin}/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: r.system }] },
      contents: r.messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 8000 },
    }),
    signal: r.signal,
  });
  let text = "";
  let blocked = false;
  await readSSE(res.body!, (data) => {
    let ev: { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
    try { ev = JSON.parse(data); } catch { return; }
    if (ev.promptFeedback?.blockReason) blocked = true;
    for (const c of ev.candidates ?? []) {
      if (c.finishReason === "SAFETY" || c.finishReason === "PROHIBITED_CONTENT") blocked = true;
      for (const p of c.content?.parts ?? []) if (p.text && !p.thought) { text += p.text; r.onText?.(text); }
    }
  });
  if (blocked && !text) throw new AiError("refused");
  return text;
}

async function geminiModels(key: string): Promise<string[]> {
  const res = await call(`${AI_PROVIDER_INFO.gemini.origin}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (j.models ?? []).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
}

export function chat(provider: AiProviderId, key: string, r: ChatRequest): Promise<string> {
  if (provider === "claude") return claudeChat(key, r);
  if (provider === "openai") return openaiChat(key, r);
  return geminiChat(key, r);
}

/** The provider's chat models for this key (also checks that the key works). */
export async function listModels(provider: AiProviderId, key: string): Promise<string[]> {
  const ids = provider === "claude" ? await claudeModels(key) : provider === "openai" ? await openaiModels(key) : await geminiModels(key);
  return chatModels(provider, ids);
}
