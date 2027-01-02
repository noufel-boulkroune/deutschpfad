import type { Messages } from "../../shared/i18n";
import type { Lang } from "../../store/types";

/** Latin digits in both languages (German, numbers and times are read left to right). */
const locale = (lang: Lang) => ({ ar: "ar-u-nu-latn", fr: "fr-FR", en: "en-GB" }[lang]);

/** "14 March 2027" / "14 مارس 2027". */
export function formatDay(key: string, lang: Lang): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d));
}

/** Weekday names, index 0 = Sunday. */
export function weekdayNames(lang: Lang, style: "short" | "long" = "short"): string[] {
  const f = new Intl.DateTimeFormat(locale(lang), { weekday: style });
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(2026, 10, 1 + i))); // 1 Nov 2026 is a Sunday
}

/** "about 6 hours" / "about 45 minutes". */
export function formatDuration(minutes: number, t: Messages): string {
  if (minutes < 60) return t.aboutMinutes(Math.max(5, Math.round(minutes / 5) * 5));
  return t.aboutHours(Math.round(minutes / 60));
}
