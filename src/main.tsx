/**
 * Bootstrap: start services, then render.
 *   store (zustand, saved through a ProgressRepository) → services (audio, class materials, tutor) → router → pages
 */
import "./services/sync/linkCapture"; // must run before the router reads the hash (Supabase e-mail links)
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { registerSW } from "virtual:pwa-register";
import { router } from "./app/router";
import { useUpdate } from "./app/UpdateBanner";
import { initSrs } from "./domain/srs";
import { audio, configureAudio, onAudioFailure } from "./services/audio";
import { setSfx } from "./services/audio/sfx";
import { messages } from "./shared/i18n";
import { toast } from "./shared/ui/toast";
import { forgetClass, initClass, unlockClass, useClass } from "./services/class";
import { initAssess } from "./services/speech/assess";
import { initTutor } from "./services/tutor";
import { useApp } from "./store";
import { initSync } from "./services/sync";
import { initTheme } from "./services/theme";
// Fonts are self-hosted (CSP font-src 'self'): Atkinson Hyperlegible Next (Latin incl. ä ö ü ß) + IBM Plex Sans Arabic 400/600.
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./styles/tokens.css";
import "./styles/global.css";

async function start() {
  initTheme(); // light / dark before anything is drawn
  await initSrs();

  // Keep the audio service in sync with the learner's settings.
  const sync = () => { const { rate, voice, sfx } = useApp.getState().settings; configureAudio({ rate, voice }); setSfx(sfx); };
  sync();
  useApp.subscribe(sync);
  onAudioFailure(() => toast(messages(useApp.getState().settings.lang).audioFailed));
  // Dev-only test hook (stripped from production builds): e2e tests drive the audio service directly.
  if (import.meta.env.DEV) (window as unknown as { __dpAudio?: typeof audio }).__dpAudio = audio;
  // Dev-only: e2e tests read the exercise on screen to answer it right or wrong on purpose (e2e/skip.spec.ts).
  if (import.meta.env.DEV) void import("./features/lesson/practiceSession").then((m) => { (window as unknown as { __dpPractice?: unknown }).__dpPractice = m.usePractice; });

  initSync(); // optional account + progress sync (only with VITE_SUPABASE_URL); also finishes links from e-mails
  void initClass(useApp.getState().classCode, () => useApp.getState().setClassCode(null)); // re-locked: the old code is forgotten
  // The class code syncs with the learner's account: a code arriving by sync unlocks this device, a code
  // forgotten on another device locks it here too. (Typing it on this device unlocks directly.)
  useApp.subscribe((st, prev) => {
    if (st.classCode === prev.classCode) return;
    if (st.classCode && !useClass.getState().data) void unlockClass(st.classCode);
    else if (!st.classCode && !window.CLASS && useClass.getState().data) forgetClass(); // (a re-lock already locked it and shows "enter the new code")
  });
  initAssess();
  void initTutor();

  if (location.protocol.startsWith("http")) {
    // Remove the old site's offline cache (it used caches named "dp-v1", "dp-v2"…).
    void caches?.keys().then((keys) => keys.filter((k) => /^dp-v\d+$/.test(k)).forEach((k) => void caches.delete(k)));
    const update = registerSW({ onNeedRefresh: () => useUpdate.setState({ apply: () => void update(true) }) });
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

void start();
