import { defineConfig } from "@playwright/test";

/**
 * Service-worker tests against a PRODUCTION build (the dev server has no service worker).
 *   npm run e2e:pwa
 */
export default defineConfig({
  testDir: "e2e-pwa",
  testIgnore: "classUnlock.spec.ts", // needs the /deutschpfad/ server: playwright.subpath.config.ts
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4181", serviceWorkers: "allow" },
  webServer: {
    // accounts off here (empty values override .env.local): the offline test must not depend on a real Supabase project
    command: "VITE_TTS_URL=http://tts.test VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 4181 --strictPort",
    url: "http://localhost:4181",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
