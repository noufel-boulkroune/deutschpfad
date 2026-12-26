/**
 * MCP smoke test: starts the built server over stdio (like Claude Desktop does)
 * and calls every tool, prompt and resource.   npm run mcp:test
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { resolve } from "node:path";

const server = resolve(import.meta.dirname, "../dist/server.mjs");
const transport = new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, DEUTSCHPFAD_TTS_URL: "https://tts.example", DEUTSCHPFAD_SITE_URL: "https://dp.example" } as Record<string, string>, stderr: "ignore" });
const client = new Client({ name: "smoke", version: "1.0.0" });
let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "✓" : "✗"} ${what}`); if (!ok) failures++; };
const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0]?.text ?? "");

await client.connect(transport);
const info = client.getServerVersion();
check(info?.name === "deutschpfad", `server name ${info?.name}`);
check(/correct every mistake/i.test(client.getInstructions() ?? ""), "teaching instructions are sent");

const tools = (await client.listTools()).tools;
const names = tools.map((t) => t.name).sort();
check(JSON.stringify(names) === JSON.stringify(["course_overview", "get_exercises", "get_lesson", "pronounce", "reading_practice", "search_german", "vocabulary_quiz"]), `tools: ${names.join(", ")}`);
check(tools.every((t) => t.annotations?.readOnlyHint === true), "every tool is read-only");

const overview = JSON.parse(text(await client.callTool({ name: "course_overview", arguments: {} })));
check(overview[0].level === "A1.1" && overview[0].units.length > 5, "course_overview");
const lesson = JSON.parse(text(await client.callTool({ name: "get_lesson", arguments: { lesson: "Woher kommst du?", language: "ar" } })));
check(lesson.words.length > 0 && /[؀-ۿ]/.test(lesson.words[0].meaning), `get_lesson "${lesson.title}" in Arabic`);
const ex = JSON.parse(text(await client.callTool({ name: "get_exercises", arguments: { lesson: lesson.id } })));
check(ex.exercises.length > 0 && /teacher only/.test(ex.note), "get_exercises with teacher-only key");
const rp = JSON.parse(text(await client.callTool({ name: "reading_practice", arguments: { lesson: "a11-02" } })));
check(rp.sentences.length === rp.key.length && rp.sentences.length > 0, "reading_practice");
const quiz = JSON.parse(text(await client.callTool({ name: "vocabulary_quiz", arguments: { topic: "food", count: 5 } })));
check(quiz.questions.length === 5 && quiz.key.length === 5 && quiz.direction === "recognise" && "german" in quiz.questions[0], "vocabulary_quiz (learn first: German → meaning)");
const found = JSON.parse(text(await client.callTool({ name: "search_german", arguments: { query: "water" } })));
check(found.some((r: { german: string }) => r.german === "Wasser"), "search_german");
const pr = JSON.parse(text(await client.callTool({ name: "pronounce", arguments: { text: "Wasser" } })));
check(pr.links.some((l: { url: string }) => l.url.startsWith("https://tts.example/tts?text=Wasser")), "pronounce → native audio link");
check(pr.links.some((l: { url: string }) => /^https:\/\/dp\.example\/#\/lesson\/a11-[a-z]?\d+$/.test(l.url)), "pronounce → lesson in the app");
const bad = await client.callTool({ name: "get_lesson", arguments: { lesson: "Klingonisch" } });
check(bad.isError === true && /course_overview/.test(text(bad)), "unknown lesson → helpful error");

const prompts = (await client.listPrompts()).prompts.map((p) => p.name).sort();
check(JSON.stringify(prompts) === JSON.stringify(["daily_practice", "study_lesson"]), `prompts: ${prompts.join(", ")}`);
const sp = await client.getPrompt({ name: "study_lesson", arguments: { lesson: "a11-05" } });
check(/one at a time/i.test((sp.messages[0].content as { text: string }).text), "study_lesson prompt");
const spAr = await client.getPrompt({ name: "study_lesson", arguments: { lesson: "a11-05", language: "ar" } });
check(/[\u0600-\u06FF]/.test((spAr.messages[0].content as { text: string }).text), "study_lesson prompt in Arabic");
const dp = await client.getPrompt({ name: "daily_practice", arguments: {} });
check(/vocabulary_quiz/.test((dp.messages[0].content as { text: string }).text) && /recognise/.test((dp.messages[0].content as { text: string }).text), "daily_practice prompt (learn first)");

const resources = (await client.listResources()).resources;
check(resources.length === overview[0].units.reduce((a: number, u: { lessons: unknown[] }) => a + u.lessons.length, 0), `${resources.length} lesson resources`);
const res = await client.readResource({ uri: resources[2].uri });
check(/\| German \| English \| العربية \|/.test((res.contents[0] as { text: string }).text), "resource is lesson Markdown");

await client.close();

// Missing content → a clear message, not a crash
{
  const c = new Client({ name: "smoke-missing", version: "1.0.0" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, DEUTSCHPFAD_ROOT: "/nonexistent-deutschpfad" } as Record<string, string>, stderr: "ignore" }));
  const r = await c.callTool({ name: "course_overview", arguments: {} });
  check(r.isError === true && /DEUTSCHPFAD_ROOT/.test(text(r)), "missing content → DEUTSCHPFAD_ROOT hint");
  await c.close();
}

// Streamable HTTP mode (--http): works on localhost, refuses GET and foreign Host names
{
  const port = 18000 + Math.floor(Math.random() * 1000);
  const proc = spawn(process.execPath, [server, "--http"], { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "ignore", "pipe"] });
  await new Promise<void>((ok, fail) => { proc.stderr.on("data", (d: Buffer) => { if (/Streamable HTTP/.test(String(d))) ok(); }); proc.on("exit", () => fail(new Error("http server exited"))); });
  const base = `http://127.0.0.1:${port}/mcp`;
  const c = new Client({ name: "smoke-http", version: "1.0.0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(base)));
  const o = JSON.parse(text(await c.callTool({ name: "course_overview", arguments: {} })));
  check(o[0].level === "A1.1", "HTTP: course_overview");
  await c.close();
  check((await fetch(base)).status === 405, "HTTP: GET → 405");
  const evil = await new Promise<number>((ok) => request(base, { method: "POST", headers: { Host: "evil.example", "Content-Type": "application/json" } }, (r) => ok(r.statusCode ?? 0)).end("{}"));
  check(evil === 403, "HTTP: foreign Host → 403 (DNS rebinding)");
  proc.kill();
}

console.log(failures ? `\n${failures} check(s) failed` : "\nMCP smoke test passed");
process.exit(failures ? 1 : 0);
