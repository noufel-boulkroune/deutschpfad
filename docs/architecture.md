# Architecture

Feature-first, clean layers (like a Flutter project: presentation → domain ← data). Each folder has a `CLAUDE.md`; read it before its code.

```mermaid
flowchart TD
  app["src/app<br/>router, Layout, Onboarding"] --> features
  features["src/features/*<br/>screens + feature components (React)"] --> sharedui["src/shared/ui · i18n · hooks<br/>design system, strings"]
  features --> store["src/store<br/>Zustand: the ONLY mutable state<br/>(persisted, versioned, migrations, merge)"]
  features --> services["src/services/*<br/>browser + network APIs<br/>(audio, speech, class, sync, AI, device…)"]
  features --> domain
  store --> domain["src/domain<br/>pure rules, unit tested<br/>(no React, no browser APIs)"]
  store --> content["src/content<br/>JSON lessons + content repository"]
  services --> domain
  domain -. "types only" .-> content
  features --> content
```

**Allowed direction:** `app → features → (shared, store, services, domain, content)`; `store → domain, content`; `services → domain`; `domain → content types only`. Nothing points back up: domain never imports React, browser APIs, store or services; store never imports features or services; services never import features.

Outside the app: `tools/` (build scripts: audio, SEO pages, privacy gate, class lock, docs check), `tts-worker/` (Cloudflare TTS Worker), `mcp/` (MCP server, reads content through `tools/content`), `supabase/` (DB migrations + RLS).

## Current violations (flagged 2026-12-28, not fixed yet)
| Where | What | Suggested fix |
|---|---|---|
| `src/shared/ui/Say.tsx` | shared UI imports `services/audio` | pass play/playing in as props, or move `Say` to `features/audio` |
| `src/shared/i18n/index.ts` | shared imports `store` (current language) | read the language through a small hook passed from `app`, or accept it (i18n is app-wide) |
| `src/services/sync/index.ts` | a service imports `store` (`useApp`, merge, migrations) | move the orchestration (pull → merge → push) into `src/store/sync.ts`; keep the HTTP client in services |
| features ↔ features | features import each other's internals (most: `exercises/ActionBar` ×21, `course/unitLabel` ×13, `lesson/*` ×10) | move shared pieces to `src/shared/ui` (ActionBar, unitLabel) during the design-system phase |
| `features/speaking/PronLoop.tsx` | plays "your voice" with `new Audio()` — a browser API in a view, and **`audio.stop()` doesn't stop it** | play recordings through `services/audio` (bug: fix in the polish phase) |
| `features/speaking/RecordingsPage.tsx`, `features/ai/AskAI.tsx` | call `navigator.share` / clipboard directly | small `services/share` wrapper |
| `videos → me.MyLinks`, `me → settings/backup`, `settings → skip.itemsOf`, `lesson ↔ exercises` (lesson steps import `LessonPage`, circular) | cross-feature internals | move shared pieces to `shared/` or the owning feature's public entry |
| `src/content/*.test.ts` | content tests import `services/audio/manifest` | fine for tests; keep it out of runtime code |

Domain → `content/types` imports (explain, practice, exercisePool, check, skills, aiPrompt, pronunciation, unitPractice) are **type-only** and allowed: the content types are the model.

## Bugs/gaps noticed while writing the feature docs (2026-12-28)
- `#/account` "Continue without an account" doesn't call `skipAuthGate`, so the start screen can come back (features/account).
- Weekly test and quick-check results don't use `CompletionCard` / one `data-primary` next step yet.
- The class code is device-only; it doesn't sync with an account yet (planned: Phase 0B).
- `useTutor.pending` is never set (dead state).
