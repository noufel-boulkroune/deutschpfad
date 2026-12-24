/**
 * Bring-your-own-key AI: which providers, where their keys go, and which model to use.
 * Model lists change often, so the app asks the provider (with the learner's key) which models
 * exist and picks a sensible chat model; the learner can change it. Pure, unit tested.
 */
export type AiProviderId = "claude" | "openai" | "gemini";

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  /** The ONLY host this provider's key is ever sent to (also the CSP connect-src entry). */
  origin: string;
  /** Where to create a key and set a spending limit. */
  console: string;
  /** Used until the provider's model list has been read. */
  defaultModel: string;
  keyPattern: RegExp;
}

export const AI_PROVIDER_INFO: Record<AiProviderId, AiProviderInfo> = {
  claude: { id: "claude", name: "Claude (Anthropic)", origin: "https://api.anthropic.com", console: "https://platform.claude.com/", defaultModel: "claude-opus-5-6", keyPattern: /^sk-ant-[\w-]{20,}$/ },
  openai: { id: "openai", name: "ChatGPT (OpenAI)", origin: "https://api.openai.com", console: "https://platform.openai.com/", defaultModel: "", keyPattern: /^sk-[\w-]{20,}$/ },
  gemini: { id: "gemini", name: "Gemini (Google)", origin: "https://generativelanguage.googleapis.com", console: "https://aistudio.google.com/", defaultModel: "gemini-flash-latest", keyPattern: /^[\w-]{30,}$/ },
};
export const AI_PROVIDER_IDS: AiProviderId[] = ["claude", "openai", "gemini"];

/** A key that looks plausible for that provider (we never send obviously wrong text anywhere). */
export const looksLikeKey = (p: AiProviderId, key: string) => AI_PROVIDER_INFO[p].keyPattern.test(key.trim());

/** Version numbers in a model id, for "newest first": "gpt-6.1" → [6, 1]. */
function version(id: string): number[] {
  return (id.match(/\d+(?:\.\d+)*/g) ?? []).flatMap((v) => v.split(".").map(Number)).slice(0, 4);
}
function newer(a: string, b: string): number {
  const va = version(a), vb = version(b);
  for (let i = 0; i < Math.max(va.length, vb.length); i++) {
    const d = (vb[i] ?? -1) - (va[i] ?? -1);
    if (d) return d;
  }
  return a.localeCompare(b);
}

/** Chat models only (no audio, image, embedding, search, realtime, preview or dated snapshots). */
export function chatModels(p: AiProviderId, ids: readonly string[]): string[] {
  const out = ids.map((id) => id.replace(/^models\//, "")).filter((id) => {
    if (/(audio|image|tts|transcri|realtime|embed|search|moderation|whisper|dall|vision|computer|codex|robotics|live|native|aqa|learnlm|gemma|imagen|veo|lyria)/i.test(id)) return false;
    if (/(preview|exp|experimental)/i.test(id)) return false;
    if (/-\d{4}-\d{2}-\d{2}$|-\d{8}$/.test(id)) return false; // dated snapshots
    if (p === "claude") return /^claude-/.test(id);
    if (p === "openai") return /^(gpt-|o\d)/.test(id);
    return /^gemini-/.test(id);
  });
  return [...new Set(out)].sort(newer);
}

/**
 * A sensible default from the provider's list:
 * Claude → the newest Opus; OpenAI → the newest full GPT model; Gemini → the newest Flash.
 */
export function pickModel(p: AiProviderId, ids: readonly string[]): string {
  const list = chatModels(p, ids);
  const first = (re: RegExp) => list.find((id) => re.test(id));
  if (p === "claude") return first(/^claude-opus-/) ?? list[0] ?? AI_PROVIDER_INFO.claude.defaultModel;
  if (p === "openai") return first(/^gpt-\d+(\.\d+)?$/) ?? first(/^gpt-\d/) ?? list[0] ?? "";
  return first(/^gemini-[\d.]+-flash$/) ?? first(/flash/) ?? list[0] ?? AI_PROVIDER_INFO.gemini.defaultModel;
}
