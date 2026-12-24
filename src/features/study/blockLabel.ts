import { getLesson, getPack, getTopics } from "../../content";
import type { Block } from "../../domain/path";
import type { Messages, useL } from "../../shared/i18n";
import { unitLabel } from "../course/unitLabel";

/** "Stunde 1 · Hallo! Ich heiße …" and what this block is. */
export function blockLabel(block: Block, t: Messages, L: ReturnType<typeof useL>): { where: string; what: string } {
  const placed = "lessonId" in block && block.lessonId ? getLesson(block.lessonId) : undefined;
  const where = placed ? `${unitLabel(placed.unit, L)} · ${placed.lesson.title}` : block.kind === "pack" ? getPack(block.packId)?.title ?? "" : block.kind === "learn" && block.topicId ? L(getTopics().find((x) => x.id === block.topicId)?.name) : "";
  const what = block.kind === "practice" && block.parts > 1 ? `${t.block.practice} ${block.part + 1}/${block.parts}` : t.block[block.kind];
  return { where, what };
}

