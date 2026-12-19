import { describe, expect, it } from "vitest";
import { allowedHosts, guardHttp } from "./http";

const opts = { allowedHosts: allowedHosts(8788, "mcp.example.org"), allowedOrigins: ["https://claude.ai"] };
const ok = { method: "POST", url: "/mcp", host: "localhost:8788" };

describe("HTTP guard", () => {
  it("accepts POST /mcp on an allowed host", () => {
    expect(guardHttp(ok, opts).status).toBe(200);
    expect(guardHttp({ ...ok, host: "mcp.example.org" }, opts).status).toBe(200);
    expect(guardHttp({ ...ok, origin: "https://claude.ai" }, opts).status).toBe(200);
  });
  it("blocks DNS rebinding (unknown Host) and unknown browser origins", () => {
    expect(guardHttp({ ...ok, host: "evil.example" }, opts).status).toBe(403);
    expect(guardHttp({ ...ok, host: undefined }, opts).status).toBe(403);
    expect(guardHttp({ ...ok, origin: "https://evil.example" }, opts).status).toBe(403);
  });
  it("stateless: GET/DELETE are 405, other paths 404", () => {
    expect(guardHttp({ ...ok, method: "GET" }, opts)).toMatchObject({ status: 405, allow: "POST" });
    expect(guardHttp({ ...ok, method: "DELETE" }, opts).status).toBe(405);
    expect(guardHttp({ ...ok, url: "/other" }, opts).status).toBe(404);
  });
});
