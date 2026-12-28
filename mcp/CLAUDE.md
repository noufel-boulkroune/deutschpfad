# mcp — read-only MCP server over the course

**Purpose:** Lets Claude, ChatGPT or Gemini teach the course on the learner's own AI plan. See `README.md`.
**User flow / routes (tools):** `course_overview`, `get_lesson`, `get_exercises` (teacher-only key), `reading_practice`, `vocabulary_quiz`, `search_german`, `pronounce`. Prompts: `study_lesson`, `daily_practice`. Resource: `deutschpfad://lesson/{id}`. HTTP mode: `POST /mcp`.

**Entry points:** `createDeutschPfadServer()` in `server.ts` (stdio by default; `--http` = stateless Streamable HTTP). `logic.ts` holds the pure functions and `TEACHING_INSTRUCTIONS`.

**Files:**
- `server.ts` — SDK wiring · `logic.ts` (+ `logic.test.ts`) — tool logic
- `http.ts` (+ `http.test.ts`) — path, Host, Origin, method guard
- `test/smoke.ts` — calls every tool, prompt and resource over stdio

**State & data:** Stores nothing; reads `src/content` on every call. Env: `DEUTSCHPFAD_ROOT`, `DEUTSCHPFAD_TTS_URL`, `DEUTSCHPFAD_SITE_URL`, `PORT` (8788), `HOST` (127.0.0.1), `MCP_ALLOWED_HOSTS`, `MCP_ALLOWED_ORIGINS`. Build output `mcp/dist/server.mjs` (git-ignored).

**Depends on / used by:** `tools/content/{load,markdown}`, `src/domain/{aiPrompt,germanSpeech}`, `@modelcontextprotocol/sdk`, zod. Nothing in the app imports it.

**Rules & gotchas:**
- Read-only. Never expose `private/`, class videos or notes.
- The project path has a space: client configs need the absolute `node` path and the quoted server path.
- stdout is the protocol: log to stderr only.
- Teaching: A1 only, learn first, one question at a time, never reveal keys early. `get_lesson` and lesson resources carry no answer keys (check `lessonResourceMarkdown` if changing this).
- Rebuild after code changes; content changes need no rebuild.

**Tests:** `npx vitest run mcp` · `npm run mcp:test` (builds, then smoke test)
**Status / TODO:** Local use works. Remote hosting is launch-later.
**Last updated:** 2026-12-28 · commit 4cb728f
