/**
 * Privacy gate: fails if any file that `git add -A` would stage (or that is tracked) contains
 * - a class-video id/key from private/ (videos.json or class-private.js), or
 * - something that looks like an AI API key (Anthropic, OpenAI, Google) or a private key block.
 * Prints file names and counts only — never the secret values.
 *   node tools/privacy/check-staged.cjs
 */
const fs = require("fs");
const { execSync } = require("child_process");
const secrets = new Set();
const add = (u) => { const m = String(u).match(/video\/(\d+)\?key=([a-f0-9]+)/); if (m) { secrets.add(m[1]); secrets.add(m[2]); } };
if (fs.existsSync("private/videos.json")) Object.values(JSON.parse(fs.readFileSync("private/videos.json", "utf8"))).forEach(add);
if (fs.existsSync("private/class-private.js")) { global.window = {}; require(require("path").resolve("private/class-private.js")); Object.values(window.CLASS?.videos ?? {}).forEach(add); }
const files = execSync("git add -A --dry-run", { encoding: "utf8" }).split("\n").map((l) => l.match(/^add '(.*)'$/)?.[1]).filter(Boolean);
const tracked = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
/** Real key formats; test files use obviously fake ones ("x".repeat(...)) built at runtime, never literals. */
const KEY_PATTERNS = [
  /sk-ant-(api|admin)\d{2}-[A-Za-z0-9_-]{30,}/, // Anthropic
  /\bsk-(proj-|svcacct-)?[A-Za-z0-9_-]{32,}/, // OpenAI
  /\bAIza[0-9A-Za-z_-]{35}\b/, // Google API key
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
const BINARY = /\.(mp3|png|jpe?g|webp|ico|woff2?|pdf|zip)$/i;
let hits = 0, checked = 0;
for (const f of new Set([...files, ...tracked])) {
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) continue;
  if (f.startsWith("private/")) { console.log("PRIVATE FILE WOULD BE STAGED:", f); hits++; continue; }
  checked++;
  const s = fs.readFileSync(f).toString("latin1");
  for (const k of secrets) if (s.includes(k)) { console.log("secret found in", f); hits++; break; }
  if (!BINARY.test(f) && KEY_PATTERNS.some((re) => re.test(s))) { console.log("API/private key found in", f); hits++; }
}
console.log(`privacy gate: ${checked} files checked against ${secrets.size} private ids/keys and API-key patterns, ${hits} problem(s)`);
// History check: a warning (history was scrubbed once, with the owner's OK, on 2026-12-19 — see docs/ROADMAP.md → Decisions).
if (secrets.size) {
  let inHistory = 0;
  try {
    const log = execSync("git log -p --all", { encoding: "latin1", maxBuffer: 1 << 30 });
    for (const k of secrets) if (log.includes(k)) inHistory++;
  } catch { /* no history yet */ }
  if (inHistory) console.log(`privacy WARNING: ${inHistory} private id(s)/key(s) are in git history (first commit). Do not push — scrub it first (see docs/ROADMAP.md → Decisions, 2026-12-19).`);
}
process.exit(hits ? 1 : 0);
