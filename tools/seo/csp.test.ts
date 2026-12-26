import { expect, it } from "vitest";
import { contentSecurityPolicy } from "./csp";

it("app CSP: own scripts only; network only to itself, the TTS Worker and the three AI providers", () => {
  const p = contentSecurityPolicy({ kind: "app", ttsUrl: "https://tts.example.workers.dev/" });
  expect(p).toMatch(/script-src 'self';/);
  expect(p).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline/);
  expect(p).toContain("connect-src 'self' https://tts.example.workers.dev https://api.anthropic.com https://api.openai.com https://generativelanguage.googleapis.com;");
  expect(p).toContain("frame-src https://www.awesomescreenshot.com https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com;");
  expect(p).toContain("object-src 'none'");
});

it("study page CSP: no network or frames beyond the site", () => {
  const p = contentSecurityPolicy({ kind: "study" });
  expect(p).toContain("connect-src 'self';");
  expect(p).toContain("frame-src 'none';");
});

it("app CSP allows the Supabase project only when configured", () => {
  expect(contentSecurityPolicy({ kind: "app", supabaseUrl: "https://abcd.supabase.co" })).toContain("connect-src 'self' https://abcd.supabase.co ");
  expect(contentSecurityPolicy({ kind: "app" })).not.toContain("supabase");
});
