/** Validates every generated study page and discovery file (roadmap 4.4). */
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { JSDOM } from "jsdom";
import { beforeAll, describe, expect, it } from "vitest";
import { loadCourse } from "../content/load";
import { buildAll } from "./build-pages";

const SITE = "https://deutschpfad.example";
const course = loadCourse();
const lessonCount = course.reduce((a, l) => a + l.lessons.length, 0);
let out = "", rel = "";

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), "dp-seo-"));
  rel = mkdtempSync(join(tmpdir(), "dp-seo-rel-"));
  buildAll({ outDir: out, siteUrl: SITE });
  buildAll({ outDir: rel });
});

describe("study pages", () => {
  it("writes the index, one page per lesson, the vocabulary page and discovery files", () => {
    const html = walk(join(out, "learn")).filter((f) => f.endsWith(".html"));
    expect(html.length).toBe(1 + course.length * (lessonCount / course.length + 2)); // index + per level: redirect + lessons + vocabulary
    for (const f of ["robots.txt", "llms.txt", "llms-full.txt", "sitemap.xml"]) expect(existsSync(join(out, f)), f).toBe(true);
  });

  it("every page is valid: lang, one h1, title, description, canonical, parseable JSON-LD, working links", () => {
    const pages = walk(join(out, "learn")).filter((f) => f.endsWith("index.html") && readFileSync(f, "utf8").includes("<main>"));
    expect(pages.length).toBe(lessonCount + 1 + course.length);
    for (const f of pages) {
      const name = relative(out, f);
      const doc = new JSDOM(readFileSync(f, "utf8")).window.document;
      expect(doc.documentElement.lang, name).toBe("en");
      expect(doc.querySelectorAll("h1").length, name).toBe(1);
      expect(doc.title.length, name).toBeGreaterThan(10);
      expect(doc.title.length, name).toBeLessThan(120);
      expect(doc.querySelector('meta[name="description"]')?.getAttribute("content")?.length ?? 0, name).toBeGreaterThan(40);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")?.startsWith(SITE + "/learn/"), name).toBe(true);
      const ld = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!));
      expect(ld.length, name).toBeGreaterThan(0);
      for (const d of ld) { expect(d["@context"]).toBe("https://schema.org"); expect(typeof d["@type"]).toBe("string"); }
      for (const a of doc.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href")!;
        if (/^(https?:|#)/.test(href) || href.includes("#/")) continue; // external links and app routes
        const target = resolve(dirname(f), href.split("#")[0]);
        const file = href.endsWith("/") || href.split("#")[0].endsWith("/") ? join(target, "index.html") : target;
        if (/icons\/|class-locked/.test(href)) continue;
        expect(existsSync(file), `${name} → ${href}`).toBe(true);
      }
    }
  });

  it("lesson pages carry LearningResource + BreadcrumbList; the index a Course; vocabulary a DefinedTermSet", () => {
    const types = (p: string) => [...new JSDOM(readFileSync(join(out, p), "utf8")).window.document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)["@type"]);
    const lv = course[0];
    expect(types("learn/index.html")).toEqual(["Course"]);
    expect(types(`learn/${lv.slug}/${lv.lessons[0].slug}/index.html`)).toEqual(["LearningResource", "BreadcrumbList"]);
    expect(types(`learn/${lv.slug}/vocabulary/index.html`)).toEqual(["DefinedTermSet"]);
  });

  it("practice answers are hidden in <details>, and each page links to the lesson in the app", () => {
    const lv = course[0], l = lv.lessons[2];
    const doc = new JSDOM(readFileSync(join(out, `learn/${lv.slug}/${l.slug}/index.html`), "utf8")).window.document;
    expect(doc.querySelectorAll("ol.practice details").length).toBe(l.lesson.exercises.length);
    expect(doc.querySelector(`a[href$="#/lesson/${l.lesson.id}"]`)).not.toBeNull();
    expect(doc.body.textContent).toContain("العربية");
  });

  it("each lesson page has a Practise-with-your-AI box (ChatGPT + Claude prefilled, Gemini copy), EN, FR and AR", () => {
    const lv = course[0], l = lv.lessons[2];
    const doc = new JSDOM(readFileSync(join(out, `learn/${lv.slug}/${l.slug}/index.html`), "utf8")).window.document;
    const box = doc.querySelector("#practise-with-ai")!;
    expect(box.querySelectorAll('a[href^="https://chatgpt.com/?q="]').length).toBe(3);
    expect(box.querySelectorAll('a[href^="https://claude.ai/new?q="]').length).toBe(3);
    expect(box.querySelectorAll("button[data-ai-url*=gemini]").length).toBe(3);
    expect(decodeURIComponent(box.querySelector('a[href^="https://chatgpt.com"]')!.getAttribute("href")!)).toContain(l.lesson.title);
    expect((doc.querySelector("#prompt-ar") as HTMLTextAreaElement).value).toContain("بالعربية");
  });
});

describe("discovery files", () => {
  it("robots.txt welcomes search engines and AI assistants, hides the class file, names the sitemap", () => {
    const r = readFileSync(join(out, "robots.txt"), "utf8");
    for (const bot of ["Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended"]) expect(r).toContain(`User-agent: ${bot}`);
    expect(r).toContain("Disallow: /class-locked.js");
    expect(r).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
  it("llms.txt follows the llms.txt format and lists every lesson", () => {
    const t = readFileSync(join(out, "llms.txt"), "utf8");
    expect(t.startsWith("# DeutschPfad\n")).toBe(true);
    expect(t).toMatch(/\n> .+English, French AND Arabic/);
    expect(t.match(/^- \[A1\.1 lesson \d+:/gm)?.length).toBe(lessonCount);
    expect(t).toContain(`${SITE}/learn/`);
  });
  it("sitemap lists every lesson; without SITE_URL there is no sitemap and links are relative", () => {
    const sm = readFileSync(join(out, "sitemap.xml"), "utf8");
    expect(sm.match(/<loc>/g)?.length).toBe(lessonCount + course.length + 4);
    expect(sm).toContain(`${SITE}/about/`);
    expect(existsSync(join(rel, "sitemap.xml"))).toBe(false);
    expect(readFileSync(join(rel, "llms.txt"), "utf8")).toContain("](learn/a1-1/");
    expect(readFileSync(join(rel, "learn/a1-1/das-alphabet/index.html"), "utf8")).not.toContain("BreadcrumbList");
    expect(readFileSync(join(rel, "robots.txt"), "utf8")).not.toContain("Sitemap:");
  });
  it("llms-full.txt has the whole course", () => {
    const t = readFileSync(join(out, "llms-full.txt"), "utf8");
    for (const lv of course) for (const l of lv.lessons) expect(t).toContain(l.lesson.title);
  });
});

it("nothing private is ever generated (class videos, keys, teacher's notes)", () => {
  const all = walk(out).map((f) => readFileSync(f, "utf8")).join("\n");
  expect(all).not.toMatch(/awesomescreenshot|class-private|CLASS_LOCKED|window\.CLASS/);
  let secrets: string[] = [];
  try { secrets = Object.values(JSON.parse(readFileSync("private/videos.json", "utf8")) as Record<string, string>).flatMap((u) => u.match(/video\/(\d+)\?key=([a-f0-9]+)/)?.slice(1) ?? []); } catch { /* no private files (CI) */ }
  for (const k of secrets) expect(all.includes(k)).toBe(false);
});

it("descriptions are short enough for search results and lead with English, French & Arabic", () => {
  for (const f of walk(join(out, "learn")).filter((x) => x.endsWith(".html") && readFileSync(x, "utf8").includes("<main>"))) {
    const d = new JSDOM(readFileSync(f, "utf8")).window.document.querySelector('meta[name="description"]')!.getAttribute("content")!;
    expect(d.length, f).toBeLessThanOrEqual(160);
    expect(d, f).toMatch(/English, French & Arabic/);
    expect(d, f).not.toMatch(/\?\./);
  }
});

it("robots.txt paths follow a sub-folder SITE_URL", () => {
  const sub = mkdtempSync(join(tmpdir(), "dp-seo-sub-"));
  buildAll({ outDir: sub, siteUrl: "https://you.github.io/deutschpfad" });
  expect(readFileSync(join(sub, "robots.txt"), "utf8")).toContain("Allow: /deutschpfad/");
  expect(readFileSync(join(sub, "robots.txt"), "utf8")).toContain("Disallow: /deutschpfad/class-locked.js");
});

it("study pages and the About page are safe under a strict CSP: no inline scripts or handlers", () => {
  const files = [...walk(join(out, "learn")), join(out, "about/index.html")].filter((f) => f.endsWith(".html") && readFileSync(f, "utf8").includes("<main>"));
  for (const f of files) {
    const doc = new JSDOM(readFileSync(f, "utf8")).window.document;
    const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? "";
    expect(csp, f).toMatch(/script-src 'self'(;|$)/);
    expect(csp, f).toContain("object-src 'none'");
    for (const s of doc.querySelectorAll("script")) {
      if (s.getAttribute("type") === "application/ld+json") continue;
      expect(s.getAttribute("src"), `${f}: inline script`).toBeTruthy();
    }
    expect(doc.querySelectorAll("[onclick], [onload], [onerror]").length, f).toBe(0);
  }
  expect(readFileSync(join(out, "learn/study.js"), "utf8")).toContain("data-ai");
});

it("the About page says who it's for", () => {
  const doc = new JSDOM(readFileSync(join(out, "about/index.html"), "utf8")).window.document;
  expect(doc.querySelector("h1")?.textContent).toMatch(/Arabic, French and English speakers/);
  expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(`${SITE}/about/`);
  const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!);
  expect(ld["@type"]).toBe("AboutPage");
});

it("the Arabic start page is right-to-left, has one h1, FAQ data and working lesson links", () => {
  const f = join(out, "ar/index.html");
  const doc = new JSDOM(readFileSync(f, "utf8")).window.document;
  expect([doc.documentElement.lang, doc.documentElement.dir]).toEqual(["ar", "rtl"]);
  expect(doc.querySelectorAll("h1").length).toBe(1);
  expect(doc.querySelector('meta[name="description"]')!.getAttribute("content")!.length).toBeLessThanOrEqual(160);
  expect(JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!)["@type"]).toBe("FAQPage");
  for (const a of doc.querySelectorAll("ul.lessons a")) expect(existsSync(join(dirname(f), a.getAttribute("href")!, "index.html"))).toBe(true);
});
