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
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#1e2128" : "#ffffff");
}

/** Call once at start-up (before the first render, so there is no flash). */
export function initTheme() {
  apply();
  media()?.addEventListener?.("change", apply);
  useDevice.subscribe((s, prev) => { if (s.theme !== prev.theme) apply(); });
}
