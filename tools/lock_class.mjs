/**
 * Encrypt private/class-private.js -> public/class-locked.js with a class code.
 * Same format as tools/lock_class.py (PBKDF2-SHA256 200k → AES-GCM), no Python packages needed.
 *   node tools/lock_class.mjs "your-class-code"     (≥ 12 random characters: the file is public)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto as crypto } from "node:crypto";

const code = (process.argv[2] ?? "").trim();
if (code.length < 12) { console.error("Use a class code of at least 12 characters."); process.exit(1); }
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "private", "class-private.js"), "utf8");
const data = JSON.parse(src.match(/window\.CLASS = (.*);\s*$/s)[1].replaceAll("<\\/", "</"));
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 200000;
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data))));
const b64 = (b) => Buffer.from(b).toString("base64");
const units = [...new Set([...Object.keys(data.videos), ...Object.keys(data.notes)])].sort();
const out = { salt: b64(salt), iv: b64(iv), iter, units, data: b64(ct) };
writeFileSync(join(root, "public", "class-locked.js"), "/* Encrypted class materials. Unlock in the app with the class code. */\nwindow.CLASS_LOCKED = " + JSON.stringify(out) + ";\n");
console.log("Wrote public/class-locked.js for units:", units.join(", "));
