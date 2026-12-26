import { expect, it } from "vitest";
import { chatModels, looksLikeKey, pickModel } from "./aiModels";

it("keeps chat models, newest first", () => {
  expect(chatModels("openai", ["gpt-5.6", "gpt-6.1", "gpt-6.1-2026-11-20", "gpt-6-audio", "text-embedding-3", "gpt-6.1-mini", "dall-e-3", "o9"])).toEqual(["o9", "gpt-6.1", "gpt-6.1-mini", "gpt-5.6"]);
  expect(chatModels("gemini", ["models/gemini-3.8-flash", "models/gemini-3.8-flash-preview", "models/embedding-001", "models/gemini-3.5-flash-lite"])).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
});

it("picks a sensible default from the provider's own list", () => {
  expect(pickModel("claude", ["claude-haiku-5-5", "claude-opus-5-6", "claude-opus-5-5", "claude-sonnet-5-6"])).toBe("claude-opus-5-6");
  expect(pickModel("openai", ["gpt-6.1-mini", "gpt-6.1", "gpt-5.6"])).toBe("gpt-6.1");
  expect(pickModel("gemini", ["gemini-3.8-pro", "gemini-3.8-flash", "gemini-3.5-flash"])).toBe("gemini-3.8-flash");
  expect(pickModel("gemini", [])).toBe("gemini-flash-latest");
});

it("rejects text that can't be a key before sending anything", () => {
  expect(looksLikeKey("claude", "sk-ant-api03-" + "x".repeat(40))).toBe(true);
  expect(looksLikeKey("claude", "hello")).toBe(false);
  expect(looksLikeKey("openai", "sk-proj-" + "a".repeat(40))).toBe(true);
  expect(looksLikeKey("gemini", "AIza" + "b".repeat(35))).toBe(true);
  expect(looksLikeKey("gemini", "my key")).toBe(false);
});
