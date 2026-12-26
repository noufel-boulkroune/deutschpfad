import { expect, it } from "vitest";
import { parseSSE, readSSE } from "./sse";

it("splits server-sent events and keeps an unfinished one", () => {
  const { events, rest } = parseSSE('event: x\ndata: {"a":1}\n\ndata: {"b":2}\r\n\r\ndata: {"c"');
  expect(events).toEqual(['{"a":1}', '{"b":2}']);
  expect(rest).toBe('data: {"c"');
});

it("reads a stream split in odd places", async () => {
  const chunks = ['data: {"t":"Hal', 'lo"}\n', '\ndata: {"t":"!"}\n\n'];
  const body = new ReadableStream<Uint8Array>({ start(c) { chunks.forEach((x) => c.enqueue(new TextEncoder().encode(x))); c.close(); } });
  const got: string[] = [];
  await readSSE(body, (d) => got.push(JSON.parse(d).t));
  expect(got).toEqual(["Hallo", "!"]);
});
