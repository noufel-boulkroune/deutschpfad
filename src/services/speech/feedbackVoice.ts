import type { Lang } from "../../store/types";
/**
 * Short spoken feedback in the LEARNER'S language (English / Arabic) for hands-free practice.
 * The only non-German voice on the site: never give it German text (German goes through services/audio).
 */
const synth = () => (typeof window !== "undefined" ? window.speechSynthesis : undefined);

/** Resolves when spoken, or at once when the device has no voice (the text stays on screen). */
export function sayFeedback(text: string, lang: Lang): Promise<void> {
  const s = synth();
  const voice = s?.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (!s || (!voice && s.getVoices().length)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = { ar: "ar", fr: "fr-FR", en: "en-US" }[lang];
    if (voice) u.voice = voice;
    const guard = setTimeout(resolve, 2000 + text.length * 90); // some browsers never fire onend
    u.onend = u.onerror = () => { clearTimeout(guard); resolve(); };
    s.speak(u);
  });
}

export const stopFeedback = () => synth()?.cancel();
