/**
 * Node loader for course content (no Vite): used by the study-page generator,
 * llms.txt, and the MCP server. Reads src/content at run time, so content edits
 * show up without rebuilding. Never reads anything from private/.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { extrasByLesson, withExtras } from "../../src/content/extras";
import type { ExtraFile, Lesson, Level, LevelInfo, Unit, VocabTopic, Vocabulary } from "../../src/content/types";
import { levelSlug, uniqueSlugs } from "../../src/domain/slug";

/** Repo root. The MCP bundle (mcp/dist) resolves to the same place; DEUTSCHPFAD_ROOT overrides it. */
export const ROOT = process.env.DEUTSCHPFAD_ROOT ?? resolve(import.meta.dirname, "../..");
const LEVELS_DIR = join(ROOT, "src/content/levels");

export interface LoadedLesson {
  lesson: Lesson;
  unit: Unit;
  /** The teacher's label, e.g. "Lektion 3". */
  label: string;
  /** 1-based position in the level. */
  index: number;
  slug: string;
}

export interface LoadedLevel {
  info: LevelInfo;
  level: Level;
  slug: string;
  lessons: LoadedLesson[];
  topics: VocabTopic[];
}

const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

/** All READY levels with their lessons in the teacher's order. */
export function loadCourse(): LoadedLevel[] {
  const infos = readJson<LevelInfo[]>(join(LEVELS_DIR, "levels.json"));
  const out: LoadedLevel[] = [];
  for (const dir of readdirSync(LEVELS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const base = join(LEVELS_DIR, dir.name);
    if (!existsSync(join(base, "level.json"))) continue;
    const level = readJson<Level>(join(base, "level.json"));
    const info = infos.find((i) => i.id === level.id);
    if (!info?.ready) continue;
    const extraDir = join(base, "extra");
    const extras = extrasByLesson(existsSync(extraDir) ? readdirSync(extraDir).filter((f) => f.endsWith(".json")).sort().map((f) => readJson<ExtraFile>(join(extraDir, f))) : []);
    const placed: Omit<LoadedLesson, "slug">[] = [];
    for (const unit of level.units) {
      for (const { id, label } of unit.lessons) {
        const f = join(base, "lessons", `${id}.json`);
        if (existsSync(f)) placed.push({ lesson: withExtras(readJson<Lesson>(f), extras), unit, label, index: placed.length + 1 });
      }
    }
    const slugs = uniqueSlugs(placed.map((p) => p.lesson.title));
    const topics = existsSync(join(base, "vocabulary.json")) ? readJson<Vocabulary>(join(base, "vocabulary.json")).topics : [];
    out.push({ info, level, slug: levelSlug(level.id), lessons: placed.map((p, i) => ({ ...p, slug: slugs[i] })), topics });
  }
  return out;
}

/** Find a lesson by id, slug, or (case-insensitive) title. */
export function findLesson(course: LoadedLevel[], ref: string): { level: LoadedLevel; lesson: LoadedLesson } | null {
  const q = ref.trim().toLowerCase();
  for (const level of course) {
    const hit = level.lessons.find((l) => l.lesson.id === ref || l.slug === q || l.lesson.title.toLowerCase().replace(/[…!?.]/g, "").trim() === q.replace(/[…!?.]/g, "").trim());
    if (hit) return { level, lesson: hit };
  }
  return null;
}
