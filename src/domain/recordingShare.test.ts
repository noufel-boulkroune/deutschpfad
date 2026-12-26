import { expect, it } from "vitest";
import { recordingFileName, teacherMessage } from "./recordingShare";

it("file names: date + German text slug + extension from the recording type", () => {
  const at = new Date(2026, 11, 26, 10).getTime();
  expect(recordingFileName("Ich komme aus Algerien.", at, "audio/webm;codecs=opus")).toBe("deutschpfad-2026-12-26-ich-komme-aus-algerien.webm");
  expect(recordingFileName("Schön!", at, "audio/ogg")).toBe("deutschpfad-2026-12-26-schoen.ogg");
  expect(recordingFileName("!!!", at, "audio/mp4")).toMatch(/-aufnahme\.m4a$/);
});

it("the note for the teacher lists the sentences, in the learner's language", () => {
  expect(teacherMessage(["Wie heißt du?", "Ich heiße Karim."], "en")).toContain("1) Wie heißt du?\n2) Ich heiße Karim.");
  expect(teacherMessage(["Hallo!"], "ar")).toContain("مرحبًا");
});
