import { describe, expect, it, vi } from "vitest";
import { callerOrigin, handle, type CacheLike, type Deps } from "./handler";
import { azureProvider, googleProvider, mockProvider, selectProvider, type TtsProvider } from "./providers";
import { memoryLimiter } from "./ratelimit";

const ORIGIN = "http://localhost:5173";

function memCache(): CacheLike & { store: Map<string, ArrayBuffer> } {
  const store = new Map<string, ArrayBuffer>();
  return {
    store,
    async match(req) { const b = store.get(req.url); return b ? new Response(b.slice(0)) : undefined; },
    async put(req, res) { store.set(req.url, await res.arrayBuffer()); },
  };
}

function deps(over: Partial<Deps> = {}): Deps & { pending: Promise<unknown>[] } {
  const pending: Promise<unknown>[] = [];
  return {
    provider: mockProvider(), voice: "de-DE-KatjaNeural", allowedOrigins: [ORIGIN],
    cache: memCache(), bucket: null, limiter: memoryLimiter(100), defer: (p) => { pending.push(p); },
    pending, ...over,
  };
}
const get = (q: string, headers: Record<string, string> = { Origin: ORIGIN }) => new Request(`https://tts.example/tts?${q}`, { headers });

describe("providers", () => {
  it("Azure gets German SSML, the key in a header, and asks for MP3", async () => {
    const f = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    const p = azureProvider({ AZURE_SPEECH_KEY: "k", AZURE_REGION: "westeurope" }, f as unknown as typeof fetch);
    await p.synthesize({ text: "W – V", rate: "slow", voice: "de-DE-ConradNeural" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
    const h = init.headers as Record<string, string>;
    expect(h["Ocp-Apim-Subscription-Key"]).toBe("k");
    expect(h["X-Microsoft-OutputFormat"]).toContain("mp3");
    expect(init.body).toContain('xml:lang="de-DE"');
    expect(init.body).toContain('<voice name="de-DE-ConradNeural"><prosody rate="-35%">Weh<break time="300ms"/>Fau</prosody>');
  });
  it("Google gets languageCode de-DE and German plain text", async () => {
    const f = vi.fn(async () => Response.json({ audioContent: btoa("mp3") }));
    const p = googleProvider({ GOOGLE_TTS_KEY: "g" }, f as unknown as typeof fetch);
    const out = await p.synthesize({ text: "ma – me", rate: "normal", voice: "de-DE-Chirp3-HD-Kore" });
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.voice).toEqual({ languageCode: "de-DE", name: "de-DE-Chirp3-HD-Kore" });
    expect(body.input.text).toBe("mah, meh");
    expect(new TextDecoder().decode(out)).toBe("mp3");
  });
  it("refuses non-German or multilingual voices in config", () => {
    expect(() => selectProvider({ TTS_VOICE: "en-US-JennyMultilingualNeural" })).toThrow();
    expect(() => selectProvider({ TTS_VOICE: "de-DE-SeraphinaMultilingualNeural" })).toThrow();
    expect(selectProvider({ TTS_PROVIDER: "mock" }).provider.id).toBe("mock");
  });
});

describe("handler", () => {
  it("serves audio with CORS, then from cache", async () => {
    const synth = vi.fn(mockProvider().synthesize);
    const d = deps({ provider: { ...mockProvider(), synthesize: synth } });
    const r1 = await handle(get("text=Hallo%20Welt&rate=slow"), d);
    expect(r1.status).toBe(200);
    expect(r1.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(r1.headers.get("Content-Type")).toBe("audio/wav");
    expect(r1.headers.get("X-Cache")).toBe("MISS");
    await Promise.all(d.pending);
    const r2 = await handle(get("text=Hallo%20Welt&rate=slow"), d);
    expect(r2.headers.get("X-Cache")).toBe("HIT");
    expect(synth).toHaveBeenCalledTimes(1);
    expect(synth).toHaveBeenCalledWith({ text: "Hallo Welt", rate: "slow", voice: "de-DE-KatjaNeural" });
  });
  it("normal and slow are cached separately", async () => {
    const d = deps();
    await handle(get("text=Hallo"), d); await handle(get("text=Hallo&rate=slow"), d); await Promise.all(d.pending);
    expect((d.cache as ReturnType<typeof memCache>).store.size).toBe(2);
  });
  it("validates text and rate", async () => {
    const d = deps();
    expect((await handle(get("text=%20%20"), d)).status).toBe(400);
    expect((await handle(get("text=" + "a".repeat(301)), d)).status).toBe(400);
    expect((await handle(get("text=" + encodeURIComponent("مرحبا بك")), d)).status).toBe(400);
    expect((await handle(get("text=Hallo&rate=fast"), d)).status).toBe(400);
  });
  it("only allowed sites may use it (Origin or Referer); preflight works", async () => {
    const d = deps();
    expect((await handle(get("text=Hallo", { Origin: "https://evil.example" }), d)).status).toBe(403);
    expect((await handle(get("text=Hallo", {}), d)).status).toBe(403);
    expect((await handle(get("text=Hallo", { Referer: ORIGIN + "/#/lesson/a11-02" }), d)).status).toBe(200);
    // A learner opening a pronounce link from an AI chat (top-level navigation, Referer = the chat)
    const nav = { "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document", Referer: "https://claude.ai/" };
    const opened = await handle(get("text=Hallo", nav), d);
    expect(opened.status).toBe(200);
    expect(opened.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect((await handle(get("text=Hallo", { "Sec-Fetch-Mode": "no-cors", "Sec-Fetch-Dest": "audio", Referer: "https://evil.example/" }), d)).status).toBe(403); // embedding elsewhere
    const pre = await handle(new Request("https://tts.example/tts", { method: "OPTIONS", headers: { Origin: ORIGIN } }), d);
    expect(pre.status).toBe(204);
    expect(pre.headers.get("Access-Control-Allow-Methods")).toContain("GET");
    expect(callerOrigin(new Request("https://x", { headers: { Origin: "null" } }))).toBeNull();
  });
  it("rate-limits new clips per IP, but not cache hits", async () => {
    const d = deps({ limiter: memoryLimiter(2) });
    const ip = { Origin: ORIGIN, "CF-Connecting-IP": "1.2.3.4" };
    expect((await handle(get("text=eins", ip), d)).status).toBe(200);
    expect((await handle(get("text=zwei", ip), d)).status).toBe(200);
    await Promise.all(d.pending);
    const third = await handle(get("text=drei", ip), d);
    expect(third.status).toBe(429);
    expect(third.headers.get("Retry-After")).toBe("60");
    expect((await handle(get("text=eins", ip), d)).status).toBe(200); // cached
  });
  it("provider failure → 502 without leaking details", async () => {
    const failing: TtsProvider = { id: "azure", contentType: "audio/mpeg", synthesize: async () => { throw new Error("secret-key-in-message"); } };
    const r = await handle(get("text=Hallo"), deps({ provider: failing }));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain("secret");
  });
  it("health and 404", async () => {
    expect((await handle(new Request("https://tts.example/health"), deps())).status).toBe(200);
    expect((await handle(new Request("https://tts.example/other"), deps())).status).toBe(404);
  });
});

describe("range requests (Safari/iOS <audio>)", () => {
  it("answers bytes=a-b with 206 and Content-Range", async () => {
    const d = deps();
    const full = await handle(get("text=Hallo%20Welt"), d);
    const size = (await full.arrayBuffer()).byteLength;
    expect(full.headers.get("Accept-Ranges")).toBe("bytes");
    await Promise.all(d.pending);
    const part = await handle(get("text=Hallo%20Welt", { Origin: ORIGIN, Range: "bytes=0-9" }), d);
    expect(part.status).toBe(206);
    expect(part.headers.get("Content-Range")).toBe(`bytes 0-9/${size}`);
    expect((await part.arrayBuffer()).byteLength).toBe(10);
    const bad = await handle(get("text=Hallo%20Welt", { Origin: ORIGIN, Range: `bytes=${size + 5}-` }), d);
    expect(bad.status).toBe(416);
  });
  it("parseRange handles open and suffix ranges", async () => {
    const { parseRange } = await import("./handler");
    expect(parseRange("bytes=0-", 100)).toEqual([0, 99]);
    expect(parseRange("bytes=-10", 100)).toEqual([90, 99]);
    expect(parseRange("bytes=50-500", 100)).toEqual([50, 99]);
    expect(parseRange("bytes=x", 100)).toBeNull();
  });
});

describe("abuse protection", () => {
  it("a daily character budget stops new clips (cache hits still work)", async () => {
    const { memoryBudget } = await import("./ratelimit");
    const d = deps({ budget: memoryBudget(12) });
    expect((await handle(get("text=Hallo%20Welt"), d)).status).toBe(200); // 10 chars
    await Promise.all(d.pending);
    expect((await handle(get("text=Tschuess"), d)).status).toBe(429);
    expect((await handle(get("text=Hallo%20Welt"), d)).status).toBe(200);
  });
  it("mock and real providers never share cached clips", async () => {
    const cache = memCache();
    const a = deps({ cache }), b = deps({ cache, provider: { ...mockProvider(), id: "azure" } });
    await handle(get("text=Hallo"), a); await Promise.all(a.pending);
    expect((await handle(get("text=Hallo"), b)).headers.get("X-Cache")).toBe("MISS");
  });
  it("the memory limiter drops only idle IPs when it grows", async () => {
    const t = 0;
    const lim = memoryLimiter(1, () => t);
    expect(await lim("busy")).toBe(true);
    for (let i = 0; i < 5001; i++) await lim("ip" + i);
    expect(await lim("busy")).toBe(false); // still limited within the minute
  });
});

describe("POST /assess", () => {
  const wav = new Uint8Array(4000).buffer;
  const post = (q: string, body: ArrayBuffer, headers: Record<string, string> = {}) =>
    new Request(`https://tts.example/assess?${q}`, { method: "POST", body, headers: { Origin: ORIGIN, "Content-Type": "audio/wav", ...headers } });

  it("scores German speech (mock) and is never cached", async () => {
    const { mockAssessor } = await import("./providers");
    const r = await handle(post("text=Die%20Stra%C3%9Fe%20ist%20sch%C3%B6n.", wav), deps({ assessor: mockAssessor() }));
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const { assessment } = (await r.json()) as { assessment: { words: { word: string; error: string }[] } };
    expect(assessment.words.find((w) => w.word === "schön")?.error).toBe("Mispronunciation");
  });
  it("sends Azure the WAV, de-DE and the assessment header", async () => {
    const { azureAssessor } = await import("./providers");
    const f = vi.fn(async () => Response.json({ RecognitionStatus: "Success", NBest: [{ Display: "Hallo", PronScore: 90, Words: [] }] }));
    await azureAssessor({ AZURE_SPEECH_KEY: "k", AZURE_REGION: "westeurope" }, f as unknown as typeof fetch).assess(wav, "Hallo");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("westeurope.stt.speech.microsoft.com");
    expect(url).toContain("language=de-DE");
    const h = init.headers as Record<string, string>;
    expect(h["Content-Type"]).toContain("samplerate=16000");
    expect(JSON.parse(atob(h["Pronunciation-Assessment"]))).toMatchObject({ ReferenceText: "Hallo", Granularity: "Phoneme" });
  });
  it("validates origin, method, type, size and text", async () => {
    const { mockAssessor } = await import("./providers");
    const d = deps({ assessor: mockAssessor() });
    expect((await handle(post("text=Hallo", wav, { Origin: "https://evil.example" }), d)).status).toBe(403);
    expect((await handle(post("text=Hallo", wav, { "Content-Type": "audio/webm" }), d)).status).toBe(415);
    expect((await handle(post("text=Hallo", new Uint8Array(1_000_001).buffer), d)).status).toBe(413);
    expect((await handle(post("text=Hallo", new Uint8Array(10).buffer), d)).status).toBe(400);
    expect((await handle(post("text=", wav), d)).status).toBe(400);
    expect((await handle(new Request("https://tts.example/assess?text=Hallo", { headers: { Origin: ORIGIN } }), d)).status).toBe(405);
    expect((await handle(post("text=Hallo", wav), deps())).status).toBe(501); // not configured
  });
  it("streams uploads with a hard cap (no Content-Length needed) and budgets audio seconds", async () => {
    const { mockAssessor, selectAssessor } = await import("./providers");
    const { memoryBudget } = await import("./ratelimit");
    const big = new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < 20; i++) c.enqueue(new Uint8Array(100_000)); c.close(); } });
    const chunked = new Request("https://tts.example/assess?text=Hallo", { method: "POST", body: big, headers: { Origin: ORIGIN, "Content-Type": "audio/wav" }, duplex: "half" } as RequestInit);
    expect((await handle(chunked, deps({ assessor: mockAssessor() }))).status).toBe(413);
    const d = deps({ assessor: mockAssessor(), assessBudget: memoryBudget(1) }); // 1 second per day
    expect((await handle(post("text=Hallo", new Uint8Array(32_000).buffer), d)).status).toBe(200);
    expect((await handle(post("text=Hallo", new Uint8Array(32_000).buffer), d)).status).toBe(429);
    expect(selectAssessor({ TTS_PROVIDER: "azure" })).toBeNull(); // no key → not offered
  });
  it("health says whether assessment is available", async () => {
    const { mockAssessor } = await import("./providers");
    const h = await handle(new Request("https://tts.example/health"), deps({ assessor: mockAssessor() }));
    expect(await h.json()).toMatchObject({ assess: true });
  });
});
