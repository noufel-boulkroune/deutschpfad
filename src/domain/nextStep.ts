/**
 * "Never stuck" (fix round 2026-12-27): ONE answer to "what should I do next, and why?", used by every
 * finish screen and by Today. Pure, unit tested.
 *
 * Priority:
 *  1. the next set of the same lesson (practice 1 → 2, phrases 1 → 2): go straight on (2 s "Next: …")
 *  2. a Stunde was just finished: celebrate, list what's left in it, offer the next Stunde
 *  3. today's plan, in order Learn → Listen → Speak → Review: the first step not done, with the reason
 *  4. today's plan is done: "Today done ✓" (+ optional "Do one more block")
 */
import type { Block } from "./path";
import type { PlanStep, PlanStepId } from "./progress";

export type StepReason =
  /** Learn: the next block on the path. */
  | "learnNext"
  /** Listen: the Stunde's dialogue + story haven't been heard today. */
  | "listenWaiting"
  /** Speak: no pronunciation practice today. */
  | "speakWaiting"
  /** Review: words are waiting. */
  | "reviewWaiting";

export type NextStep =
  | { kind: "auto"; block: Block }
  | { kind: "unitDone"; unitId: string; nextUnitId: string | null }
  | { kind: "plan"; step: PlanStepId; href: string; reason: StepReason }
  | { kind: "todayDone" };

export interface NextStepInput {
  /** Today's plan (domain/progress.ts todayPlan), recomputed after what was just done. */
  plan: readonly PlanStep[];
  /** The block just finished on the path, and what the path offers next. */
  finished?: Block | null;
  upNext?: Block | null;
  /** A Stunde whose last lesson the learner just finished. */
  unitCompleted?: { unitId: string; nextUnitId: string | null } | null;
}

const REASON: Record<PlanStepId, StepReason> = { learn: "learnNext", listen: "listenWaiting", speak: "speakWaiting", review: "reviewWaiting" };

/** The next part of the same lesson's practice or phrases (worth going straight on to). */
export function isNextSet(finished: Block | null | undefined, upNext: Block | null | undefined): boolean {
  if (!finished || !upNext) return false;
  if (finished.kind !== upNext.kind) return false;
  if (finished.kind === "practice" && upNext.kind === "practice") return finished.lessonId === upNext.lessonId && upNext.part === finished.part + 1;
  if (finished.kind === "phrases" && upNext.kind === "phrases") return finished.lessonId === upNext.lessonId && upNext.part === finished.part + 1;
  return false;
}

export function nextStep(i: NextStepInput): NextStep {
  if (i.upNext && isNextSet(i.finished, i.upNext)) return { kind: "auto", block: i.upNext };
  if (i.unitCompleted) return { kind: "unitDone", ...i.unitCompleted };
  const step = i.plan.find((s) => !s.done);
  if (step) return { kind: "plan", step: step.id, href: step.href, reason: REASON[step.id] };
  return { kind: "todayDone" };
}

/* ── "Where am I?": the steps of one Stunde ── */

export type UnitStepStatus = "done" | "skipped" | "current" | "left";
export interface UnitStep {
  kind: "lesson" | "listen" | "practise";
  /** Lesson id for lessons; the unit id otherwise. */
  id: string;
  status: UnitStepStatus;
  href: string;
}

export interface UnitStepsInput {
  unitId: string;
  lessons: readonly { id: string; status: "todo" | "doing" | "done" | "skipped" }[];
  /** The Stunde has a dialogue + story (#/listen/:unit). */
  hasListening: boolean;
  /** Its dialogue/story were heard (UnitProgress.listened > 0). */
  listened: boolean;
  /** "Practise this Stunde" was done at least once. */
  practised: boolean;
}

/** Lessons in the teacher's order → Listen → Practise this Stunde. The first step not finished is "current". */
export function unitSteps(u: UnitStepsInput): UnitStep[] {
  const steps: Omit<UnitStep, "status">[] = [
    ...u.lessons.map((l) => ({ kind: "lesson" as const, id: l.id, href: `/lesson/${l.id}` })),
    ...(u.hasListening ? [{ kind: "listen" as const, id: u.unitId, href: `/listen/${u.unitId}` }] : []),
    { kind: "practise", id: u.unitId, href: `/session/${u.unitId}?step=practise` },
  ];
  const finished = (s: Omit<UnitStep, "status">): UnitStepStatus | null => {
    if (s.kind === "lesson") { const st = u.lessons.find((l) => l.id === s.id)!.status; return st === "done" ? "done" : st === "skipped" ? "skipped" : null; }
    if (s.kind === "listen") return u.listened ? "done" : null;
    return u.practised ? "done" : null;
  };
  let currentGiven = false;
  return steps.map((s) => {
    const f = finished(s);
    if (f) return { ...s, status: f };
    if (!currentGiven) { currentGiven = true; return { ...s, status: "current" }; }
    return { ...s, status: "left" };
  });
}

/** Steps of a finished Stunde that were skipped or not done yet (the Stunde-done card lists them). */
export const unitLeftovers = (steps: readonly UnitStep[]) => steps.filter((s) => s.status !== "done");

/** True when every lesson of the Stunde is finished (done or skipped). */
export const allLessonsFinished = (u: Pick<UnitStepsInput, "lessons">) => u.lessons.length > 0 && u.lessons.every((l) => l.status === "done" || l.status === "skipped");
