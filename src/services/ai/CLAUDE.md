# src/services/ai — the learner's own AI keys and provider calls

**Purpose:** Browser-direct chat with Claude, OpenAI or Gemini using the learner's OWN API key. No backend, no keys of ours.
**User flow / routes:** `#/me/ai` (key setup, model list); used through the tutor (`#/tutor`), "Explain this", search, speaking coach and writing exercises.

**Entry points:**
- `keys.ts`: `saveKey(provider, key, remember)`, `getKey(provider)`, `deleteKey(provider)`, `useAiKeys` (where each key is kept, never the key).
- `providers.ts`: `chat(provider, key, {model, system, messages, onText?, signal?})` → full reply (streams); `listModels(provider, key)` (also validates the key); `AiError(code)` with `auth | quota | model | refused | network | other`.
- `sse.ts`: `parseSSE(buffer)` (pure), `readSSE(stream, onData)`.

**Files:**
- `keys.ts` — session/device key storage
- `providers.ts` — Claude (official SDK, lazy import), OpenAI Responses, Gemini SSE
- `sse.ts`, `sse.test.ts` — server-sent events parser

**State & data:**
- `sessionStorage deutschpfad.ai.session.<provider>` (default, gone with the tab)
- `localStorage deutschpfad.ai.key.<provider>` (opt-in "Remember on this device")
- Device-only: never synced, exported, logged or committed. Chosen provider/model live in `services/device`. No env vars.

**Depends on / used by:** `domain/aiModels`, `@anthropic-ai/sdk`, zustand. Used by `services/tutor`, `features/{tutor,explain,study,lesson,speaking}`.

**Rules & gotchas:**
- A key goes only to its provider's host; the CSP `connect-src` (`tools/seo/csp.ts`) enforces it. A new provider needs a CSP entry.
- Requests use `credentials: "omit"`, `no-referrer`, `no-store`.
- Provider error text is never shown (it can echo request data); map to `AiErrorCode`.
- Tell learners API usage is billed separately. AI output is rendered as plain text, never HTML.
- The SDK chunk (`sdk-*.js`) is excluded from the service-worker precache.

**Tests:** `npx vitest run src/services/ai` · `npm run e2e -- e2e/explain.spec.ts e2e/askAi.spec.ts`
**Status / TODO:** Working. Optional feature; the site is complete without it.
**Last updated:** 2026-12-28 · commit 4cb728f
