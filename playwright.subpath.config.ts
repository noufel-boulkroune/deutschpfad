import { defineConfig } from "@playwright/test";

/**
 * Class unlock on a PRODUCTION build served under the GitHub Pages base path /deutschpfad/.
 *   npm run e2e:class
 */
export default defineConfig({
  testDir: "e2e-pwa",
  testMatch: "classUnlock.spec.ts",
  timeout: 90_000,
  workers: 1, // one server with a switchable fixture
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4182/deutschpfad/", serviceWorkers: "allow" },
  webServer: {
    command: "VITE_TTS_URL= VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build --outDir dist-e2e --emptyOutDir && PORT=4182 node e2e-pwa/serve-sub.mjs",
    url: "http://localhost:4182/deutschpfad/",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
