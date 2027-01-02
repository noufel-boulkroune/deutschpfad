import { useMemo } from "react";
import type { IndexedEntry } from "../../../content";
import { kindDistance } from "../../../domain/drill";
import { similarDistractors } from "../../../domain/sounds";
import { useApp } from "../../../store";
import { taughtEntries } from "../../../store/taught";
import { useMeaning } from "../../../shared/i18n";
import { shuffle } from "../../../shared/lib";

/**
 * CHOOSE THE GERMAN: the right German + 3 look-alikes (words already met in the same topic first). Options never share
 * the answer's meaning (das Bad / das Badezimmer are both "bathroom").
 */
export function useGermanOptions(entry: IndexedEntry): IndexedEntry[] {
  const meaning = useMeaning();
  return useMemo(() => {
    const pool = taughtEntries(entry).filter((e) => e.kind === entry.kind && e.de !== entry.de && meaning(e) !== meaning(entry));
    const byDe = new Map(pool.map((e) => [e.de, e]));
    const met = useApp.getState().cards;
    const group = pool.filter((e) => e.group === entry.group);
    // words already met in this topic first (look-alikes among them), then the topic, then anything
    const near: string[] = [];
    const ofKind = pool.filter((e) => kindDistance(entry.de, e.de) === 0);
    for (const tier of [ofKind.filter((e) => e.group === entry.group), ofKind, group.filter((e) => (met[e.id]?.stage ?? 0) >= 1), group, pool]) {
      if (near.length >= 3) break;
      near.push(...similarDistractors(entry.de, tier.filter((e) => !near.includes(e.de)).map((e) => e.de), 3 - near.length));
    }
    return shuffle([entry, ...near.map((de) => byDe.get(de)!)]);
  }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps
}
