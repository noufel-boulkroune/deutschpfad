/**
 * `npm run check:docs` — every feature/module folder has a CLAUDE.md (Claude reads it before the code).
 * Folders: each src/features/*, src/services/*, src/shared/*, plus src/domain, src/store, src/content,
 * tools, tts-worker, mcp, supabase. A CLAUDE.md must name its purpose and its "Last updated" line.
 * The CLAUDE.md files are private (gitignored), so CI skips this check.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url)); // the project path has a space
const subdirs = (p) => readdirSync(join(root, p)).filter((d) => statSync(join(root, p, d)).isDirectory()).map((d) => `${p}/${d}`);
const folders = [
  ...subdirs("src/features"), ...subdirs("src/services"), ...subdirs("src/shared"),
  "src/domain", "src/store", "src/content", "tools", "tts-worker", "mcp", "supabase",
].filter((d) => existsSync(join(root, d)));

if (process.env.CI) { console.log("check:docs: skipped in CI (CLAUDE.md files are local only)"); process.exit(0); }

const problems = [];
for (const d of folders) {
  const f = join(root, d, "CLAUDE.md");
  if (!existsSync(f)) { problems.push(`${d}: no CLAUDE.md`); continue; }
  const text = readFileSync(f, "utf8");
  if (!/\*\*Purpose:?\*\*/i.test(text)) problems.push(`${d}/CLAUDE.md: no **Purpose:** line`);
  if (!/\*\*Last updated:?\*\*/i.test(text)) problems.push(`${d}/CLAUDE.md: no **Last updated:** line`);
}
if (problems.length) {
  console.error(`check:docs — ${problems.length} problem(s):\n  ${problems.join("\n  ")}\nAdd/update the folder's CLAUDE.md (template: root CLAUDE.md → "Feature docs").`);
  process.exit(1);
}
console.log(`check:docs: ${folders.length} folders have a CLAUDE.md`);
