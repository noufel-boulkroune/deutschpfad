/**
 * AI tutor ("Frau Lehmann"). Uses the Claude artifacts runtime `sample`
 * capability, so it only exists in the owner's private Claude-hosted copy.
 * No API keys, no backend.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSample, type SampleMessage } from "../claude/runtime";

export type TutorMode = "chat" | "correct" | "cafe" | "intro" | "office" | "quiz";
export const TUTOR_MODES: TutorMode[] = ["chat", "correct", "cafe", "intro", "office", "quiz"];

export interface TutorMsg { role: "user" | "assistant"; content: string; hidden?: boolean; error?: boolean }

interface TutorState {
  mode: TutorMode | null;
  msgs: TutorMsg[];
  busy: boolean;
  /** A question queued from an exercise ("Ask the tutor why"). */
  pending: string | null;
}

export const useTutor = create<TutorState>()(
  persist(() => ({ mode: null, msgs: [], busy: false, pending: null }) as TutorState, {
    name: "deutschpfad.tutor",
    partialize: (s) => ({ mode: s.mode, msgs: s.msgs.slice(-40) }),
  }),
);

export interface LearnerContext {
  lang: "en" | "ar";
  finished: { title: string; words: string[] }[];
  current: { title: string; subtitle: string; words: string[] } | null;
  weakWords: string[];
}

const TASKS: Record<TutorMode, string> = {
  chat: "Have a friendly, simple conversation in German about everyday topics the learner knows (name, origin, family, hobbies, home, food). Ask ONE short question at a time.",
  correct: "The learner will write German sentences or a short text. Correct every mistake. Show the corrected version, then explain each mistake briefly. Then ask them to write one more sentence on the same topic.",
  cafe: "Role-play: you are a waiter in a café in Berlin, the learner is a guest. Use formal Sie. Start by greeting and asking what they would like. Stay in role, but correct mistakes after each of their turns.",
  intro: "Role-play: you meet the learner at a German course. Ask the questions people ask when they meet (name, origin, where they live, age, job, languages, family, hobbies), one question at a time.",
  office: "Role-play: you are an officer at a German office (Bürgeramt) filling in a form with the learner: Vorname, Familienname, Geburtsdatum, Geburtsort, Adresse, Telefonnummer, Familienstand. Ask one field at a time, formally (Sie). Ask them to spell their name.",
  quiz: "Quiz the learner on their most recent lesson and their weak words: ask one short question at a time (translate a word, complete a sentence, answer a question). After each answer say if it is right, correct it if needed, then ask the next one. Keep score.",
};

export function tutorInstructions(mode: TutorMode, c: LearnerContext): string {
  const lang = c.lang === "ar" ? "Arabic (simple Modern Standard Arabic)" : "English";
  const last = c.finished[c.finished.length - 1];
  return `You are a warm, patient German teacher (call yourself "Frau Lehmann") for a complete beginner. ${TASKS[mode]}
Learner profile: adult Arabic speaker from Algeria, complete beginner in German (level A1.1), also knows some English and French. Hard for them: reading W as V, the pronouns ihr/er/du.
Lessons finished: ${c.finished.map((l) => l.title).join(", ") || "none yet"}.
${c.current ? `Current lesson: ${c.current.title} (${c.current.subtitle}). Its words: ${c.current.words.join(", ")}.` : ""}
${last ? `Most recent finished lesson: ${last.title}. Its words: ${last.words.join(", ")}.` : ""}
${c.weakWords.length ? `Words the learner keeps forgetting: ${c.weakWords.join(", ")}. Reuse them naturally.` : ""}
Rules:
- Use only correct, standard German (Hochdeutsch) at A1 level: short sentences, present tense, words they likely know.
- Write all explanations in ${lang}. Keep each reply short (under 90 words).
- When the learner writes German with mistakes, start your reply with a line "✏️ " followed by the corrected sentence, then explain the mistake(s) in one or two short lines in ${lang}. If it was correct, say so briefly with praise.
- Put every German sentence you want them to read or repeat on its own line starting with "> ".
- If the learner writes in Arabic, English or French, answer the question in ${lang}, then gently bring them back to German.
- Use **bold** for key words. No headings, no tables.`;
}

export const tutorAvailable = async () => !!(await getSample());

/** Send a message and stream the reply into the store. */
export async function sendToTutor(text: string, ctx: LearnerContext, opts: { hidden?: boolean; errorText: string }): Promise<string | null> {
  const sample = await getSample();
  const st = useTutor.getState();
  if (!sample || st.busy || !text.trim()) return null;
  const mode = st.mode ?? "chat";
  const msgs: TutorMsg[] = [...st.msgs, { role: "user", content: text.trim(), hidden: opts.hidden }];
  useTutor.setState({ mode, msgs: [...msgs, { role: "assistant", content: "" }], busy: true });
  const convo: SampleMessage[] = [
    { role: "user", content: tutorInstructions(mode, ctx) + "\n\nReply only with 'OK' to confirm." },
    { role: "assistant", content: "OK" },
    ...msgs.map((m) => ({ role: m.role, content: m.content })),
  ];
  const setLast = (m: TutorMsg) => useTutor.setState((s) => ({ msgs: [...s.msgs.slice(0, -1), m] }));
  try {
    const res = await sample(convo, { cache: false, onText: ({ text: t }) => setLast({ role: "assistant", content: t }) });
    setLast({ role: "assistant", content: res.text });
    return res.text;
  } catch (e) {
    const limited = (e as { code?: string })?.code === "rate_limited";
    setLast({ role: "assistant", content: (limited ? "⏳ " : "⚠️ ") + opts.errorText, error: true });
    return null;
  } finally {
    useTutor.setState({ busy: false });
  }
}

export function startTutor(mode: TutorMode) {
  useTutor.setState({ mode, msgs: [] });
}
export const resetTutor = () => useTutor.setState({ mode: null, msgs: [] });

/** Set once at startup: is the tutor usable here? */
export const useTutorReady = create<{ ready: boolean }>(() => ({ ready: false }));
export const initTutor = () => tutorAvailable().then((ready) => useTutorReady.setState({ ready }));
