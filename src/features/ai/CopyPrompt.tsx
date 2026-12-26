/** "Copy prompt for my AI" for the lesson you're on — for learners without an API key. */
import { getLessons } from "../../content";
import { useApp } from "../../store";
import { nextLesson } from "../../store/selectors";
import { AskAI } from "./AskAI";

export function CopyPrompt() {
  const lesson = useApp((s) => nextLesson(s)?.lesson) ?? getLessons().at(-1)?.lesson;
  return lesson ? <AskAI lesson={lesson} /> : null;
}
