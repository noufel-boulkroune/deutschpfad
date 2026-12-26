/**
 * Content Security Policy, delivered as a <meta> tag (GitHub Pages can't set headers).
 * - No third-party scripts: script-src 'self' only, no inline scripts.
 * - The page may talk only to itself, the German TTS Worker and Supabase (if configured) and the three AI
 *   providers (for the learner's own key: the key can't be sent anywhere else).
 * - Class videos: frames only from known players; media from https (direct video links) and
 *   blob: (files on this device).
 * `style-src 'unsafe-inline'` is needed for React style attributes (progress bars); styles can't run code.
 * Note: frame-ancestors / report-uri don't work in a <meta> CSP; a host with headers can add them.
 */
import { AI_PROVIDER_IDS, AI_PROVIDER_INFO } from "../../src/domain/aiModels";
import { EMBED_ORIGINS } from "../../src/domain/videoLink";

export function contentSecurityPolicy(opts: { kind: "app" | "study"; ttsUrl?: string; supabaseUrl?: string }): string {
  const tts = opts.ttsUrl ? new URL(opts.ttsUrl).origin : "";
  // U6: the learner's account + progress sync (only when the build has VITE_SUPABASE_URL).
  const supabase = opts.supabaseUrl ? new URL(opts.supabaseUrl).origin : "";
  const connect = opts.kind === "app" ? ["'self'", tts, supabase, ...AI_PROVIDER_IDS.map((p) => AI_PROVIDER_INFO[p].origin)] : ["'self'"];
  const media = opts.kind === "app" ? ["'self'", "blob:", "https:"] : ["'self'"];
  const rules: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'"]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:"]],
    ["font-src", ["'self'"]],
    ["media-src", media],
    ["connect-src", connect.filter(Boolean)],
    ["frame-src", opts.kind === "app" ? [...EMBED_ORIGINS] : ["'none'"]],
    ["worker-src", ["'self'"]],
    ["manifest-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
  ];
  return rules.map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}

export const cspMeta = (policy: string) => `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
