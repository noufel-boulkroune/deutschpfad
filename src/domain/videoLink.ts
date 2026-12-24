/**
 * Class video links the learner attaches on their own device. Pure, unit tested.
 * - direct  a video file URL (.mp4, .webm…): plays here, and remembers where you stopped
 * - embed   a known player (Awesome Screenshot, YouTube, Vimeo, Google Drive): plays here in a frame
 * - open    anything else: opens in a new tab
 * Only https links are accepted. The link itself never leaves the device.
 */
export type VideoLink =
  | { kind: "direct"; url: string }
  | { kind: "embed"; url: string; embed: string; host: EmbedHost }
  | { kind: "open"; url: string };

export type EmbedHost = "awesomescreenshot" | "youtube" | "vimeo" | "drive";

/** Frame origins allowed by the Content Security Policy (vite.config.ts) — keep in sync. */
export const EMBED_ORIGINS = ["https://www.awesomescreenshot.com", "https://www.youtube-nocookie.com", "https://player.vimeo.com", "https://drive.google.com"] as const;

export function parseVideoLink(raw: string): VideoLink | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" || !u.hostname) return null;
  const url = u.toString();
  const host = u.hostname.replace(/^www\./, "");
  if (/\.(mp4|webm|m4v|mov|ogv)$/i.test(u.pathname)) return { kind: "direct", url };
  if (host === "awesomescreenshot.com") {
    const m = u.pathname.match(/^\/video\/(\d+)/);
    const key = u.searchParams.get("key");
    if (m && key && /^[a-f0-9]+$/i.test(key)) return { kind: "embed", url, host: "awesomescreenshot", embed: `https://www.awesomescreenshot.com/embed?id=${m[1]}&shareKey=${key}` };
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    const id = host === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/)?.[1];
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "embed", url, host: "youtube", embed: `https://www.youtube-nocookie.com/embed/${id}` };
  }
  if (host === "vimeo.com") {
    const id = u.pathname.match(/^\/(\d+)/)?.[1];
    if (id) return { kind: "embed", url, host: "vimeo", embed: `https://player.vimeo.com/video/${id}` };
  }
  if (host === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1];
    if (id) return { kind: "embed", url, host: "drive", embed: `https://drive.google.com/file/d/${id}/preview` };
  }
  return { kind: "open", url };
}

/** An embed URL that starts at `seconds` where the player supports it (YouTube, Vimeo). */
export function embedAt(link: Extract<VideoLink, { kind: "embed" }>, seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (!s) return link.embed;
  if (link.host === "youtube") return `${link.embed}?start=${s}`;
  if (link.host === "vimeo") return `${link.embed}#t=${s}s`;
  return link.embed;
}

/** "12:05" / "1:02:03" ⇄ seconds. */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? h + ":" : ""}${mm}:${String(sec).padStart(2, "0")}`;
}
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":").map((p) => p.trim());
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  return parts.map(Number).reduce((acc, n) => acc * 60 + n, 0);
}
