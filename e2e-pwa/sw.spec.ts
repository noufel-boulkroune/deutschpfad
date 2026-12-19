/**
 * The service worker caches German clips from the TTS Worker correctly:
 * good clips are cached and replayed (also as byte ranges for <audio>), errors are never cached.
 */
import { expect, test } from "@playwright/test";

const WAV = Buffer.alloc(2048, 1);

test("TTS clips: cached when good, ranges served from cache, errors never cached", async ({ context, page }) => {
  const hits: Record<string, number> = {};
  await context.route("http://tts.test/**", (route) => {
    const text = new URL(route.request().url()).searchParams.get("text") ?? "";
    hits[text] = (hits[text] ?? 0) + 1;
    if (text === "Kaputt") return route.fulfill({ status: 503, body: "down", headers: { "Access-Control-Allow-Origin": "*" } });
    return route.fulfill({ status: 200, contentType: "audio/mpeg", body: WAV, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  const get = (text: string, range?: string) => page.evaluate(async ([t, r]) => {
    const res = await fetch(`http://tts.test/tts?text=${encodeURIComponent(t)}&rate=normal`, { mode: "cors", headers: r ? { Range: r } : {} });
    return { status: res.status, size: (await res.arrayBuffer()).byteLength, range: res.headers.get("Content-Range") };
  }, [text, range ?? ""] as const);

  expect((await get("Guten Tag")).status).toBe(200);
  expect((await get("Guten Tag")).status).toBe(200);
  expect(hits["Guten Tag"]).toBe(1); // second time from the cache

  const part = await get("Guten Tag", "bytes=0-99");
  expect(part.status).toBe(206);
  expect(part.size).toBe(100);
  expect(hits["Guten Tag"]).toBe(1);

  expect((await get("Kaputt")).status).toBe(503);
  expect((await get("Kaputt")).status).toBe(503);
  expect(hits["Kaputt"]).toBe(2); // the error was not cached
});
