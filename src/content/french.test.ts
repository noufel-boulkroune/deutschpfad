import { describe, expect, it } from "vitest";
import { INTRO_COUNTRIES, INTRO_LANGUAGES, INTRO_JOBS } from "../domain/intro";
import { frOf } from "./french";

const files = import.meta.glob(["./levels/levels.json", "./levels/*/**/*.json"], { eager: true, import: "default" });

function english(node: unknown, out: Set<string>) {
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (typeof o.en === "string" && typeof o.ar === "string") out.add(o.en);
  Object.values(o).forEach((v) => english(v, out));
}

describe("French content", () => {
  it("has French for every English string of the course", () => {
    const all = new Set<string>();
    english(Object.values(files), all);
    english([INTRO_COUNTRIES, INTRO_LANGUAGES, INTRO_JOBS], all);
    expect([...all].filter((en) => !frOf(en))).toEqual([]);
  });
});
