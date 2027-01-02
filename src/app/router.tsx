/**
 * Routes. Hash URLs (#/lesson/a11-02/words) work on any static host with no
 * server config and keep old bookmarks working. Pages load on demand.
 */
import { createHashRouter, Link, Navigate, useRouteError } from "react-router";
import { Layout } from "./Layout";
import { HomePage } from "../features/home/HomePage";
import { useT } from "../shared/i18n";

const lazy = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) => async () => ({ Component: (await load())[name] });

function ErrorPage() {
  const t = useT();
  const err = useRouteError();
  console.error(err);
  return <div className="card empty"><p>{t.notFound}</p><Link className="btn" to="/">{t.home}</Link></div>;
}

export const router = createHashRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    // Shown for a moment while the first page's code loads (deep links like #/lesson/…).
    hydrateFallbackElement: <div className="pageload" aria-busy="true" />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "course", lazy: lazy(() => import("../features/course/CoursePage"), "CoursePage") },
      { path: "lesson/:id/:step?", lazy: lazy(() => import("../features/lesson/LessonPage"), "LessonPage") },
      { path: "quick/:kind/:id", lazy: lazy(() => import("../features/skip/QuickCheckPage"), "QuickCheckPage") },
      { path: "continue", lazy: lazy(() => import("../features/study/StudyPage"), "StudyPage") },
      { path: "listen/:unit", lazy: lazy(() => import("../features/listen/ListenPage"), "ListenPage") },
      { path: "recordings", lazy: lazy(() => import("../features/speaking/RecordingsPage"), "RecordingsPage") },
      { path: "talk", lazy: lazy(() => import("../features/speaking/TalkPage"), "TalkPage") },
      { path: "handsfree", lazy: lazy(() => import("../features/handsfree/HandsFreePage"), "HandsFreePage") },
      { path: "speak", lazy: lazy(() => import("../features/speaking/SpeakPage"), "SpeakPage") },
      { path: "test", lazy: lazy(() => import("../features/practice/WeeklyTest"), "WeeklyTest") },
      { path: "practice", lazy: lazy(() => import("../features/practice/PracticeHub"), "PracticeHub") },
      { path: "practice/:kind/:id?", lazy: lazy(() => import("../features/study/StudyPage"), "StartBlockPage") },
      // old links (bookmarks from before 2026-12-24)
      { path: "review", element: <Navigate to="/practice/review" replace /> },
      // Phase UX (2026-12-27): the old top-level pages now live under Me; old links redirect.
      { path: "videos", element: <Navigate to="/me/class" replace /> },
      { path: "more", element: <Navigate to="/me" replace /> },
      { path: "journey", element: <Navigate to="/me/progress" replace /> },
      { path: "settings", element: <Navigate to="/me/settings" replace /> },
      { path: "settings/ai", element: <Navigate to="/me/ai" replace /> },
      { path: "me", lazy: lazy(() => import("../features/me/MePage"), "MePage") },
      { path: "me/progress", lazy: lazy(() => import("../features/journey/JourneyPage"), "JourneyPage") },
      { path: "me/class", lazy: lazy(() => import("../features/videos/VideosPage"), "VideosPage") },
      { path: "me/settings", lazy: lazy(() => import("../features/settings/SettingsPage"), "SettingsPage") },
      { path: "me/ai", lazy: lazy(() => import("../features/tutor/AiSetupPage"), "AiSetupPage") },
      { path: "class/:unit", lazy: lazy(() => import("../features/class/ClassPage"), "ClassPage") },
      { path: "session/:unit", lazy: lazy(() => import("../features/session/ClassSessionPage"), "ClassSessionPage") },
      { path: "plan", lazy: lazy(() => import("../features/plan/PlanPage"), "PlanPage") },
      { path: "about", lazy: lazy(() => import("../features/about/AboutPage"), "AboutPage") },
      { path: "privacy", lazy: lazy(() => import("../features/about/PrivacyPage"), "PrivacyPage") },
      { path: "placement", lazy: lazy(() => import("../features/skip/PlacementPage"), "PlacementPage") },
      { path: "search", lazy: lazy(() => import("../features/search/SearchPage"), "SearchPage") },
      { path: "words", lazy: lazy(() => import("../features/words/WordsPage"), "WordsPage") },
      { path: "account", lazy: lazy(() => import("../features/account/AccountPage"), "AccountPage") },
      { path: "tutor", lazy: lazy(() => import("../features/tutor/TutorPage"), "TutorPage") },
      // German audio QA (roadmap 2.5): dev server and the owner's private build only.
      ...(import.meta.env.DEV || import.meta.env.VITE_QA === "1"
        ? [
            { path: "dev/audio-check", lazy: lazy(() => import("../features/dev/AudioCheckPage"), "AudioCheckPage") },
            // Design system preview (Phase 1): tokens + every shared component, light/dark, EN/AR.
            { path: "dev/design", lazy: lazy(() => import("../features/dev/DesignPage"), "DesignPage") },
          ]
        : []),
      { path: "home", element: <HomePage /> },
      { path: "*", element: <ErrorPage /> },
    ],
  },
]);
