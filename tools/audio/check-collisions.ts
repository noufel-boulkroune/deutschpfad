/**
 * Audio collision check (bug 2026-12-19: the letter "X", sent as "Ix", was read as the Roman
 * numeral IX and recorded as "neun"). Decodes every recorded clip and fails when two DIFFERENT
 * spoken texts sound the same (near-identical loudness envelope of the same length) — the voice
 * then said something other than what the screen shows.
 *   npm run audio:check   (needs ffmpeg and tools/audio/.cache; runs at the end of `npm run audio`)
 * Limits: it finds clips that sound like ANOTHER clip of the course (normal and slow, lengths within
 * 10 %). A misread into a word that isn't in the course still needs the ear (#/dev/audio-check).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { cacheMaterial, chooseBackend, clipInput, parseDevVars } from "./backend";

const ROOT = resolve(import.meta.dirname, "../..");
const DEV_VARS = join(ROOT, "tts-worker/.dev.vars");
const BACKEND = chooseBackend(process.env, existsSync(DEV_VARS) ? parseDevVars(readFileSync(DEV_VARS, "utf8")) : {});
const sha = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const cachePath = (spoken: string, slow = false) => join(ROOT, "tools/audio/.cache", `${sha(cacheMaterial(BACKEND, slow, spoken))}.mp3`);
const TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse";

/**
 * A clip's fingerprint: per 20 ms frame, the log energy in 12 frequency bands (150–3500 Hz).
 * Two recordings of the same words match almost exactly; different words don't.
 */
const BANDS = Array.from({ length: 12 }, (_, i) => 150 * Math.pow(3500 / 150, i / 11));
function fingerprint(file: string): number[] {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-af", TRIM, "-f", "s16le", "-ac", "1", "-ar", "8000", "-"], { maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${file}`);
  const pcm = new Int16Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 2);
  const N = 160, out: number[] = [];
  for (let i = 0; i + N <= pcm.length; i += N) {
    for (const f of BANDS) {
      let re = 0, im = 0;
      const w = (2 * Math.PI * f) / 8000;
      for (let k = 0; k < N; k++) { const x = pcm[i + k] / 32768; re += x * Math.cos(w * k); im -= x * Math.sin(w * k); }
      out.push(Math.log(1e-6 + re * re + im * im));
    }
  }
  return out;
}
const NB = 12;
/** Stretch a fingerprint (frames × 12 bands) to `frames` frames (linear interpolation per band). */
export function resample(fp: number[], frames: number): number[] {
  const n = fp.length / NB;
  if (n === frames) return fp;
  const out: number[] = [];
  for (let f = 0; f < frames; f++) {
    const x = frames === 1 ? 0 : (f * (n - 1)) / (frames - 1);
    const i = Math.floor(x), j = Math.min(n - 1, i + 1), w = x - i;
    for (let b = 0; b < NB; b++) out.push(fp[i * NB + b] * (1 - w) + fp[j * NB + b] * w);
  }
  return out;
}
/** Lengths may differ by this much (a misread can be a few frames longer or shorter). */
export const LENGTH_TOLERANCE = 0.1;

/** Pearson correlation of two fingerprints; lengths within 10 % are stretched to match (else 0). */
export function similarity(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  const [la, lb] = [a.length / NB, b.length / NB];
  if (Math.max(la, lb) > Math.min(la, lb) * (1 + LENGTH_TOLERANCE)) return 0;
  if (la !== lb) { const n = Math.min(la, lb); a = resample(a, n); b = resample(b, n); }
  const mean = (x: number[]) => x.reduce((p, c) => p + c, 0) / x.length;
  const ma = mean(a), mb = mean(b);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
export const SAME = 0.98;
const same = (t: string) => t.replace(/^m:/, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Real German homophones: they SHOULD sound the same. Anything else that matches is a misread. */
export const HOMOPHONES: [string, string, string][] = [
  ["S", "es", "letter S is named \"Ess\", like the word es"],
  ["W", "we", "letter W is named \"Weh\", like the syllable we"],
  ["R", "er", "UNVERIFIED: the letter R is [ɛʁ], er is [eːɐ̯]; the voice says both alike whatever the spelling (Err, Ärr) — owner to judge by ear on #/dev/audio-check"],
  ["T", "Tee", "letter T is named \"Teh\", like Tee"],
  ["wi", "wie", "the syllable wi and the word wie are both [viː]"],
  ["man", "Mann", "man and Mann are pronounced the same"],
  ["Kaffee", "Café", "UNVERIFIED: they differ in stress and vowel length (ˈkafe / kaˈfeː); owner to listen on #/dev/audio-check (lesson a11-10 and the s5 story) — if Café sounds like Kaffee, respell it for the voice"],
];
const allowed = (a: string, b: string) => HOMOPHONES.some(([x, y]) => (same(a) === same(x) && same(b) === same(y)) || (same(a) === same(y) && same(b) === same(x)));

/** Different texts (normal AND slow clips) whose recordings sound the same — except listed homophones. */
export function checkCollisions(texts: string[]): { a: string; b: string; sim: number; slow: boolean }[] {
  const bySpoken = new Map<string, string>(); // spoken → first displayed text
  for (const t of texts) { const s = clipInput(BACKEND, t); if (!bySpoken.has(s)) bySpoken.set(s, t); }
  const hits: { a: string; b: string; sim: number; slow: boolean }[] = [];
  for (const slow of [false, true]) {
    const envs: { text: string; env: number[]; n: number }[] = [];
    for (const [spoken, text] of bySpoken) {
      const f = cachePath(spoken, slow);
      if (existsSync(f)) { const env = fingerprint(f); envs.push({ text, env, n: env.length / NB }); }
    }
    envs.sort((x, y) => x.n - y.n);
    for (let i = 0; i < envs.length; i++) {
      for (let j = i + 1; j < envs.length && envs[j].n <= envs[i].n * (1 + LENGTH_TOLERANCE); j++) {
        // the same word with different capitals or punctuation ("wer" / "Wer") rightly sounds the same
        if (same(envs[i].text) === same(envs[j].text)) continue;
        const sim = similarity(envs[i].env, envs[j].env);
        if (sim >= SAME && !allowed(envs[i].text, envs[j].text)) hits.push({ a: envs[i].text, b: envs[j].text, sim, slow });
      }
    }
  }
  return hits;
}

if (process.argv[1]?.endsWith("check-collisions.ts")) {
  const manifest = JSON.parse(readFileSync(join(ROOT, "src/content/audio/manifest.json"), "utf8")) as { clips: Record<string, unknown> };
  const hits = checkCollisions(Object.keys(manifest.clips));
  if (hits.length) {
    console.error(`audio check: ${hits.length} pair(s) of different texts sound the same:`);
    for (const h of hits) console.error(`  "${h.a}"  ≈  "${h.b}"  (${h.sim.toFixed(3)}${h.slow ? ", slow" : ""})`);
    process.exit(1);
  }
  console.log(`audio check: ${Object.keys(manifest.clips).length} clips, no two different texts sound the same.`);
}
