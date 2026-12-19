import type { Unit } from "../../content";
import type { Text } from "../../content/types";

/** "Stunde 3", or the unit name for units without a number (revision). */
export const unitLabel = (u: Unit, L: (v: Text) => string) => (u.number == null ? L(u.name) : `Stunde ${u.number}`);
