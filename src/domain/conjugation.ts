/**
 * Present-tense conjugation (U3.2 conjugation tables). Regular verbs follow the pattern; the
 * irregular A1 verbs are listed in full. Pure, unit tested.
 */
export const PERSONS = ["ich", "du", "er / sie / es", "wir", "ihr", "sie / Sie"] as const;

const IRREGULAR: Record<string, string[]> = {
  sein: ["bin", "bist", "ist", "sind", "seid", "sind"],
  haben: ["habe", "hast", "hat", "haben", "habt", "haben"],
  können: ["kann", "kannst", "kann", "können", "könnt", "können"],
  müssen: ["muss", "musst", "muss", "müssen", "müsst", "müssen"],
  wollen: ["will", "willst", "will", "wollen", "wollt", "wollen"],
  möchten: ["möchte", "möchtest", "möchte", "möchten", "möchtet", "möchten"],
  sprechen: ["spreche", "sprichst", "spricht", "sprechen", "sprecht", "sprechen"],
  sehen: ["sehe", "siehst", "sieht", "sehen", "seht", "sehen"],
  nehmen: ["nehme", "nimmst", "nimmt", "nehmen", "nehmt", "nehmen"],
  essen: ["esse", "isst", "isst", "essen", "esst", "essen"],
  lesen: ["lese", "liest", "liest", "lesen", "lest", "lesen"],
  fahren: ["fahre", "fährst", "fährt", "fahren", "fahrt", "fahren"],
  schlafen: ["schlafe", "schläfst", "schläft", "schlafen", "schlaft", "schlafen"],
  heißen: ["heiße", "heißt", "heißt", "heißen", "heißt", "heißen"],
  arbeiten: ["arbeite", "arbeitest", "arbeitet", "arbeiten", "arbeitet", "arbeiten"],
  warten: ["warte", "wartest", "wartet", "warten", "wartet", "warten"],
  tanzen: ["tanze", "tanzt", "tanzt", "tanzen", "tanzt", "tanzen"],
};

/** Regular verbs the course uses (stem + -e, -st, -t, -en, -t, -en). */
export const REGULAR = ["lernen", "wohnen", "kommen", "spielen", "machen", "trinken", "kochen", "hören", "gehen", "kaufen", "brauchen", "suchen", "schwimmen", "singen", "fragen", "kennen", "trinken"] as const;

/** The six present-tense forms, or null for a verb we don't conjugate. */
export function conjugate(verb: string): string[] | null {
  if (IRREGULAR[verb]) return IRREGULAR[verb];
  if (!(REGULAR as readonly string[]).includes(verb)) return null;
  const stem = verb.replace(/en$/, "");
  return [stem + "e", stem + "st", stem + "t", verb, stem + "t", verb];
}

/** Verbs with a known conjugation. */
export const conjugatableVerbs = () => [...Object.keys(IRREGULAR), ...new Set(REGULAR)];
