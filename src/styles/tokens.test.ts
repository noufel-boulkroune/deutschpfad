// Every text/background pair the design system uses must meet WCAG AA (4.5:1), in light AND dark.
// Source of truth: src/styles/tokens.css. If you add a token pair to a component, add it here.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`missing block ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const vars: Record<string, string> = {};
  for (const m of css.slice(open + 1, close).matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) vars[m[1]] = m[2].toLowerCase();
  return vars;
}

const light = block(':where(:root), :where([data-theme="light"]) {');
const dark = block(':where([data-theme="dark"]) {');
const systemDark = block(":root:not([data-theme])");

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [text, background]
const PAIRS: [string, string][] = [
  ["ink", "bg"], ["ink", "surface"], ["ink", "surface-2"], ["ink", "surface-3"], ["ink-2", "surface"], ["ink-2", "surface-2"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"], ["muted", "surface-3"],
  ["brand-strong", "bg"], ["brand-strong", "surface"], ["brand-strong", "brand-tint"], ["on-brand", "brand"],
  ["accent-ink", "bg"], ["accent-ink", "surface"], ["accent-ink", "accent-tint"], ["on-accent", "accent"], ["ink", "accent-tint"],
  ["good", "good-bg"], ["good", "surface"], ["bad", "bad-bg"], ["bad", "surface"], ["info", "info-bg"], ["info", "surface"],
  ["bg", "ink"], ["bg", "good"], ["bg", "bad"], ["bg", "info"], ["on-mid", "mid"],
  ["der", "surface"], ["die", "surface"], ["das", "surface"],
];

describe("design tokens", () => {
  for (const [name, theme] of [["light", light], ["dark", dark]] as const) {
    it(`${name}: every pair meets WCAG AA 4.5:1`, () => {
      const fails = PAIRS.filter(([fg, bg]) => {
        expect(theme[fg], `${name} --${fg}`).toBeDefined();
        expect(theme[bg], `${name} --${bg}`).toBeDefined();
        return contrast(theme[fg], theme[bg]) < 4.5;
      }).map(([fg, bg]) => `${fg} on ${bg}: ${contrast(theme[fg], theme[bg]).toFixed(2)}`);
      expect(fails).toEqual([]);
    });
  }
  it("brand green and accent yellow stay visible as UI marks (≥ 3:1 on the page)", () => {
    for (const th of [light, dark]) for (const bg of ["bg", "surface"]) expect(contrast(th["line-strong"], th[bg])).toBeGreaterThanOrEqual(3); // input borders
    expect(contrast(light.brand, light.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(dark.brand, dark.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(dark.accent, dark.surface)).toBeGreaterThanOrEqual(3);
  });
  it("the system-dark fallback uses exactly the dark values", () => {
    expect(systemDark).toEqual(dark);
  });
  it("dark theme is charcoal, not navy (blue channel ≈ red channel)", () => {
    for (const k of ["bg", "surface", "surface-2"]) {
      const h = dark[k];
      expect(parseInt(h.slice(5, 7), 16) - parseInt(h.slice(1, 3), 16)).toBeLessThan(16);
    }
  });
});

describe("components use tokens", () => {
  it("global.css has no hard-coded hex colours (except the black video frame)", () => {
    const g = readFileSync(fileURLToPath(new URL("./global.css", import.meta.url)), "utf8");
    const hex = [...g.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0]).filter((h) => h !== "#000");
    expect(hex).toEqual([]);
  });
});
