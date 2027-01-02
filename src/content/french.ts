/**
 * French meanings and explanations. The lesson JSON holds {en, ar}; French lives in one
 * dictionary keyed by the English text (fr.json) and is added when content is loaded.
 * A test fails when a content string has no French (french.test.ts).
 */
import dict from "./fr.json";

const FR = dict as Record<string, string>;
export const frOf = (en: string): string | undefined => FR[en];

/** Adds `fr` to every {en, ar} object inside `node` (in place) and returns it. */
export function addFrench<T>(node: T): T {
  if (Array.isArray(node)) node.forEach(addFrench);
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.en === "string" && typeof o.ar === "string") o.fr ??= frOf(o.en);
    Object.values(o).forEach(addFrench);
  }
  return node;
}
