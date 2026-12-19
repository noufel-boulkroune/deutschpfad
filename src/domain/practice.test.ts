import { describe, expect, it } from "vitest";
import { getLesson } from "../content";
import { advance, answer, buildQueue, isFinished, newSession, score, speakablePhrases } from "./practice";

const lesson = getLesson("a11-02")!.lesson;

describe("practice session", () => {
  it("adds two speaking drills when the device can listen", () => {
    const q = buildQueue(lesson, { speaking: true, pick: () => 0 });
    expect(q.length).toBe(lesson.exercises.length + 2);
    expect(q.slice(-2).every((i) => i.ex.type === "speak")).toBe(true);
    expect(buildQueue(lesson, { speaking: false }).length).toBe(lesson.exercises.length);
  });
  it("never picks sound patterns or letter lists to speak", () => {
    const sounds = getLesson("a11-01")!.lesson;
    expect(speakablePhrases(sounds)).not.toContain("ma – me – mi – mo – mu");
    const abc = getLesson("a11-00")!.lesson;
    expect(speakablePhrases(abc)).not.toContain("A, B, C, D, E, F, G");
  });
  it("a wrong answer comes back once and scores on the first try", () => {
    let s = newSession(buildQueue(lesson, { speaking: false }).slice(0, 2));
    s = answer(s, false); s = advance(s);
    s = answer(s, true); s = advance(s);
    expect(s.queue.length).toBe(3);
    s = answer(s, true); s = advance(s);
    expect(isFinished(s)).toBe(true);
    expect(score(s)).toBe(50);
  });
  it("'I can't speak now' drops the remaining speaking drills", () => {
    let s = newSession(buildQueue(lesson, { speaking: true, pick: () => 0 }));
    s = { ...s, pos: s.queue.length - 2 };
    s = answer(s, true, true);
    expect(s.queue.filter((q) => q.ex.type === "speak").length).toBe(1);
  });
});
