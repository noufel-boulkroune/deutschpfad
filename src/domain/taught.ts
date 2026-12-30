/**
 * "Learn it before you are tested on it" (owner feedback 2026-12-29): wrong options and drill items
 * may only come from lessons the learner has reached, or words already met. Pure, unit tested.
 */
import { workedBlocks } from "./lessonStatus";

export interface Taughtable { id: string; group: string }
export interface Progress { done?: boolean; skipped?: number; blocks?: string[]; check?: unknown }

/** Position (in course order) of the furthest lesson the learner has touched; 0 at the start. */
export function reachedIndex(order: readonly string[], progress: Readonly<Record<string, Progress | undefined>>): number {
  let max = 0;
  order.forEach((id, i) => {
    const p = progress[id];
    if (p && (p.done || p.skipped || p.check || workedBlocks(p.blocks))) max = i;
  });
  return max;
}

/**
 * Can `e` appear next to `answer` (or in a drill, without `answer`)? Yes when it was met. Next to an answer also:
 * a lesson up to the learner's reach (or the answer's), or the answer's own word topic. Without one: finished lessons.
 */
export function isTaught(
  e: Taughtable,
  ctx: { order: readonly string[]; reach: number; cards: Readonly<Record<string, { stage: number } | undefined>>; finished?: ReadonlySet<string> },
  answer?: Taughtable,
): boolean {
  if ((ctx.cards[e.id]?.stage ?? 0) >= 1) return true;
  // a drill has no answer to anchor it: only finished lessons count, never the one not learned yet
  if (!answer) return !!ctx.finished?.has(e.group);
  if (e.group === answer.group) return true;
  const at = ctx.order.indexOf(e.group);
  if (at < 0) return false; // word topics not met yet
  return at <= Math.max(ctx.reach, ctx.order.indexOf(answer.group));
}
