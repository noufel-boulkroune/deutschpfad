/**
 * DeutschPfad MCP server — lets ChatGPT, Claude and Gemini teach from the course
 * with the learner's own AI plan (no AI cost for us). Read-only.
 *
 *   npm run mcp:build   → mcp/dist/server.mjs
 *   node mcp/dist/server.mjs            (stdio: Claude Desktop / Claude Code)
 *   node mcp/dist/server.mjs --http     (Streamable HTTP on PORT, default 8788 — for later remote hosting)
 *
 * Optional env: DEUTSCHPFAD_TTS_URL (TTS Worker, for pronounce links), DEUTSCHPFAD_SITE_URL (public site).
 * Content is read from src/content at every call, so edits show without rebuilding.
 */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { lessonPrompt } from "../src/domain/aiPrompt";
import { findLesson, loadCourse as loadFromDisk, ROOT } from "../tools/content/load";
import { allowedHosts, guardHttp } from "./http";
import {
  courseOverview, getExercises, getLesson, lessonResourceMarkdown, NotFound, pronounce, readingPractice,
  searchGerman, TEACHING_INSTRUCTIONS, vocabularyQuiz,
} from "./logic";

const VERSION = "1.0.0";
const env = { ttsUrl: process.env.DEUTSCHPFAD_TTS_URL, siteUrl: process.env.DEUTSCHPFAD_SITE_URL };
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const lang = z.enum(["en", "ar"]).default("en").describe("Language for meanings and explanations: en (English) or ar (Arabic)");
const lessonRef = z.string().min(1).describe('Lesson id ("a11-05"), slug ("woher-kommst-du") or title ("Woher kommst du?")');

const CONTENT_HELP = `The course content wasn't found. Set DEUTSCHPFAD_ROOT to the DeutschPfad folder (the one that contains src/content).`;

/** The course, read fresh on every call. Missing content → one clear message (details go to stderr). */
function loadCourse() {
  if (!existsSync(join(ROOT, "src", "content"))) throw new NotFound(CONTENT_HELP);
  return loadFromDisk();
}

/** JSON result, or a readable error the assistant can act on. */
function result(fn: () => unknown) {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(fn(), null, 2) }] };
  } catch (e) {
    if (!(e instanceof NotFound)) console.error("[deutschpfad]", e);
    const msg = e instanceof NotFound ? e.message : "Something went wrong reading the course (details in the server log).";
    return { content: [{ type: "text" as const, text: msg }], isError: true };
  }
}

export function createDeutschPfadServer(): McpServer {
  const server = new McpServer({ name: "deutschpfad", title: "DeutschPfad – German A1", version: VERSION }, { instructions: TEACHING_INSTRUCTIONS });

  server.registerTool("course_overview", {
    title: "Course overview",
    description: "All levels, class sessions (Stunden), lessons (id, title, topic) and vocabulary topics of the free DeutschPfad German A1 course. Call this first.",
    annotations: READ_ONLY,
  }, () => result(() => courseOverview(loadCourse())));

  server.registerTool("get_lesson", {
    title: "Get a lesson",
    description: "Words, phrases (German + meaning) and grammar of one lesson, in English or Arabic. No answer keys.",
    inputSchema: { lesson: lessonRef, language: lang },
    annotations: READ_ONLY,
  }, ({ lesson, language }) => result(() => getLesson(loadCourse(), lesson, language)));

  server.registerTool("get_exercises", {
    title: "Get exercises (answer key)",
    description: "The lesson's practice questions WITH the answer key. The key is for the teacher only: ask one question at a time and never reveal answers early.",
    inputSchema: { lesson: lessonRef, language: lang },
    annotations: READ_ONLY,
  }, ({ lesson, language }) => result(() => getExercises(loadCourse(), lesson, language)));

  server.registerTool("reading_practice", {
    title: "Reading practice",
    description: "German sentences from a lesson for the learner to read aloud or translate, plus a hidden translation key for the teacher.",
    inputSchema: { lesson: lessonRef, language: lang },
    annotations: READ_ONLY,
  }, ({ lesson, language }) => result(() => readingPractice(loadCourse(), lesson, language)));

  server.registerTool("vocabulary_quiz", {
    title: "Vocabulary quiz",
    description: "Random words from a lesson, a vocabulary topic (e.g. colors, food, town, verbs) or the whole course, with a hidden key. Default direction 'recognise' (show German, learner gives the meaning) — the course teaches beginners learn-first; use 'recall' (meaning → German) only for words they already recognise.",
    inputSchema: {
      lesson: lessonRef.optional(),
      topic: z.string().optional().describe("Vocabulary topic id or name (see course_overview)"),
      count: z.number().int().min(1).max(30).default(10),
      direction: z.enum(["recognise", "recall"]).default("recognise").describe("recognise = German → meaning (default, learn first); recall = meaning → German (only for words already recognised)"),
      language: lang,
    },
    annotations: { ...READ_ONLY, idempotentHint: false },
  }, ({ lesson, topic, count, direction, language }) => result(() => vocabularyQuiz(loadCourse(), { lesson, topic, count, direction, lang: language })));

  server.registerTool("search_german", {
    title: "Search the course",
    description: "Find German words and phrases in the course by German, English or Arabic text.",
    inputSchema: { query: z.string().min(1).max(100) },
    annotations: READ_ONLY,
  }, ({ query }) => result(() => searchGerman(loadCourse(), query)));

  server.registerTool("pronounce", {
    title: "Correct German pronunciation",
    description: "Links where the learner hears native German for a word or sentence. Use this instead of reading German aloud yourself (assistant voices may have an English accent).",
    inputSchema: { text: z.string().min(1).max(300) },
    annotations: READ_ONLY,
  }, ({ text }) => result(() => pronounce(loadCourse(), text, env)));

  server.registerPrompt("study_lesson", {
    title: "Study a lesson",
    description: "Teach one DeutschPfad lesson step by step (words, then sentences), correcting every mistake.",
    argsSchema: { lesson: lessonRef, language: z.enum(["en", "ar"]).optional() },
  }, ({ lesson, language }) => {
    const hit = findLesson(loadCourse(), lesson);
    const text = hit
      ? `${lessonPrompt(hit.lesson.lesson, language ?? "en")}\n\n(Use the get_lesson, get_exercises and pronounce tools for "${hit.lesson.lesson.id}".)`
      : `I want to study the DeutschPfad lesson "${lesson}". Use course_overview to find it, then teach me.`;
    return { messages: [{ role: "user" as const, content: { type: "text" as const, text } }] };
  });

  server.registerPrompt("daily_practice", {
    title: "Daily practice",
    description: "A short daily German A1 session, learn first: 10 words to recognise (German → meaning), recall only for the ones I knew, then 3 sentences to read, one at a time.",
    argsSchema: { language: z.enum(["en", "ar"]).optional() },
  }, ({ language }) => ({
    messages: [{
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `Give me my daily German A1 practice from DeutschPfad, learn first, test later. Use vocabulary_quiz (count 10, direction "recognise"): show me one German word at a time with its pronounce link and I say the meaning; teach me any word I don't know (German + meaning, I repeat it) and ask it again later. Only for words I knew, finish with a short recall round (meaning → German). Then use reading_practice from a lesson I have studied and give me 3 sentences one at a time. Correct every mistake (corrected German first, one-line reason). Explain in ${language === "ar" ? "simple Arabic" : "English"}. For pronunciation, give me links from the pronounce tool.`,
      },
    }],
  }));

  server.registerResource("lesson", new ResourceTemplate("deutschpfad://lesson/{id}", {
    list: () => ({
      resources: loadCourse().flatMap((lv) => lv.lessons.map((l) => ({
        uri: `deutschpfad://lesson/${l.lesson.id}`, name: `${lv.level.id} · ${l.lesson.title}`, description: l.lesson.subtitle.en, mimeType: "text/markdown",
      }))),
    }),
  }), { title: "DeutschPfad lesson", description: "One lesson as Markdown (German | English | Arabic, grammar, practice with answers)", mimeType: "text/markdown" },
  (uri, { id }) => ({ contents: [{ uri: uri.href, mimeType: "text/markdown", text: lessonResourceMarkdown(loadCourse(), String(id)) }] }));

  return server;
}

async function main() {
  if (!existsSync(join(ROOT, "src", "content"))) console.error(`[deutschpfad] ${CONTENT_HELP} (looked in ${ROOT})`);
  if (process.argv.includes("--http")) {
    const port = Number(process.env.PORT ?? 8788);
    const host = process.env.HOST ?? "127.0.0.1"; // local only unless you deploy it on purpose
    const opts = {
      allowedHosts: allowedHosts(port, process.env.MCP_ALLOWED_HOSTS),
      allowedOrigins: (process.env.MCP_ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean),
    };
    // Stateless Streamable HTTP: a fresh server + transport per POST.
    createServer(async (req, res) => {
      const check = guardHttp({ method: req.method, url: req.url, host: req.headers.host, origin: req.headers.origin }, opts);
      if (check.status !== 200) {
        res.writeHead(check.status, { "Content-Type": "application/json", ...(check.allow ? { Allow: check.allow } : {}) });
        res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: check.error }, id: null }));
        return;
      }
      const server = createDeutschPfadServer();
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on("close", () => { void transport.close(); void server.close(); });
      try {
        await server.connect(transport);
        await transport.handleRequest(req, res);
      } catch (e) {
        console.error("[deutschpfad]", e);
        if (!res.headersSent) res.writeHead(500, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null }));
      }
    }).listen(port, host, () => console.error(`DeutschPfad MCP (Streamable HTTP) on http://${host}:${port}/mcp`));
    return;
  }
  await createDeutschPfadServer().connect(new StdioServerTransport());
  console.error("DeutschPfad MCP server running on stdio"); // stderr: stdout is the protocol
}

if (!process.env.VITEST) main().catch((e) => { console.error(e); process.exit(1); });
