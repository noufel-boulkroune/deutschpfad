/**
 * In-memory exercise sessions keyed by name ("a11-02", "unit:s3", …).
 * Survive moving between screens; not saved to disk.
 */
import { create } from "zustand";
import { advance, answer, newSession, type QueueItem, type SessionState } from "../../domain/practice";

interface PracticeStore {
  sessions: Record<string, SessionState>;
  ensure(key: string, build: () => QueueItem[], opts?: { retry?: boolean }): void;
  answer(key: string, ok: boolean, skipped?: boolean): void;
  next(key: string): void;
  reset(key: string): void;
}

export const usePractice = create<PracticeStore>((set, get) => ({
  sessions: {},
  ensure(key, build, opts) {
    if (get().sessions[key]) return;
    set((st) => ({ sessions: { ...st.sessions, [key]: newSession(build(), opts) } }));
  },
  answer: (key, ok, skipped) => set((st) => ({ sessions: { ...st.sessions, [key]: answer(st.sessions[key], ok, skipped) } })),
  next: (key) => set((st) => ({ sessions: { ...st.sessions, [key]: advance(st.sessions[key]) } })),
  reset: (key) => set((st) => {
    const sessions = { ...st.sessions };
    delete sessions[key];
    return { sessions };
  }),
}));
