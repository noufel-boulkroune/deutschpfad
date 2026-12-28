/**
 * Test-only class materials with FAKE data, in the same format as tools/lock_class.mjs
 * (PBKDF2-SHA256 → AES-GCM). The codes below are test codes, never the real class code.
 *   node tools/test/make-class-fixture.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto as crypto } from "node:crypto";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "e2e-pwa", "fixtures");
const data = {
  videos: {
    s1: "https://www.awesomescreenshot.com/video/1000001?key=0000aaaa0000bbbb",
    s2: "https://www.awesomescreenshot.com/video/1000002?key=0000cccc0000dddd",
  },
  notes: { s1: [{ title: "Test notes Stunde 1", html: "<p>Hallo, ich heiße Test.</p>" }] },
};
const units = ["rev", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9"];
const b64 = (b) => Buffer.from(b).toString("base64");

async function lock(code, file) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 1000; // low on purpose: fast tests
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data))));
  const locked = { salt: b64(salt), iv: b64(iv), iter, units, data: b64(ct) };
  writeFileSync(join(out, file), "/* TEST FIXTURE: fake class materials (tools/test/make-class-fixture.mjs). */\nwindow.CLASS_LOCKED = " + JSON.stringify(locked) + ";\n");
  console.log("Wrote e2e-pwa/fixtures/" + file);
}

mkdirSync(out, { recursive: true });
await lock("test-class-code-0000", "class-locked.fixture.js");
await lock("test-class-code-1111", "class-locked.relocked.fixture.js");
