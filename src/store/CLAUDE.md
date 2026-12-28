# src/store — the one mutable state (Zustand)

**Purpose:** Everything the learner does: persisted, versioned, exportable, mergeable. Actions are the only way to change it; the rules they apply live in `src/domain`.

**User flow / routes:** none — views read with selectors and call actions.

**Entry points:**
- `useApp` (`index.ts`) — state = `PersistedData` + actions, e.g. `useApp((s) => s.settings.lang)`.
- `setRepository(repo)` — switch storage and rehydrate.
- `migrate(data, version)`, `importAny(json)`, `exportEnvelope(data)` (`migrations.ts`).
- `mergeProgress(local, remote)` (`merge.ts`) → `PersistedData`.

**Files:**
- `index.ts` — store and actions (settings, plan, lessons, cards, skip, activity log, Stunden, packs, links, class code, reset, sync, import/export)
- `types.ts` — persisted shape, `STORE_VERSION`, keys, defaults
- `migrations.ts` — any older data/export → current (`migrations.test.ts`)
- `merge.ts` — merge device and account copies (`merge.test.ts`)
- `repository.ts` — `ProgressRepository` (local, memory), zustand persist adapter (`repository.test.ts`)
- `skip.ts` — pure skip / undo / quick-check-pass changes (`skip.test.ts`)
- `selectors.ts` — derived data: counts, next lesson, due/weak cards, path state, next step, today's plan, estimate, streak (`selectors.test.ts`)

**State & data:**
- Key `deutschpfad.store`, **version 8**. Legacy key `deutschpfad.v1` (+ `.class`) is imported on first run.
- Slices: `meta`, `settings`, `plan`, `lessons`, `units`, `packs`, `cards`, `days`, `mistakes`, `skills`, `links`, `classCode`.
- Migrations: v1 → v2 new shape · v3 ladder `stage` on cards · v4 removes streak / XP / daily goal / limit · v5 lesson `skipped`, `skipAsked` · v6 Grundlagen marked skipped for learners with progress · v7 `skills` · v8 `days.listened` / `spoken`. Later optional fields (`days.learned`, `days.planDone`, `units.listened`) had no version bump.
- Merge: lessons take max step/best and done-anywhere, skip/check from the latest; cards: latest review wins, `meta.removedCards` stay removed; mistakes/skills/days: union, larger value (never added); settings, plan, links: newest change; `meta.resetAt` drops older records.
- **Class code:** synced in the learner's own account row since 2026-12-28; merge takes the newer choice by `meta.classCodeAt` (set by `setClassCode`, also for "forgotten"); without times this device's code wins. **Device-only:** `meta.deviceId`. Own videos, AI keys and intro details are not in the store (`services/device`).

**Depends on / used by:** depends on `domain`, `content` (selectors), `zustand`. Used by `features`, `app`, `shared/i18n`, `services` (sync).

**Rules & gotchas:**
- Phase 2 (2026-12-29): `welcome(patch?, finished = true)` — first-visit choices (language, done) WITHOUT bumping `settings.updatedAt`, so a synced account's settings still win on a new device; merge keeps `welcomed` if either copy has it. Path / counts / `nextLesson` / `skippableBefore` / `unitCompletedBy` leave out optional units (`unit.optional`, the "Big ideas").
- Views never mutate state or touch localStorage; storage goes through `ProgressRepository`.
- Stamp `updatedAt` on the record and on `meta` in every change, or sync loses it.
- Shape change = bump `STORE_VERSION`, add a migration, and carry the field through `migrations.ts` (it rebuilds settings, days, units, meta field by field), `dataOf` and `merge.ts`.
- Never drop progress; lesson ids are keys (never rename).
- Removing a card on purpose needs a `removedCards` entry.
- `resetProgress` keeps settings, links, class code.

**Tests:** `npx vitest run src/store`

**Status / TODO:** Account sync is built but off without Supabase settings (ROADMAP U7.1). The class code syncs with the account (2026-12-28).

**Last updated:** 2026-12-28 · after 8fbc4a2 (class code syncs with the account)
