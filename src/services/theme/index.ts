/**
 * Light / dark look. The device choice ("system" by default) becomes `data-theme` on <html>;
 * the CSS reads only that attribute, so "follow system" and a fixed choice use the same rules.
 */
import { useDevice, type ThemeChoice } from "../device";

const media = () => (typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null);

export const resolveTheme = (choice: ThemeChoice, systemDark: boolean): "light" | "dark" =>
  choice === "system" ? (systemDark ? "dark" : "light") : choice;

function apply() {
  const theme = resolveTheme(useDevice.getState().theme ?? "system", !!media()?.matches);
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const { textSize, feedbackStyle } = useDevice.getState();
  root.dataset.text = textSize ?? "normal";
  root.dataset.feedback = feedbackStyle ?? "panel";
  // index.html has one theme-color per system scheme (no flash before JS); once the theme is known, both follow it.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", theme === "dark" ? "#151513" : "#f7f6f3"));
}

/** Call once at start-up (before the first render, so there is no flash). */
export function initTheme() {
  apply();
  media()?.addEventListener?.("change", apply);
  useDevice.subscribe((s, prev) => { if (s.theme !== prev.theme || s.textSize !== prev.textSize || s.feedbackStyle !== prev.feedbackStyle) apply(); });
}
