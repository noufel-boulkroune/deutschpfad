import { defineConfig } from "@playwright/test";

/**
 * Browser tests. Own dev server on :4180 (the owner's dev server uses :5173).
 * Every test runs at phone (390×844) and desktop (1280×800) size, in English and Arabic.
 *   npm run e2e
 */
/** E2E_PORT lets two test runs (e.g. a reviewer and you) run side by side. */
const PORT = Number(process.env.E2E_PORT ?? 4180);
const sizes = { mobile: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } } as const;

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Fake microphone (a test tone) so recording + detailed scoring can be tested.
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
    permissions: ["microphone"],
  },
  projects: (["mobile", "desktop"] as const).flatMap((size) =>
    (["en", "ar"] as const).map((lang) => ({
      name: `${size}-${lang}`,
      use: { viewport: sizes[size], lang, isMobile: size === "mobile", hasTouch: size === "mobile" },
    })),
  ),
  webServer: {
    // --bypass-lock: the owner may have their own dev server running on :5173 for this project.
    command: `npm run seo && npx vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // A fake TTS Worker host; tests answer its requests with page.route (see fixtures.ts).
    // …and a fake Supabase host (accounts + sync are answered by FakeSupabase in e2e/account.spec.ts).
    env: { VITE_TTS_URL: "http://tts.test", VITE_SUPABASE_URL: "http://supabase.test", VITE_SUPABASE_ANON_KEY: "test-anon" },
    timeout: 60_000,
  },
});
