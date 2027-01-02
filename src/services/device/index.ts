/**
 * Data that belongs to THIS DEVICE only. It is never exported, never sent to a server and never
 * committed: class videos (private links or local files), where you stopped watching, the details
 * for "introduce yourself", and the AI assistant settings (the API key itself lives in
 * services/ai/keys.ts). Learning progress is NOT here (store/, which can move to an account later).
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { deleteVideoFile, saveVideoFile } from "./videoFiles";

export type VideoRef =
  | { kind: "link"; url: string; addedAt: number }
  | { kind: "file"; name: string; size: number; type: string; addedAt: number };

export interface IntroProfile {
  name: string;
  /** Index into INTRO_COUNTRIES (domain/intro.ts), or -1. */
  country: number;
  city: string;
  languages: string[];
  /** Index into INTRO_JOBS, or -1. */
  job: number;
}

export type AiProvider = "claude" | "openai" | "gemini";

export interface DeviceState {
  videos: Record<string, VideoRef>;
  /** Seconds watched per Stunde (resume). */
  positions: Record<string, number>;
  intro: IntroProfile | null;
  ai: { provider: AiProvider | null; models: Partial<Record<AiProvider, string>> };
  /** Look of the site on this device (not synced: a phone can be dark and a laptop light). */
  theme: ThemeChoice;
  /** Listen page: "listen" = audio only (lines hidden), "read" = listen + read along. Last choice kept. */
  listenMode: ListenMode;
  /** Speaking screens open the microphone and move on by themselves (absent = on). */
  handsFree?: boolean;
  /** "I can't speak now": the listen-and-say step doesn't ask for the microphone until this time. */
  quietUntil?: number;
  textSize?: "normal" | "large";
  /** Where the answer message appears: a panel at the bottom or a pop-up in the middle. */
  feedbackStyle?: "panel" | "popup";
  /** The AI app "Talk with your AI" opens (absent = Claude). */
  voiceApp?: VoiceApp;
}

export type VoiceApp = "claude" | "chatgpt" | "gemini";

export type ListenMode = "listen" | "read";

export type ThemeChoice = "system" | "light" | "dark";

interface DeviceActions {
  attachLink(unitId: string, url: string): void;
  attachFile(unitId: string, file: File): Promise<void>;
  removeVideo(unitId: string): Promise<void>;
  setPosition(unitId: string, seconds: number): void;
  setIntro(p: IntroProfile | null): void;
  setAi(patch: Partial<DeviceState["ai"]>): void;
  setTheme(theme: ThemeChoice): void;
  setListenMode(mode: ListenMode): void;
  setPrefs(p: Pick<DeviceState, "handsFree" | "quietUntil" | "textSize" | "feedbackStyle" | "voiceApp">): void;
}

export const DEVICE_KEY = "deutschpfad.device";

export const useDevice = create<DeviceState & DeviceActions>()(
  persist(
    (set, get) => ({
      videos: {},
      positions: {},
      intro: null,
      ai: { provider: null, models: {} },
      theme: "system",
      listenMode: "listen",
      attachLink: (unitId, url) => {
        const had = get().videos[unitId];
        if (had?.kind === "file") void deleteVideoFile(unitId).catch(() => undefined);
        set((s) => ({ videos: { ...s.videos, [unitId]: { kind: "link", url, addedAt: Date.now() } }, positions: { ...s.positions, [unitId]: 0 } }));
      },
      attachFile: async (unitId, file) => {
        await saveVideoFile(unitId, file);
        set((s) => ({ videos: { ...s.videos, [unitId]: { kind: "file", name: file.name, size: file.size, type: file.type, addedAt: Date.now() } }, positions: { ...s.positions, [unitId]: 0 } }));
      },
      removeVideo: async (unitId) => {
        if (get().videos[unitId]?.kind === "file") await deleteVideoFile(unitId).catch(() => undefined);
        set((s) => {
          const videos = { ...s.videos };
          const positions = { ...s.positions };
          delete videos[unitId];
          delete positions[unitId];
          return { videos, positions };
        });
      },
      setPosition: (unitId, seconds) => set((s) => ({ positions: { ...s.positions, [unitId]: Math.max(0, Math.floor(seconds)) } })),
      setIntro: (intro) => set({ intro }),
      setTheme: (theme) => set({ theme }),
      setListenMode: (listenMode) => set({ listenMode }),
      setPrefs: (p) => set(p),
      setAi: (patch) => set((s) => ({ ai: { ...s.ai, ...patch, models: { ...s.ai.models, ...(patch.models ?? {}) } } })),
    }),
    { name: DEVICE_KEY, version: 1 },
  ),
);
