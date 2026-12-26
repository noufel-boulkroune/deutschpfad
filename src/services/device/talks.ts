/**
 * Saved voice conversations (U4.2): on THIS device only (localStorage), never exported or synced.
 * The last MAX_TRANSCRIPTS are kept.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_TRANSCRIPTS, type Transcript } from "../../domain/conversation";

interface TalksState { talks: Transcript[]; save(t: Transcript): void; remove(id: string): void }

export const useTalks = create<TalksState>()(persist((set) => ({
  talks: [],
  save: (t) => set((s) => ({ talks: [t, ...s.talks.filter((x) => x.id !== t.id)].slice(0, MAX_TRANSCRIPTS) })),
  remove: (id) => set((s) => ({ talks: s.talks.filter((x) => x.id !== id) })),
}), { name: "deutschpfad.talks", version: 1 }));
