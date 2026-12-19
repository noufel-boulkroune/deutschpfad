/** The German QA list (roadmap step 2.5): sounds that most often come out with an English accent. */
export type QaGroupId = "wv" | "eiie" | "umlaut" | "ch" | "spst" | "letters" | "lookalike" | "numbers" | "short";
export interface QaGroup { id: QaGroupId; items: string[] }

export const AUDIO_QA: QaGroup[] = [
  { id: "wv", items: ["Wasser", "wohnen", "Vater", "vier"] },
  { id: "eiie", items: ["nein", "neun", "die", "Bier"] },
  { id: "umlaut", items: ["Tür", "schön", "Mädchen"] },
  { id: "ch", items: ["ich", "acht"] },
  { id: "spst", items: ["sprechen", "Straße"] },
  { id: "letters", items: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Ä", "Ö", "Ü", "ß"] },
  // Letters next to the numbers a voice could confuse them with (X was once read as Roman IX = "neun").
  { id: "lookalike", items: ["X", "neun", "R", "er", "V", "fünf", "I", "eins", "L", "C", "D", "M", "mo", "Montag", "we", "wie"] },
  { id: "numbers", items: ["21", "47", "99"] },
  { id: "short", items: ["die", "er", "ihr", "du", "wo", "ja"] },
];
