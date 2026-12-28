/**
 * Tiny static server: dist-e2e/ under /deutschpfad/ (like GitHub Pages), for classUnlock.spec.ts.
 * class-locked.js is answered with a TEST fixture, never the built file.
 * GET /__fixture/relocked | /__fixture/default switches which fixture.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "dist-e2e");
const BASE = "/deutschpfad/";
const FIXTURES = { default: "class-locked.fixture.js", relocked: "class-locked.relocked.fixture.js" };
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};
let mode = "default";

createServer(async (req, res) => {
  const send = (status, headers = {}, body) => { res.writeHead(status, headers); res.end(body); };
  try {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const toggle = path.match(/^\/__fixture\/(default|relocked)$/);
    if (toggle) { mode = toggle[1]; return send(204); }
    if (path === "/" || path === BASE.slice(0, -1)) return send(302, { Location: BASE });
    if (!path.startsWith(BASE)) return send(404);
    const rel = path.slice(BASE.length);
    if (rel === "class-locked.js") {
      return send(200, { "Content-Type": TYPES[".js"], "Cache-Control": "no-store" }, await readFile(join(here, "fixtures", FIXTURES[mode])));
    }
    let file = resolve(root, rel);
    if (file !== root && !file.startsWith(root + sep)) return send(404);
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    send(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }, await readFile(file));
  } catch {
    send(404);
  }
}).listen(Number(process.env.PORT ?? 4182));
