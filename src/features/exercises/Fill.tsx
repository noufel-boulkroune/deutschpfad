import { useEffect, useRef, useState } from "react";
import type { FillExercise } from "../../content/types";
import { checkTyped } from "../../domain/answers";
import { useT } from "../../shared/i18n";
import { ActionBar } from "./ActionBar";
import type { ExerciseProps } from "./types";

const UMLAUTS = ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"];

export function Fill({ ex, locked, onAnswer }: ExerciseProps<FillExercise>) {
  const t = useT();
  const [value, setValue] = useState("");
  const [state, setState] = useState<"" | "right" | "bad">("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, [ex]);

  const insert = (c: string) => {
    const el = input.current;
    const s = el?.selectionStart ?? value.length;
    const e = el?.selectionEnd ?? s;
    setValue(value.slice(0, s) + c + value.slice(e));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + 1, s + 1); });
  };

  const check = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!value.trim() || locked) return;
    const v = checkTyped(value, ex.accept);
    setState(v.ok ? "right" : "bad");
    const sol = ex.accept[0];
    const note = v.ok && v.note ? <>{v.note === "case" ? t.almostCase : t.almostUmlaut} <b lang="de" dir="ltr">{sol}</b></> : undefined;
    onAnswer({ ok: v.ok, note, solution: sol, given: value });
  };

  return (
    <form onSubmit={check}>
      <input
        ref={input}
        className={`fill ${state}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={locked}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        lang="de"
        dir="ltr"
        placeholder={t.typeHere}
      />
      <div className="umlauts">
        {UMLAUTS.map((c) => <button key={c} type="button" className="uml" disabled={locked} onClick={() => insert(c)}>{c}</button>)}
      </div>
      {!locked && <ActionBar><button className="btn big" type="submit" disabled={!value.trim()}>{t.check}</button></ActionBar>}
    </form>
  );
}
