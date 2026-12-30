/**
 * `npm run pictures`: download a photo for each word in src/content/pictures.json from Wikimedia Commons
 * (the lead photo of its German Wikipedia article, free licences only). Writes public/pictures/photo/,
 * the credits, and tools/pictures/review.html to look through before committing.
 * To reject a photo, set "photo": false for that word in pictures.json: it keeps our drawing.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pick } from "./commons.mjs";

const root = resolve(import.meta.dirname, "../..");
const file = resolve(root, "src/content/pictures.json");
const data = JSON.parse(await readFile(file, "utf8"));
const UA = { "User-Agent": "DeutschPfad-pictures/1.0 (free German course; github.com/noufel-boulkroune/deutschpfad)" };

async function get(url, as = "json") {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return as === "json" ? r.json() : Buffer.from(await r.arrayBuffer());
}
const api = (host, params) => `https://${host}/w/api.php?` + new URLSearchParams({ format: "json", formatversion: "2", action: "query", ...params });

await mkdir(resolve(root, "public/pictures/photo"), { recursive: true });
const redo = process.argv.includes("--all");
for (const [de, w] of Object.entries(data.words)) {
  if (!w.wiki || w.photo === false || (w.photo && !redo)) continue;
  try {
    const page = (await get(api("de.wikipedia.org", { titles: w.wiki, prop: "pageimages", piprop: "name", redirects: "1" }))).query.pages[0];
    if (!page.pageimage) { console.log(`- ${de}: no photo on the article`); continue; }
    const info = (await get(api("commons.wikimedia.org", { titles: `File:${page.pageimage}`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "500" }))).query.pages[0].imageinfo?.[0];
    const got = pick(info);
    if (!got || !/\.(jpe?g|png)(\?|$)/i.test(got.src)) { console.log(`- ${de}: not a free photo, keeping the drawing`); continue; }
    const name = `${w.drawing ?? w.wiki.toLowerCase()}.${/\.png(\?|$)/i.test(got.src) ? "png" : "jpg"}`;
    await writeFile(resolve(root, "public/pictures/photo", name), await get(got.src, "bytes"));
    w.photo = name;
    w.credit = { author: got.author, license: got.license, url: got.url };
    console.log(`+ ${de}: ${got.license}`);
  } catch (e) {
    console.log(`! ${de}: ${e.message}`);
  }
}
await writeFile(file, JSON.stringify(data, null, 2) + "\n");

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const cards = Object.entries(data.words).map(([de, w]) => `<figure><img src="${w.photo ? `../../public/pictures/photo/${w.photo}` : `../../public/pictures/drawings/${w.drawing}.svg`}" alt=""><figcaption><b>${esc(de)}</b><br><small>${w.credit ? esc(`${w.credit.author} · ${w.credit.license}`) : "our drawing"}</small></figcaption></figure>`);
await writeFile(resolve(root, "tools/pictures/review.html"), `<!doctype html><meta charset="utf-8"><title>Pictures to check</title><style>body{font-family:sans-serif;display:flex;flex-wrap:wrap;gap:16px}figure{width:220px;margin:0}img{width:220px;height:220px;object-fit:cover;border-radius:10px}</style>${cards.join("")}\n`);
console.log("\nCheck them: open tools/pictures/review.html in your browser.");
