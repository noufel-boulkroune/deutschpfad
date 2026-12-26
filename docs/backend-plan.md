# Backend plan (not built yet)

DeutschPfad is a static site. Today everything is saved in the learner's browser. This plan shows how progress could move to an account later **without changing the screens or the learning rules**. Nothing here is built yet.

## 1. What is already ready

| Ready now | Where |
|---|---|
| One storage interface for all progress (`load` / `save` / `clear`, can be sync or async) | `src/store/repository.ts` → `ProgressRepository` |
| Local implementation (this browser's localStorage) + in-memory one for tests | `localRepository()`, `memoryRepository()` |
| Switching storage at runtime (reloads through the migrations) | `setRepository()` in `src/store/index.ts` |
| Versioned data format with migrations from every older version | `STORE_VERSION = 4`, `src/store/migrations.ts` (tested) |
| A random device id + `createdAt` / `updatedAt` on the data, `updatedAt` on every record | `meta`, and `updatedAt` on lessons, cards, units, packs, days |
| Stable ids | lesson ids (`a11-02`), card ids (`w:<German>`, `p:<German>`), pack ids (`pack-wv`), unit ids (`s1`) |
| Export / import of a versioned file | `exportEnvelope()` / `importAny()` |
| Content, rules, storage and screens kept apart | `src/content` → `src/domain` → `src/store` → `src/features` |

**Never synced:** class video links and files, where you stopped watching, AI keys, the "introduce yourself" details. They live in `src/services/device` and `src/services/ai/keys.ts` on purpose.

## 2. Data model

One document per learner, the same shape as `PersistedData` (`src/store/types.ts`):

```
Learner
  id                  uuid (server)
  createdAt, updatedAt
  settings            { lang, rate, voice, sfx, pronScoring, newWords }    (one record)
  plan                { days[], minutes, updatedAt } | null
  lessons[lessonId]   { step, done, best, completedAt, blocks[], partScores, check, known, updatedAt }
  cards[cardId]       { FSRS fields…, stage, metOn, updatedAt }
  units[unitId]       { practised, best, sessions, updatedAt }
  packs[packId]       { done, best, completedAt, updatedAt }
  days[YYYY-MM-DD]    { blocks, answers, correct, newCards, seconds, updatedAt }
  mistakes[key]       { count, last }
  links[]             { title, url }
  devices[]           { deviceId, lastSeen }
```

Storage: one JSON document per learner is enough at this size (a busy learner has ~1,500 cards ≈ 400 KB). If it grows, split `cards` and `days` into their own tables keyed by `(learnerId, id)`, still with `updatedAt`.

**Card ids are content keys.** If the German text of a word changes, add an alias (`old id → new id`) in a migration so saved cards follow it. Never rename lesson ids.

## 3. Sync rule

- **Per record, last write wins by `updatedAt`.** Records are small and independent (one card, one lesson, one day), so conflicts are rare and harmless.
- **Days** merge by adding counters is wrong (double counting), so a day record is also last-write-wins; two devices on the same day keep the larger `blocks`/`seconds`.
- **Deletes**: only "reset progress" deletes, and it sends a new empty document with a newer `meta.updatedAt` plus a `resetAt` marker.
- **First sign-in on a device that has local progress**: upload the local snapshot, merge with the server's by the rule above, then switch to the account repository (`setRepository(accountRepository)`). The old local copy stays until the first successful sync.

## 4. Endpoints

All JSON over HTTPS, `Authorization: Bearer <session token>`.

| Method | Path | What |
|---|---|---|
| `POST` | `/auth/magic-link` | email → sign-in link (or `/auth/oauth/google`, `/auth/oauth/apple`) |
| `POST` | `/auth/session` | exchange link/OAuth code → session token (httpOnly cookie for the web app) |
| `DELETE` | `/auth/session` | sign out |
| `GET` | `/v1/progress` | `{ version, data, serverTime }` |
| `PUT` | `/v1/progress` | full snapshot `{ version, data }` (simple, used first) |
| `PATCH` | `/v1/progress` | `{ since, changes: { cards: {...}, lessons: {...}, … } }` → merged result (later, smaller uploads) |
| `GET` | `/v1/progress/export` | the same file as the in-app export |
| `DELETE` | `/v1/account` | delete account and all data (right to erasure) |

The server runs the same `migrate()` (shared code) on every write, so an old app version can't write an old format.

`accountRepository` (client) = `ProgressRepository` that loads with `GET`, saves with a debounced `PUT` (2 s), keeps a local copy for offline use and retries when back online.

## 5. Auth

- No passwords: email magic link and/or Google / Apple sign-in.
- Sessions: short-lived token + refresh, httpOnly `Secure` `SameSite=Lax` cookie for the web app.
- Accounts are optional forever: the site must keep working without one.
- Cheapest fit for a free project: Cloudflare Workers + D1 (or Supabase / Firebase if the owner prefers a managed auth UI). The existing `tts-worker/` already runs on Cloudflare.

## 6. Privacy

- Store only learning progress and an email. No names, no class videos, no AI keys, no audio recordings, no tracking.
- Class video links and files stay on the device (never sent).
- Pronunciation recordings (optional Azure scoring) are never stored.
- Export and delete are always available (GDPR: access, portability, erasure).
- Hosting in the EU; a short privacy page before sign-up.
- Logs: no request bodies, no tokens; keep 14 days.

## 7. Steps when it's time

1. Build `accountRepository` against a mock server; unit-test merge rules with the existing `memoryRepository`.
2. Worker + D1: auth, `GET`/`PUT /v1/progress`, shared `migrate()`.
3. "Sign in to keep your progress on all devices" in Settings (optional), first-sync merge.
4. `PATCH` for smaller uploads once it's worth it.
