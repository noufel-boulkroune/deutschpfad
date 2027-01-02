/**
 * "Send 3 recordings to my teacher" (U4.3): file names and the message that goes with them. Pure, tested.
 * The files are shared from the learner's device (system share sheet) or downloaded — never uploaded by us.
 */
import { slugify } from "./slug";

export const MAX_SHARE = 3;

/** e.g. "deutschpfad-2026-12-26-ich-komme-aus-algerien.webm" */
export function recordingFileName(text: string, at: number, mime: string): string {
  const d = new Date(at);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const ext = /ogg/.test(mime) ? "ogg" : /mp4|aac|m4a/.test(mime) ? "m4a" : /wav/.test(mime) ? "wav" : "webm";
  const slug = slugify(text).slice(0, 40).replace(/-+$/, "") || "aufnahme";
  return `deutschpfad-${day}-${slug}.${ext}`;
}

/** The short note for the teacher (German texts listed, in the learner's language). */
export function teacherMessage(texts: readonly string[], lang: "en" | "ar" | "fr"): string {
  const list = texts.map((t, i) => `${i + 1}) ${t}`).join("\n");
  if (lang === "fr") return `Bonjour, voici mes enregistrements en allemand faits avec DeutschPfad. Pouvez-vous me dire quoi améliorer dans ma prononciation ? Merci !\n${list}`;
  return lang === "ar"
    ? `مرحبًا، هذه تسجيلاتي بالألمانية من موقع DeutschPfad. هل يمكنك أن تخبرني بما يجب أن أحسّنه في النطق؟ شكرًا!\n${list}`
    : `Hello, here are my German recordings from DeutschPfad. Could you tell me what to improve in my pronunciation? Thank you!\n${list}`;
}
