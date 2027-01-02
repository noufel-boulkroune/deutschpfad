/**
 * AI tutor ("Frau Lehmann"). Optional: the site is fully useful without it.
 * Backends, first one available wins:
 *   1. the Claude artifacts runtime `sample` capability (the owner's private Claude-hosted copy)
 *   2. the learner's own API key for Claude, OpenAI or Gemini (Settings → AI assistant),
 *      called directly from the browser (services/ai/providers.ts)
 * The tutor knows the current lesson and the learner's weak words, stays at A1, corrects gently
 * and can role-play. Its replies are rendered as plain text (features/tutor/TutorText), never HTML.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { AI_PROVIDER_INFO, type AiProviderId } from "../../domain/aiModels";
import { AiError, chat, type AiErrorCode, type ChatMessage } from "../ai/providers";
import { getKey, useAiKeys } from "../ai/keys";
import { getSample, type SampleMessage } from "../claude/runtime";
import { useDevice } from "../device";

export type TutorMode = "chat" | "correct" | "cafe" | "intro" | "office" | "quiz";
export const TUTOR_MODES: TutorMode[] = ["intro", "chat", "correct", "quiz", "cafe", "office"];

export interface TutorMsg { role: "user" | "assistant"; content: string; hidden?: boolean; error?: AiErrorCode | "busy" }

interface TutorState {
  mode: TutorMode | null;
  msgs: TutorMsg[];
  busy: boolean;
  /** A question queued from an exercise ("Ask the tutor why"). */
  pending: string | null;
}

/** The conversation stays on this device. */
export const useTutor = create<TutorState>()(
  persist(() => ({ mode: null, msgs: [], busy: false, pending: null }) as TutorState, {
    name: "deutschpfad.tutor",
    partialize: (s) => ({ mode: s.mode, msgs: s.msgs.slice(-40) }),
  }),
);

export interface LearnerContext {
  lang: "en" | "ar" | "fr";
  level: string;
  finished: string[];
  current: { title: string; subtitle: string; goal: string; words: string[]; phrases: string[] } | null;
  weakWords: string[];
}

const TASKS: Record<TutorMode, string> = {
  chat: "Have a friendly, simple conversation in German about everyday topics the learner knows (name, origin, family, hobbies, home, food). Ask ONE short question at a time.",
  correct: "The learner will write German sentences or a short text. Correct every mistake gently: show the corrected version, then explain each mistake briefly. Then ask them to write one more sentence on the same topic.",
  cafe: "Role-play: you are a waiter in a café in Berlin, the learner is a guest. Use formal Sie. Start by greeting and asking what they would like. Stay in role, but after each of their turns add a short correction if needed.",
  intro: "Help the learner reach their first goal: introducing themselves. Role-play meeting at a German course and ask the questions people ask (name, origin, where they live, languages, job or studies, family, hobbies), one question at a time. At the end, show their whole introduction as 4–6 short correct sentences.",
  office: "Role-play: you are an officer at a German office (Bürgeramt) filling in a form with the learner: Vorname, Familienname, Geburtsdatum, Geburtsort, Adresse, Telefonnummer, Familienstand. Ask one field at a time, formally (Sie). Ask them to spell their name.",
  quiz: "Quiz the learner on their current lesson and their weak words: one short question at a time (what does this word mean, complete a sentence, answer a question). Ask for meanings first; ask them to produce German from English/Arabic only for words that seem known. After each answer say if it is right, correct it gently if needed, then ask the next one.",
};

/** The system prompt. Public on purpose: no personal details of anyone. */
export function tutorInstructions(mode: TutorMode, c: LearnerContext): string {
  const lang = { ar: "Arabic (simple Modern Standard Arabic, gender-neutral where possible)", fr: "simple French", en: "simple English" }[c.lang];
  return `You are a warm, patient German teacher called "Frau Lehmann" for an adult complete beginner (CEFR ${c.level}) who speaks ${{ ar: "Arabic", fr: "French", en: "English" }[c.lang]}. ${TASKS[mode]}
Lessons finished: ${c.finished.join(", ") || "none yet"}.
${c.current ? `Current lesson: "${c.current.title}" (${c.current.subtitle}). Goal: ${c.current.goal}. Its words: ${c.current.words.join(", ")}. Its sentences: ${c.current.phrases.join(" | ")}.` : ""}
${c.weakWords.length ? `Words the learner keeps forgetting: ${c.weakWords.join(", ")}. Reuse them naturally.` : ""}
Rules:
- Stay at the learner's level: only correct standard German (Hochdeutsch), short sentences, present tense, words from their lessons. Never use grammar they haven't met.
- Write all explanations in ${lang}. Keep each reply short (under 90 words). One question at a time; wait for the answer. Never give the answer before they try.
- Correct gently. When their German has a mistake, start with a line "✏️ " and the corrected sentence, then one or two short lines on why. If it was right, praise briefly.
- Watch for beginner traps: W is said like English V, ei vs ie, du / er / ihr and their verb endings.
- Put every German sentence they should read or repeat on its own line starting with "> ".
- If they write in Arabic, English or French, answer in ${lang}, then gently bring them back to German.
- Use **bold** for key words. No headings, tables, links or code.`;
}

export type TutorBackend = { kind: "builtin" } | { kind: "key"; provider: AiProviderId; model: string };

/** Which backend the tutor can use now, or null. */
export async function tutorBackend(): Promise<TutorBackend | null> {
  if (await getSample()) return { kind: "builtin" };
  const { provider, models } = useDevice.getState().ai;
  if (!provider || !getKey(provider)) return null;
  return { kind: "key", provider, model: models[provider] || AI_PROVIDER_INFO[provider].defaultModel };
}

/**
 * One AI reply with any backend: Claude in the private copy (`sample`), else the learner's own key.
 * Used by the tutor and by "Explain this". Throws AiError when no backend / key is usable.
 */
export async function aiComplete(system: string, history: ChatMessage[], opts: { onText?: (t: string) => void; signal?: AbortSignal } = {}): Promise<string> {
  const backend = await tutorBackend();
  if (!backend) throw new AiError("auth");
  if (backend.kind === "builtin") {
    const sample = (await getSample())!;
    const convo: SampleMessage[] = [{ role: "user", content: system + "\n\nReply only with 'OK' to confirm." }, { role: "assistant", content: "OK" }, ...history];
    return (await sample(convo, { cache: false, onText: opts.onText ? ({ text: t }) => opts.onText!(t) : undefined })).text;
  }
  const key = getKey(backend.provider);
  if (!key) throw new AiError("auth");
  return chat(backend.provider, key, { model: backend.model, system, messages: history, signal: opts.signal, onText: opts.onText });
}

/** Max earlier messages sent along (keeps costs predictable). */
const HISTORY = 30;

let controller: AbortController | null = null;

/** Send a message and stream the reply into the store. */
export async function sendToTutor(text: string, ctx: LearnerContext, opts: { hidden?: boolean } = {}): Promise<string | null> {
  const backend = await tutorBackend();
  const st = useTutor.getState();
  if (!backend || st.busy || !text.trim()) return null;
  const mode = st.mode ?? "chat";
  const msgs: TutorMsg[] = [...st.msgs, { role: "user", content: text.trim(), hidden: opts.hidden }];
  useTutor.setState({ mode, msgs: [...msgs, { role: "assistant", content: "" }], busy: true });
  const setLast = (m: TutorMsg) => useTutor.setState((s) => ({ msgs: [...s.msgs.slice(0, -1), m] }));
  const history: ChatMessage[] = msgs.filter((m) => !m.error).slice(-HISTORY).map((m) => ({ role: m.role, content: m.content }));
  const system = tutorInstructions(mode, ctx);
  controller = new AbortController();
  try {
    const reply = await aiComplete(system, history, { signal: controller.signal, onText: (t) => setLast({ role: "assistant", content: t }) });
    setLast({ role: "assistant", content: reply });
    return reply;
  } catch (e) {
    if ((e as Error)?.name === "AbortError") { setLast({ role: "assistant", content: "…" }); return null; }
    const code: TutorMsg["error"] = e instanceof AiError ? e.code : (e as { code?: string })?.code === "rate_limited" ? "quota" : "other";
    setLast({ role: "assistant", content: "", error: code });
    return null;
  } finally {
    controller = null;
    useTutor.setState({ busy: false });
  }
}

export const stopTutor = () => controller?.abort();
export function startTutor(mode: TutorMode) {
  useTutor.setState({ mode, msgs: [] });
}
export const resetTutor = () => useTutor.setState({ mode: null, msgs: [] });

/** Is the tutor usable here? (built-in Claude, or a saved key + chosen provider) */
export const useTutorReady = create<{ ready: boolean; builtin: boolean }>(() => ({ ready: false, builtin: false }));
async function refresh() {
  const builtin = !!(await getSample());
  const { provider } = useDevice.getState().ai;
  useTutorReady.setState({ builtin, ready: builtin || (!!provider && !!useAiKeys.getState().places[provider]) });
}
export function initTutor() {
  void refresh();
  useAiKeys.subscribe(() => void refresh());
  useDevice.subscribe((s, prev) => { if (s.ai !== prev.ai) void refresh(); });
}
