/** Tiny HTML helpers for the static study pages (everything is escaped). */
import { contentSecurityPolicy, cspMeta } from "./csp";
export const esc = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** JSON for a <script type="application/ld+json"> block (no "</script>" breakout). */
export const jsonLd = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

export const de = (s: string) => `<span lang="de" dir="ltr">${esc(s)}</span>`;
export const ar = (s: string) => `<span lang="ar" dir="rtl">${esc(s)}</span>`;

export const STYLE = `
:root{--ink:#171a2b;--muted:#525873;--line:#e2e5f0;--bg:#f4f5fb;--card:#fff;--accent:#ffc53d;--good:#1f7a45;--brand:#4f46e5;--on-brand:#fff;--shadow:0 1px 2px rgba(23,26,43,.06),0 6px 18px rgba(23,26,43,.07)}
@media (prefers-color-scheme:dark){:root{--ink:#eef0f8;--muted:#a6abc1;--line:#2c2f3d;--bg:#101117;--card:#191b24;--good:#5cc98a;--brand:#a5a1ff;--on-brand:#15123a;--shadow:0 8px 22px rgba(0,0,0,.3)}}
*{box-sizing:border-box}body{margin:0;font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic",sans-serif;color:var(--ink);background:var(--bg)}
main{max-width:860px;margin:0 auto;padding:16px}header.site{background:var(--card);color:var(--ink);border-bottom:1px solid var(--line)}header.site div{max-width:860px;margin:0 auto;padding:12px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
header.site a{color:var(--ink);text-decoration:none;font-weight:700}header.site b{color:var(--brand)}
nav.crumbs{font-size:.9rem;color:var(--muted);margin:8px 0}nav.crumbs a{color:inherit}
h1{font-size:1.7rem;line-height:1.25;margin:.3em 0}h2{margin-top:1.6em;font-size:1.25rem}h3{font-size:1.05rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:16px 0;box-shadow:var(--shadow)}
.muted{color:var(--muted)}[lang=ar]{font-family:"Noto Sans Arabic",Tahoma,sans-serif}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
.btn{display:inline-block;background:var(--brand);color:var(--on-brand);padding:10px 16px;border-radius:12px;text-decoration:none;font-weight:700;border:0;font:inherit;cursor:pointer}
.btn.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 2px var(--line)}
.tablewrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.95rem}th,td{text-align:start;padding:7px 9px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:.78rem;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}td:first-child{font-weight:600}
td[lang=ar]{text-align:right}details{margin:6px 0}summary{cursor:pointer;color:var(--good);font-weight:600}
ol.practice li{margin:10px 0}.pager{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:24px 0}
textarea{width:100%;font:inherit;font-size:16px}ul.lessons{padding-inline-start:20px}ul.lessons li{margin:4px 0}footer{max-width:860px;margin:30px auto;padding:0 16px;color:var(--muted);font-size:.9rem}
@media print{:root{--ink:#000;--muted:#444;--line:#bbb;--bg:#fff;--card:#fff;--good:#000}header.site,.actions,.pager,.noprint{display:none!important}body{background:#fff;color:#000}.card{box-shadow:none;border:1px solid #ccc}details::details-content{content-visibility:visible;display:block}summary{color:#000}}
`;

export function page(o: { lang?: "en" | "ar"; title: string; description: string; canonical?: string; image?: string; root: string; jsonLd: unknown[]; body: string; og?: { type: string } }): string {
  const arabic = o.lang === "ar";
  return `<!doctype html>
<html lang="${arabic ? 'ar" dir="rtl' : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cspMeta(contentSecurityPolicy({ kind: "study" }))}
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
${o.canonical ? `<link rel="canonical" href="${esc(o.canonical)}">` : ""}
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:type" content="${esc(o.og?.type ?? "article")}">
${o.canonical ? `<meta property="og:url" content="${esc(o.canonical)}">` : ""}
<meta property="og:site_name" content="DeutschPfad">
${o.image ? `<meta property="og:image" content="${esc(o.image)}">` : ""}
<meta name="twitter:card" content="summary">
<link rel="icon" href="${o.root}icons/icon.svg" type="image/svg+xml">
<link rel="alternate" type="text/plain" title="LLM-friendly course summary" href="${o.root}llms.txt">
<style>${STYLE}</style>
${o.jsonLd.map(jsonLd).join("\n")}
</head>
<body>
<header class="site"><div><a href="${o.root}learn/">Deutsch<b>Pfad</b></a><span class="muted">${arabic ? "الألمانية A1 مجانًا" : "Free German A1 · English &amp; العربية"}</span><a class="btn" style="margin-inline-start:auto;background:var(--brand);color:var(--on-brand)" href="${o.root}#/">${arabic ? "افتح التطبيق" : "Open the app"}</a></div></header>
<main>
${o.body}
</main>
<script src="${o.root}learn/study.js" defer></script>
<footer>${arabic ? "DeutschPfad مجاني. الدروس مادة أصلية تتبع ترتيب دورة A1 المعتاد." : "DeutschPfad is free. Lessons are original material that follows a typical A1 course order, with explanations in English and Arabic."} <a href="${o.root}about/">${arabic ? "حول الموقع" : "About"}</a> · <a href="${o.root}llms.txt">llms.txt</a></footer>
</body>
</html>
`;
}
