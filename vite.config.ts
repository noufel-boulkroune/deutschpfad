import { existsSync, readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { contentSecurityPolicy, cspMeta } from "./tools/seo/csp";
import { VitePWA } from "vite-plugin-pwa";

/**
 * Strict Content Security Policy for the public build (tools/seo/csp.ts). Not in dev (Vite's dev
 * server injects inline scripts) and not in the owner's Claude-hosted copy (the host adds its own).
 */
function contentSecurity(): Plugin {
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml(html) {
      if (process.env.PRIVATE) return html;
      return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    ${cspMeta(contentSecurityPolicy({ kind: "app", ttsUrl: process.env.VITE_TTS_URL }))}`);
    },
  };
}

/**
 * Study pages (public/learn/…/index.html, from `npm run seo`) are plain HTML. Static hosts serve a
 * folder's index.html; Vite's dev/preview servers would answer with the app instead. This does it locally too.
 */
/** With SITE_URL (production), make sharing tags absolute: og:image, og:url and canonical in the app's index.html. */
function siteUrlTags(): Plugin {
  const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
  return {
    name: "site-url-tags",
    transformIndexHtml(html) {
      if (!site) return html;
      return html
        .replace('content="icons/icon-512.png"', `content="${site}/icons/icon-512.png"`)
        .replace("</head>", `  <meta property="og:url" content="${site}/" />\n    <link rel="canonical" href="${site}/" />\n  </head>`);
    },
  };
}

function studyPages(): Plugin {
  const serve = (root: string) => (req: { url?: string }, res: { setHeader(k: string, v: string): void; end(b: Buffer): void }, next: () => void) => {
    let path: string;
    try { path = decodeURIComponent((req.url ?? "").split("?")[0]); } catch { return next(); }
    if (!path.startsWith("/learn") && !path.startsWith("/about")) return next();
    const file = resolve(root, "." + path, path.endsWith("/") ? "index.html" : "");
    if (!file.startsWith(resolve(root) + sep) || !file.endsWith(".html") || !existsSync(file)) return next();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(readFileSync(file));
  };
  return {
    name: "study-pages",
    configureServer(server) { server.middlewares.use(serve(resolve(import.meta.dirname, "public"))); },
    configurePreviewServer(server) { server.middlewares.use(serve(resolve(import.meta.dirname, server.config.build.outDir))); },
  };
}

export default defineConfig({
  // Relative base: works at a domain root, in a GitHub Pages sub-folder, or inside Claude.
  base: "./",
  plugins: [
    react(),
    contentSecurity(),
    studyPages(),
    siteUrlTags(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/*"],
      manifest: {
        name: "DeutschPfad — German A1",
        short_name: "DeutschPfad",
        description: "Learn German step by step, from A1. Explanations in English and Arabic.",
        start_url: "./#/",
        scope: "./",
        display: "standalone",
        background_color: "#f6f5f1",
        theme_color: "#14213d",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,json}"],
        cleanupOutdatedCaches: true,
        // Study pages and discovery files are real pages, not the app: never answer them with the app shell.
        navigateFallbackDenylist: [/\/(learn|about)(\/|$|\?)/, /\/(robots\.txt|sitemap\.xml|llms(-full)?\.txt)(\?.*)?$/],
        // The Anthropic SDK (~480 KB) loads only for learners who use their own Claude key: not pre-downloaded by everyone.
        globIgnores: ["**/sdk-*.js"],
        // Audio packs: downloaded the first time a lesson is opened, then kept offline.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/audio/"),
            handler: "CacheFirst",
            options: { cacheName: "audio-packs", expiration: { maxEntries: 200 } },
          },
          // On-demand German clips from the TTS Worker (any origin): replay instantly and offline.
          {
            urlPattern: ({ url }) => url.pathname === "/tts" && url.searchParams.has("text"),
            handler: "CacheFirst",
            options: {
              cacheName: "tts-clips",
              expiration: { maxEntries: 600 },
              cacheableResponse: { statuses: [200] }, // CORS responses only: never cache an opaque error
              rangeRequests: true, // <audio> asks for byte ranges
            },
          },
        ],
      },
    }),
  ],
  build: { target: "es2022", chunkSizeWarningLimit: 800 },
  test: { environment: "node", include: ["src/**/*.test.ts", "tools/**/*.test.ts", "tts-worker/src/**/*.test.ts", "mcp/**/*.test.ts"] },
});
