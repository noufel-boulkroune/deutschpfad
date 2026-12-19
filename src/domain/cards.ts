/** Review-card ids: "w:<German>" for words, "p:<German>" for phrases/sentences. */
export type CardKind = "word" | "phrase";

export const cardId = (kind: CardKind, de: string) => (kind === "word" ? "w:" : "p:") + de;
export const cardText = (id: string) => id.slice(2);
export const cardKind = (id: string): CardKind => (id.startsWith("p:") ? "phrase" : "word");

/** Sentences (ending in . ? !) are phrases; everything else is a word. */
export const kindOf = (de: string): CardKind => (/[.?!]$/.test(de.trim()) ? "phrase" : "word");
