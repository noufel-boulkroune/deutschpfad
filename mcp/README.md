# DeutschPfad MCP server

Lets **Claude, ChatGPT and Gemini** teach German A1 from the DeutschPfad course, using the learner's own AI plan (no AI cost for us). Read-only.

| | |
|---|---|
| **Tools** | `course_overview`, `get_lesson` (EN/AR), `get_exercises` (teacher-only answer key), `reading_practice`, `vocabulary_quiz` (learn first: German → meaning by default, `direction: "recall"` only for words already recognised), `search_german`, `pronounce` (links to native German audio — assistants shouldn't read German aloud in their own, possibly accented, voice) |
| **Prompts** | `study_lesson`, `daily_practice` |
| **Resources** | `deutschpfad://lesson/{id}` — each lesson as Markdown |
| **Instructions** | Learn first, test later (see + hear new words, recognise, recall last), A1 only, explain in the learner's language, one question at a time, correct every mistake (corrected German first, one-line reason), never reveal answers early, W/V · ei/ie · er/ihr traps |

Content is read from `src/content` on every call, so content edits show without rebuilding. If you move `server.mjs` out of the repo, set `DEUTSCHPFAD_ROOT` to the DeutschPfad folder.

**About "hidden" answer keys:** the server tells the assistant to keep keys to itself, and lesson resources contain no answers. But Claude and ChatGPT let the user expand tool results, so a key is hidden by convention, not by force — fine for self-study.

## Build and test
```
npm run mcp:build     # → mcp/dist/server.mjs
npm run mcp:test      # starts it over stdio and calls every tool, prompt and resource
```

## Claude Desktop
The project path contains a space ("web projects"), and Claude Desktop doesn't use your shell's PATH, so use **absolute paths** (`which node` gives the node path). Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "deutschpfad": {
      "command": "/opt/homebrew/bin/node",
      "args": ["/Users/mac/projects/web projects/deutschpfad/mcp/dist/server.mjs"]
    }
  }
}
```
Quit and reopen Claude Desktop. Then ask: **"Study Woher kommst du with me"** (or "Quiz me on German colours", "Daily German practice").

Optional `env` in that block:
- `"DEUTSCHPFAD_TTS_URL": "https://<your-worker>.workers.dev"` — `pronounce` returns native German audio links from the TTS Worker (they open in a browser tab; locally: `http://localhost:8787` with `npm run tts:dev`).
- `"DEUTSCHPFAD_SITE_URL": "https://your-site"` — `pronounce` also links to the lesson in the app.

## Claude Code
```
claude mcp add deutschpfad -- /opt/homebrew/bin/node "/Users/mac/projects/web projects/deutschpfad/mcp/dist/server.mjs"
```

## Remote (launch later)
`node mcp/dist/server.mjs --http` serves stateless **Streamable HTTP** at `http://127.0.0.1:8788/mcp` (POST only).

| Env | Default | Purpose |
|---|---|---|
| `PORT` | `8788` | port |
| `HOST` | `127.0.0.1` | listen address (`0.0.0.0` only behind your HTTPS proxy) |
| `MCP_ALLOWED_HOSTS` | — | extra `Host` names, e.g. `mcp.example.org` (others get 403: DNS-rebinding protection) |
| `MCP_ALLOWED_ORIGINS` | — | browser origins allowed to call it (requests without `Origin`, like Claude's servers, are fine) |

Hosted behind HTTPS, the same server can be submitted to the Claude Connectors Directory, the ChatGPT app directory and Google Connected Apps.
