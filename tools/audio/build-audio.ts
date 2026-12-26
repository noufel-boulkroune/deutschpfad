/**
 * Generates natural German audio for every word and phrase in the course.
 *
 *   npm run audio
 *
 * 1. Collects every German text (src/content/audioTexts.ts).
 * 2. Synthesises each one twice (normal + slow) with a neural German voice.
 *    Clips are cached in tools/audio/.cache, so re-runs only create new ones.
 * 3. Joins each lesson's clips into one "audio pack" (public/audio/<lesson>.<hash>.mp3)
 *    and writes src/content/audio/manifest.json with each clip's position.
 *
 * Voice: Microsoft "Katja" neural (de-DE).
 * Backend (tools/audio/backend.ts): the OFFICIAL Azure Speech API when AZURE_SPEECH_KEY is set
 * (env or tts-worker/.dev.vars) — same adapter + SSML rules as the TTS Worker; otherwise the
 * free, unofficial Edge read-aloud service. Azure free tier: keep AZURE_RPM ≤ 20 requests/min.
 * Needs ffmpeg (brew install ffmpeg). See README → "Audio".
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { audioKey, collectAudioTexts, type AudioText } from "../../src/content/audioTexts";
import { isGermanVoiceName } from "../../src/domain/germanSpeech";
import { extrasByLesson, withExtras } from "../../src/content/extras";
import type { ExtraFile, Lesson, Level, ListeningFile, ListeningUnit, VocabTopic, Vocabulary } from "../../src/content/types";
import { azureProvider, ProviderError } from "../../tts-worker/src/providers";
import { cacheMaterial, chooseBackend, clipInput, parseDevVars, type Backend } from "./backend";

const ROOT = resolve(import.meta.dirname, "../..");
const CACHE = join(ROOT, "tools/audio/.cache");
const OUT = join(ROOT, "public/audio");
const MANIFEST = join(ROOT, "src/content/audio/manifest.json");
const DEV_VARS = join(ROOT, "tts-worker/.dev.vars");
const BACKEND: Backend = chooseBackend(process.env, existsSync(DEV_VARS) ? parseDevVars(readFileSync(DEV_VARS, "utf8")) : {});
const VOICE = BACKEND.voice;
/** Dialogue speaker B (U5.1): a male German neural voice (de-DE, never Multilingual). */
const MALE_VOICE = process.env.MALE_VOICE ?? "de-DE-ConradNeural";
if (!isGermanVoiceName(MALE_VOICE)) throw new Error(`MALE_VOICE must be a de-DE voice and not Multilingual: ${MALE_VOICE}`);
type Job = { spoken: string; slow: boolean; male?: boolean };
const voiceOf = (male?: boolean) => (male ? MALE_VOICE : VOICE);
const SLOW = "-35%";
const RATE = 24000; // Hz, mono
const GAP = 0.35; // seconds of silence between clips in a pack
const PAD = 0.06; // seconds kept before/after each clip
const WORKERS = Number(process.env.WORKERS ?? 6);

mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

/** Vocabulary topics of every level. */
function loadTopics(): VocabTopic[] {
  const levelsDir = join(ROOT, "src/content/levels");
  return readdirSync(levelsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(levelsDir, d.name, "vocabulary.json")))
    .flatMap((d) => (JSON.parse(readFileSync(join(levelsDir, d.name, "vocabulary.json"), "utf8")) as Vocabulary).topics);
}

/** Dialogues + stories per Stunde (U5). */
function loadListening(): ListeningUnit[] {
  const levelsDir = join(ROOT, "src/content/levels");
  return readdirSync(levelsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(levelsDir, d.name, "listening")))
    .flatMap((d) => readdirSync(join(levelsDir, d.name, "listening")).filter((f) => f.endsWith(".json")).sort().flatMap((f) => (JSON.parse(readFileSync(join(levelsDir, d.name, "listening", f), "utf8")) as ListeningFile).units));
}

/** Lessons in course order, read straight from the JSON files. */
function loadLessons(): Lesson[] {
  const levelsDir = join(ROOT, "src/content/levels");
  const out: Lesson[] = [];
  for (const dir of readdirSync(levelsDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const level = JSON.parse(readFileSync(join(levelsDir, dir.name, "level.json"), "utf8")) as Level;
    const extraDir = join(levelsDir, dir.name, "extra");
    const extras = extrasByLesson(existsSync(extraDir) ? readdirSync(extraDir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(extraDir, f), "utf8")) as ExtraFile) : []);
    for (const u of level.units) for (const { id } of u.lessons) {
      const f = join(levelsDir, dir.name, "lessons", id + ".json");
      if (existsSync(f)) out.push(withExtras(JSON.parse(readFileSync(f, "utf8")) as Lesson, extras));
    }
  }
  return out;
}

/** Extra practice packs (W vs V, du/er/ihr, introduce yourself): one audio pack each. */
function loadPacks(): Lesson[] {
  const levelsDir = join(ROOT, "src/content/levels");
  return readdirSync(levelsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(levelsDir, d.name, "packs")))
    .flatMap((d) => readdirSync(join(levelsDir, d.name, "packs")).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(levelsDir, d.name, "packs", f), "utf8")) as Lesson));
}

const sha = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const cachePath = (spoken: string, slow: boolean, male?: boolean) => join(CACHE, `${sha(cacheMaterial(male ? { ...BACKEND, voice: MALE_VOICE } : BACKEND, slow, spoken))}.mp3`);

/** Official Azure API, one request at a time within the free tier's rate limit. */
async function synthesiseAzure(todo: Job[], b: Extract<Backend, { id: "azure" }>) {
  const provider = azureProvider({ AZURE_SPEECH_KEY: b.key, AZURE_REGION: b.region });
  const gap = Math.ceil(60_000 / Math.max(1, b.perMinute));
  let done = 0;
  for (const job of todo) {
    for (let attempt = 1; ; attempt++) {
      const started = Date.now();
      try {
        const mp3 = await provider.synthesize({ text: job.spoken, rate: job.slow ? "slow" : "normal", voice: job.male ? MALE_VOICE : b.voice });
        writeFileSync(cachePath(job.spoken, job.slow, job.male), Buffer.from(mp3));
        await new Promise((r) => setTimeout(r, Math.max(0, gap - (Date.now() - started))));
        break;
      } catch (e) {
        const retry = !(e instanceof ProviderError) || e.retryable; // 400/401/403 won't get better
        if (!retry || attempt >= 4) throw new Error(`Azure TTS failed for "${job.spoken}"`, { cause: e });
        await new Promise((r) => setTimeout(r, 5000 * attempt)); // 429 on the free tier: back off
      }
    }
    if (++done % 20 === 0) console.log(`  ${done}/${todo.length}`);
  }
}

async function synthesise(jobs: Job[]) {
  const todo = jobs.filter((j) => !existsSync(cachePath(j.spoken, j.slow, j.male)));
  if (!todo.length) return;
  console.log(`Synthesising ${todo.length} clips with ${VOICE} via ${BACKEND.id === "azure" ? `the official Azure API (${BACKEND.region})` : "the Edge read-aloud service"}…`);
  if (BACKEND.id === "azure") return synthesiseAzure(todo, BACKEND);
  let done = 0;
  const worker = async (w: number) => {
    // one connection per voice (the female course voice, the male dialogue voice)
    const conns = new Map<string, MsEdgeTTS>();
    for (let i = w; i < todo.length; i += WORKERS) {
      const job = todo[i];
      const voice = voiceOf(job.male);
      for (let attempt = 1; ; attempt++) {
        try {
          let tts = conns.get(voice);
          if (!tts) { tts = new MsEdgeTTS(); await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3); conns.set(voice, tts); }
          const dir = join(CACHE, `tmp-${w}`);
          mkdirSync(dir, { recursive: true });
          const { audioFilePath } = await tts.toFile(dir, job.spoken, job.slow ? { rate: SLOW } : undefined);
          renameSync(audioFilePath, cachePath(job.spoken, job.slow, job.male));
          break;
        } catch (e) {
          conns.get(voice)?.close(); conns.delete(voice);
          if (attempt >= 4) throw new Error(`TTS failed for "${job.spoken}"`, { cause: e });
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
      }
      if (++done % 50 === 0) console.log(`  ${done}/${todo.length}`);
    }
    for (const c of conns.values()) c.close();
  };
  await Promise.all(Array.from({ length: WORKERS }, (_, w) => worker(w)));
  for (let w = 0; w < WORKERS; w++) rmSync(join(CACHE, `tmp-${w}`), { recursive: true, force: true });
}

/** Decode an mp3 to 16-bit mono PCM, trimming the silence the voice adds. */
function decode(file: string): Int16Array {
  const trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse";
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-af", trim, "-f", "s16le", "-ac", "1", "-ar", String(RATE), "-"], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${file}: ${r.stderr}`);
  return new Int16Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 2);
}

function buildPack(pack: string, items: AudioText[], clips: Record<string, [string, number, number, number, number]>): string {
  const parts: Int16Array[] = [];
  let pos = 0;
  const silence = (sec: number) => { const s = new Int16Array(Math.round(sec * RATE)); parts.push(s); pos += s.length; };
  const place = (pcm: Int16Array) => {
    silence(PAD);
    const start = pos / RATE - PAD;
    parts.push(pcm); pos += pcm.length;
    silence(PAD);
    const dur = pos / RATE - start;
    silence(GAP);
    return [start, dur] as const;
  };
  silence(0.1);
  for (const it of items) {
    const spoken = clipInput(BACKEND, it.text);
    const [s, d] = place(decode(cachePath(spoken, false, it.male)));
    const [ss, sd] = place(decode(cachePath(spoken, true, it.male)));
    clips[audioKey(it)] = [pack, +s.toFixed(3), +d.toFixed(3), +ss.toFixed(3), +sd.toFixed(3)];
  }
  const pcm = Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength)));
  const r = spawnSync("ffmpeg", ["-v", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", "-f", "mp3", "-"], { input: pcm, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg encode failed for ${pack}: ${r.stderr}`);
  const name = `${pack}.${createHash("sha1").update(r.stdout).digest("hex").slice(0, 8)}.mp3`;
  writeFileSync(join(OUT, name), r.stdout);
  return name;
}

async function main() {
  const texts = collectAudioTexts([...loadLessons(), ...loadPacks()], loadTopics(), loadListening());
  console.log(`${texts.length} German texts to voice.`);
  const jobs: Job[] = texts.flatMap((t) => [{ spoken: clipInput(BACKEND, t.text), slow: false, male: t.male }, { spoken: clipInput(BACKEND, t.text), slow: true, male: t.male }]);
  await synthesise(jobs);

  const byPack = new Map<string, AudioText[]>();
  for (const t of texts) byPack.set(t.pack, [...(byPack.get(t.pack) ?? []), t]);
  const packs: Record<string, string> = {};
  const clips: Record<string, [string, number, number, number, number]> = {};
  for (const [pack, items] of byPack) packs[pack] = buildPack(pack, items, clips);

  // remove packs that are no longer used
  const keep = new Set(Object.values(packs));
  for (const f of readdirSync(OUT)) if (f.endsWith(".mp3") && !keep.has(f)) rmSync(join(OUT, f));

  writeFileSync(MANIFEST, JSON.stringify({ voice: VOICE, packs, clips }) + "\n");
  const size = [...keep].reduce((a, f) => a + readFileSync(join(OUT, f)).length, 0);
  console.log(`Wrote ${keep.size} packs (${(size / 1e6).toFixed(1)} MB) and the manifest.`);

  // Did the voice say what the screen shows? (X once came out as "neun", mo as "Montag".)
  const { checkCollisions } = await import("./check-collisions");
  const hits = checkCollisions(texts.map((t) => t.text));
  if (hits.length) {
    console.error(`Audio check FAILED — different texts sound the same (fix the spelling sent to the voice in src/domain/german.ts):`);
    for (const h of hits) console.error(`  "${h.a}" ≈ "${h.b}"`);
    process.exit(1);
  }
  console.log("Audio check: no two different texts sound the same.");
}

main().catch((e) => { console.error(e); process.exit(1); });
