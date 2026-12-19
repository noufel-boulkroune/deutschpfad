/**
 * Guard for the Streamable HTTP mode (stateless): only POST /mcp, only expected Host names
 * (DNS-rebinding protection), and browser calls only from allowed origins.
 */
export interface HttpCheck { status: number; error?: string; allow?: string }

export function guardHttp(
  req: { method?: string; url?: string; host?: string; origin?: string },
  opts: { allowedHosts: string[]; allowedOrigins: string[] },
): HttpCheck {
  if ((req.url ?? "").split("?")[0] !== "/mcp") return { status: 404, error: "not found" };
  const host = (req.host ?? "").toLowerCase();
  if (!opts.allowedHosts.includes(host)) return { status: 403, error: "host not allowed" };
  if (req.origin && !opts.allowedOrigins.includes(req.origin)) return { status: 403, error: "origin not allowed" };
  if (req.method !== "POST") return { status: 405, error: "POST only (stateless server)", allow: "POST" };
  return { status: 200 };
}

/** Hosts accepted by default: localhost on the port, plus MCP_ALLOWED_HOSTS (comma-separated) for a real domain. */
export function allowedHosts(port: number, extra = ""): string[] {
  const local = ["localhost", "127.0.0.1", "[::1]"].map((h) => `${h}:${port}`);
  return [...local, ...extra.split(",").map((h) => h.trim().toLowerCase()).filter(Boolean)];
}
