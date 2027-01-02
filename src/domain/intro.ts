import { addFrench } from "../content/french";
/**
 * "Introduce yourself" (first goal): the learner's own short introduction, built from a few
 * choices so the German is always correct (country names with "aus dem / aus der / aus den").
 * Pure, unit tested.
 */

export interface IntroChoice { de: string; en: string; ar: string; fr?: string }

/** "aus …" form of each country (A1 list, many learners come from Arabic-speaking countries). */
export const INTRO_COUNTRIES: IntroChoice[] = [
  { de: "aus Ägypten", en: "Egypt", ar: "مصر" },
  { de: "aus Algerien", en: "Algeria", ar: "الجزائر" },
  { de: "aus dem Irak", en: "Iraq", ar: "العراق" },
  { de: "aus dem Jemen", en: "Yemen", ar: "اليمن" },
  { de: "aus Jordanien", en: "Jordan", ar: "الأردن" },
  { de: "aus dem Libanon", en: "Lebanon", ar: "لبنان" },
  { de: "aus Libyen", en: "Libya", ar: "ليبيا" },
  { de: "aus Marokko", en: "Morocco", ar: "المغرب" },
  { de: "aus Palästina", en: "Palestine", ar: "فلسطين" },
  { de: "aus Saudi-Arabien", en: "Saudi Arabia", ar: "السعودية" },
  { de: "aus dem Sudan", en: "Sudan", ar: "السودان" },
  { de: "aus Syrien", en: "Syria", ar: "سوريا" },
  { de: "aus Tunesien", en: "Tunisia", ar: "تونس" },
  { de: "aus der Türkei", en: "Turkey", ar: "تركيا" },
  { de: "aus Afghanistan", en: "Afghanistan", ar: "أفغانستان" },
  { de: "aus dem Iran", en: "Iran", ar: "إيران" },
  { de: "aus Deutschland", en: "Germany", ar: "ألمانيا" },
  { de: "aus England", en: "England", ar: "إنجلترا" },
  { de: "aus Frankreich", en: "France", ar: "فرنسا" },
  { de: "aus Spanien", en: "Spain", ar: "إسبانيا" },
  { de: "aus Italien", en: "Italy", ar: "إيطاليا" },
  { de: "aus der Schweiz", en: "Switzerland", ar: "سويسرا" },
  { de: "aus den USA", en: "the USA", ar: "الولايات المتحدة" },
];
addFrench(INTRO_COUNTRIES);

export const INTRO_LANGUAGES: IntroChoice[] = [
  { de: "Arabisch", en: "Arabic", ar: "العربية" },
  { de: "Französisch", en: "French", ar: "الفرنسية" },
  { de: "Englisch", en: "English", ar: "الإنجليزية" },
  { de: "Spanisch", en: "Spanish", ar: "الإسبانية" },
  { de: "Türkisch", en: "Turkish", ar: "التركية" },
  { de: "Kurdisch", en: "Kurdish", ar: "الكردية" },
  { de: "Persisch", en: "Persian", ar: "الفارسية" },
];
addFrench(INTRO_LANGUAGES);

export const INTRO_JOBS: IntroChoice[] = [
  { de: "Ich bin Student.", en: "I'm a student (man)", ar: "أنا طالب" },
  { de: "Ich bin Studentin.", en: "I'm a student (woman)", ar: "أنا طالبة" },
  { de: "Ich lerne Deutsch.", en: "I'm learning German", ar: "أتعلّم الألمانية" },
  { de: "Ich arbeite.", en: "I work", ar: "أعمل" },
];
addFrench(INTRO_JOBS);

export interface IntroInput {
  name: string;
  country: number;
  city: string;
  languages: string[];
  job: number;
}

/** Latin letters (with German/French accents), spaces, hyphens and apostrophes only: German audio can read it. */
export const cleanName = (s: string) => s.replace(/[^\p{Script=Latin}\s'’-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);

/** "A", "A und B", "A, B und C". */
export function joinUnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} und ${items[items.length - 1]}`;
}

/** The learner's introduction, one sentence per line (only the parts they filled in). */
export function introSentences(p: IntroInput): string[] {
  const out = ["Hallo!"];
  const name = cleanName(p.name);
  if (name) out.push(`Ich heiße ${name}.`);
  const country = INTRO_COUNTRIES[p.country];
  if (country) out.push(`Ich komme ${country.de}.`);
  const city = cleanName(p.city);
  if (city) out.push(`Ich wohne in ${city}.`);
  const langs = INTRO_LANGUAGES.filter((l) => p.languages.includes(l.de)).map((l) => l.de);
  out.push(`Ich spreche ${joinUnd([...langs, "ein bisschen Deutsch"])}.`);
  const job = INTRO_JOBS[p.job];
  if (job) out.push(job.de);
  return out;
}
