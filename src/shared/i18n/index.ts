/**
 * i18n: `const t = useT(); t.home` and `const L = useL(); L(lesson.goal)`.
 * Adding a language = add a dictionary + a value to Lang.
 */
import { useApp } from "../../store";
import type { Lang } from "../../store/types";
import type { Text } from "../../content/types";
import { ar } from "./ar";
import { en, type Messages } from "./en";
import { fr } from "./fr";

export type { Messages };
const dict: Record<Lang, Messages> = { en, ar, fr };

export const messages = (lang: Lang) => dict[lang];
export const useLang = () => useApp((s) => s.settings.lang);
export const useT = () => dict[useLang()];

/** Pick the right language from {en, ar} (or return German strings unchanged). */
export const localize = (lang: Lang, v: Text | null | undefined): string =>
  v == null ? "" : typeof v === "string" ? v : v[lang] || v.en;

export const useL = () => {
  const lang = useLang();
  return (v: Text | null | undefined) => localize(lang, v);
};

/** Meaning of an Entry in the learner's language. */
export const useMeaning = () => {
  const lang = useLang();
  return (e: { en: string; ar: string; fr?: string }) => e[lang] || e.en;
};
