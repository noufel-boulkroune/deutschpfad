/**
 * The U3.2 exercise types: dictation, minimal pairs, der/die/das sorting, find the mistake,
 * conjugation table, picture → word, dialogue + questions, writing. Rules are pure (domain/*);
 * these views only show them. Controls live in the bottom ActionBar; German is heard before
 * the learner must produce it.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ConjugateExercise, DialogueExercise, DictationExercise, MistakeExercise, PairsExercise, PictureExercise, SortExercise, WriteExercise } from "../../content/types";
import { checkTyped } from "../../domain/answers";
import { gradeDictation, UMLAUT_KEYS, type DictWord } from "../../domain/dictation";
import { writeCorrectionRequest } from "../../domain/explain";
import { audio } from "../../services/audio";
import { aiComplete, useTutorReady } from "../../services/tutor";
import { useL, useLang, useT } from "../../shared/i18n";
import { shuffle } from "../../shared/lib";
import { useKeys } from "../../shared/hooks/useKeys";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { Visual } from "../../shared/ui/Visual";
import { ActionBar, BarRow } from "./ActionBar";
import { AudioTools } from "./AudioTools";
import type { ExerciseProps } from "./types";

/** Text input with umlaut keys (inserted at the cursor). */
function UmlautInput({ value, onChange, disabled, multiline = false, autoFocus = true }: { value: string; onChange: (v: string) => void; disabled: boolean; multiline?: boolean; autoFocus?: boolean }) {
  const t = useT();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  const insert = (c: string) => {
    const el = ref.current;
    const s = el?.selectionStart ?? value.length, e = el?.selectionEnd ?? s;
    onChange(value.slice(0, s) + c + value.slice(e));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + 1, s + 1); });
  };
  const common = { ref, value, disabled, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange(e.target.value), autoComplete: "off", autoCapitalize: "off", spellCheck: false, lang: "de", dir: "ltr" as const, placeholder: t.typeHere };
  return (
    <>
      {multiline ? <textarea className="fill writebox" rows={5} {...common} /> : <input className="fill" {...common} />}
      <div className="umlauts">{UMLAUT_KEYS.map((c) => <button key={c} type="button" className="uml" disabled={disabled} onClick={() => insert(c)}>{c}</button>)}</div>
    </>
  );
}

export function Dictation({ ex, locked, onAnswer }: ExerciseProps<DictationExercise>) {
  const t = useT();
  const [value, setValue] = useState("");
  const [marks, setMarks] = useState<DictWord[] | null>(null);
  useEffect(() => audio.later(300, () => void audio.play(ex.text)), [ex]);
  const check = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!value.trim() || locked) return;
    const r = gradeDictation(value, ex.text);
    setMarks(r.words);
    onAnswer({ ok: r.ok, solution: ex.text, given: value, note: r.ok && r.close ? <>{t.dictClose} <b lang="de" dir="ltr">{ex.text}</b></> : undefined });
  };
  return (
    <form onSubmit={check}>
      <UmlautInput value={value} onChange={setValue} disabled={locked} />
      {marks && <p className="dictmarks" lang="de" dir="ltr">{marks.map((w, i) => <span key={i} className={`dm ${w.status}`}>{w.word} </span>)}</p>}
      {!locked && <ActionBar><BarRow><AudioTools text={ex.text} /><button className="btn big grow" type="submit" disabled={!value.trim()}>{t.check}</button></BarRow></ActionBar>}
    </form>
  );
}

export function Pairs({ ex, locked, onAnswer }: ExerciseProps<PairsExercise>) {
  const t = useT();
  const heard = ex.options[ex.answer];
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => audio.later(300, () => void audio.play(heard)), [heard]);
  const pick = (i: number) => {
    if (locked || picked != null) return;
    setPicked(i);
    onAnswer({ ok: i === ex.answer, solution: heard, given: ex.options[i] });
  };
  return (
    <>
      <button type="button" className="bigplay center-self" onClick={() => void audio.play(heard)} aria-label={t.listen}><Icon name="play" /></button>
      <div className="opts pairs">
        {ex.options.map((o, i) => (
          <button key={o} type="button" className={`opt ${picked == null && !locked ? "" : i === ex.answer ? "right" : i === picked ? "bad" : "dim"}`} disabled={locked || picked != null} lang="de" dir="ltr" onClick={() => pick(i)}>
            {o}
          </button>
        ))}
      </div>
      {!locked && <ActionBar><BarRow><AudioTools text={heard} /><span className="barhint">{t.tapAnswer}</span></BarRow></ActionBar>}
    </>
  );
}

const ARTICLES = ["der", "die", "das"] as const;
const articleOf = (n: string) => n.split(/\s+/)[0] as (typeof ARTICLES)[number];
const nounOf = (n: string) => n.replace(/^(der|die|das)\s+/, "");

export function Sort({ ex, locked, onAnswer }: ExerciseProps<SortExercise>) {
  const t = useT();
  const nouns = useMemo(() => shuffle(ex.nouns), [ex]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const left = nouns.filter((n) => !placed[n]);
  const put = (art: string) => {
    if (!sel || locked) return;
    setPlaced((p) => ({ ...p, [sel]: art }));
    void audio.play(sel); // hear the noun with its real article (recorded)
    setSel(null);
  };
  const check = () => {
    setChecked(true);
    const ok = nouns.every((n) => placed[n] === articleOf(n));
    onAnswer({ ok, solution: ex.nouns.join(", "), given: nouns.map((n) => `${placed[n]} ${nounOf(n)}`).join(", ") });
  };
  return (
    <>
      <p className="muted small">{t.sortHint}</p>
      <div className="chips">
        {left.map((n) => (
          <button key={n} type="button" className={`wchip ${sel === n ? "sel" : ""}`} aria-pressed={sel === n} lang="de" disabled={locked} onClick={() => setSel(n)}>{nounOf(n)}</button>
        ))}
      </div>
      <div className="sortbins">
        {ARTICLES.map((a) => (
          <div key={a} className={`sortbin g-${a}`}>
            <button type="button" className="binhead" disabled={locked || !sel} onClick={() => put(a)}><b lang="de">{a}</b></button>
            {nouns.filter((n) => placed[n] === a).map((n) => (
              // Tap a sorted noun to take it back out (a mis-tap shouldn't cost the answer).
              <button key={n} type="button" className={`sorted ${checked ? (articleOf(n) === a ? "right" : "bad") : ""}`} lang="de" disabled={locked || checked}
                onClick={() => setPlaced((p) => { const q = { ...p }; delete q[n]; return q; })}>{nounOf(n)}</button>
            ))}
          </div>
        ))}
      </div>
      {!locked && <ActionBar>{left.length ? <span className="barhint">{t.sortLeft(left.length)}</span> : <button type="button" className="btn big" onClick={check}>{t.check}</button>}</ActionBar>}
    </>
  );
}

const isPunct = (w: string) => /^[.,!?;:]$/.test(w);

export function Mistake({ ex, locked, onAnswer }: ExerciseProps<MistakeExercise>) {
  const t = useT();
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (locked || picked != null) return;
    setPicked(i);
    const ok = i === ex.wrong;
    onAnswer({ ok, solution: ex.correct, given: ex.words[i], note: ok ? <>{t.mistakeRight} <b lang="de" dir="ltr">{ex.correct}</b></> : undefined });
  };
  return (
    <div className="chips mistake" lang="de" dir="ltr">
      {ex.words.map((w, i) => isPunct(w)
        ? <span key={i} className="punct">{w}</span>
        : <button key={i} type="button" className={`wchip ${picked == null ? "" : i === ex.wrong ? "bad" : i === picked ? "dim" : ""}`} disabled={locked || picked != null} onClick={() => pick(i)}>
            {picked != null && i === ex.wrong ? <><s>{w}</s> {ex.fix}</> : w}
          </button>)}
    </div>
  );
}

export function Conjugate({ ex, locked, onAnswer }: ExerciseProps<ConjugateExercise>) {
  const t = useT();
  const blanks = ex.rows.map((r, i) => (r.given ? -1 : i)).filter((i) => i >= 0);
  const [values, setValues] = useState<Record<number, string>>({});
  const [result, setResult] = useState<Record<number, boolean> | null>(null);
  const [focus, setFocus] = useState<number>(blanks[0] ?? 0);
  const check = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (locked) return;
    const verdicts = blanks.map((i) => [i, checkTyped(values[i] ?? "", [ex.rows[i].form])] as const);
    const r = Object.fromEntries(verdicts.map(([i, v]) => [i, v.ok]));
    setResult(r);
    // Accepted without the umlaut (konnt for könnt)? Say so and show the right spelling, like Fill does.
    const slips = verdicts.filter(([, v]) => v.ok && v.note).map(([i]) => `${ex.rows[i].person} ${ex.rows[i].form}`);
    onAnswer({ ok: blanks.every((i) => r[i]), solution: ex.rows.map((x) => `${x.person} ${x.form}`).join(", "), given: blanks.map((i) => values[i] ?? "").join(", "),
      note: slips.length ? <>{t.almostUmlaut} <b lang="de" dir="ltr">{slips.join(", ")}</b></> : undefined });
  };
  const insert = (c: string) => setValues((v) => ({ ...v, [focus]: (v[focus] ?? "") + c }));
  const ready = blanks.every((i) => (values[i] ?? "").trim());
  return (
    <form onSubmit={check}>
      <p className="conjverb"><b lang="de" dir="ltr">{ex.verb}</b> <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(ex.verb)}><Icon name="play" /></button></p>
      <table className="conj" dir="ltr">
        <tbody>
          {ex.rows.map((r, i) => (
            <tr key={i}>
              <th lang="de">{r.person}</th>
              <td>{r.given
                ? <span lang="de">{r.form}</span>
                : <input className={`fill sm ${result ? (result[i] ? "right" : "bad") : ""}`} value={values[i] ?? ""} disabled={locked} lang="de" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label={r.person} onFocus={() => setFocus(i)} onChange={(e) => setValues((v) => ({ ...v, [i]: e.target.value }))} />}
                {result && !result[i] && !r.given && <small className="solution" lang="de"> {r.form}</small>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="umlauts">{UMLAUT_KEYS.map((c) => <button key={c} type="button" className="uml" disabled={locked} onClick={() => insert(c)}>{c}</button>)}</div>
      {!locked && <ActionBar><button className="btn big" type="submit" disabled={!ready}>{t.check}</button></ActionBar>}
    </form>
  );
}

export function Picture({ ex, locked, onAnswer }: ExerciseProps<PictureExercise>) {
  const t = useT();
  const order = useMemo(() => shuffle(ex.options.map((_, i) => i)), [ex]);
  const [picked, setPicked] = useState<number | null>(null);
  const pick = (i: number) => {
    if (locked || picked != null) return;
    setPicked(i);
    onAnswer({ ok: i === ex.answer, solution: ex.options[ex.answer], given: ex.options[i] });
  };
  useKeys(Object.fromEntries(order.map((i, k) => [String(k + 1), () => pick(i)])), !locked);
  return (
    <>
      <div className="picture center-self"><Visual v={ex.visual} size="lg" /></div>
      <div className="opts">
        {order.map((i, k) => (
          <button key={i} type="button" className={`opt ${picked == null && !locked ? "" : i === ex.answer ? "right" : i === picked ? "bad" : "dim"}`} disabled={locked || picked != null} lang="de" dir="ltr" onClick={() => pick(i)}>
            <kbd aria-hidden="true">{k + 1}</kbd>{ex.options[i]}
          </button>
        ))}
      </div>
      {!locked && <ActionBar><span className="barhint">{t.tapAnswer}</span></ActionBar>}
    </>
  );
}

export function Dialogue({ ex, locked, onAnswer }: ExerciseProps<DialogueExercise>) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const [line, setLine] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  const playAll = () => {
    stopRef.current();
    stopRef.current = audio.playSequence(ex.lines.map((l) => ({ text: l.de, gapAfterMs: 500 })), { onItem: (i) => setLine(i), onDone: () => setLine(null), onCancel: () => setLine(null) });
  };
  useEffect(() => audio.later(300, playAll), [ex]); // eslint-disable-line react-hooks/exhaustive-deps
  const check = () => {
    setChecked(true);
    const ok = ex.questions.every((q, i) => answers[i] === q.answer);
    onAnswer({ ok, solution: ex.questions.map((q) => L(q.options[q.answer])).join(" · ") });
  };
  const ready = ex.questions.every((_, i) => answers[i] != null);
  return (
    <>
      <ol className="dialogue">
        {ex.lines.map((l, i) => (
          <li key={i} className={`dl ${l.speaker} ${line === i ? "on" : ""}`}>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${l.de}`} onClick={() => { stopRef.current(); void audio.play(l.de); }}><Icon name="play" /></button>
            <span className="who" aria-hidden="true">{l.speaker}</span>
            <span><b lang="de" dir="ltr">{l.de}</b>{checked && <small dir="auto">{lang === "ar" ? l.ar : l.en}</small>}</span>
          </li>
        ))}
      </ol>
      {ex.questions.map((q, qi) => (
        <fieldset key={qi} className="dq">
          <legend dir="auto"><Rich text={L(q.prompt)} /></legend>
          <div className="opts">
            {q.options.map((o, oi) => (
              <button key={oi} type="button" dir="auto" disabled={locked || checked} aria-pressed={answers[qi] === oi}
                className={`opt ${checked ? (oi === q.answer ? "right" : answers[qi] === oi ? "bad" : "dim") : answers[qi] === oi ? "sel" : ""}`}
                onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}>{L(o)}</button>
            ))}
          </div>
        </fieldset>
      ))}
      {!locked && (
        <ActionBar>
          <BarRow>
            <button type="button" className="roundbtn" aria-label={t.playDialogue} title={t.playDialogue} onClick={playAll}><Icon name="play" /></button>
            <button type="button" className="btn big grow" disabled={!ready} onClick={check}>{t.dialogueCheck}</button>
          </BarRow>
        </ActionBar>
      )}
    </>
  );
}

export function Write({ ex, locked, onAnswer }: ExerciseProps<WriteExercise>) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const ai = useTutorReady((s) => s.ready);
  const [value, setValue] = useState("");
  const [showModel, setShowModel] = useState(false);
  const [fix, setFix] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const correct = async () => {
    if (!value.trim() || busy) return;
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    setFix("");
    const req = writeCorrectionRequest(L(ex.task), ex.model, value, lang);
    try {
      const text = await aiComplete(req.system, [{ role: "user", content: req.question }], { signal: c.signal, onText: (x) => { if (!c.signal.aborted) setFix(x); } });
      if (!c.signal.aborted) setFix(text);
    } catch {
      if (!c.signal.aborted) setFix(t.explainError);
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  };
  // Self-graded: "Not yet" isn't a mistake and doesn't bring the task back (skipped = not scored).
  const done = (ok: boolean) => onAnswer(ok ? { ok, solution: ex.model, given: value } : { ok: false, skipped: true });
  return (
    <>
      <p className="writetask" dir="auto"><Rich text={L(ex.task)} /></p>
      <UmlautInput value={value} onChange={setValue} disabled={locked} multiline autoFocus={false} />
      {fix != null && <p className="explain-msg assistant" dir="auto">{fix || t.explainThinking}</p>}
      {showModel && (
        <section className="card writemodel">
          <p><b lang="de" dir="ltr">{ex.model}</b> <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(ex.model)}><Icon name="play" /></button></p>
          <p className="small muted">{t.writeCheckList}</p>
          <ul className="small">{ex.checklist.map((c, i) => <li key={i} dir="auto"><Rich text={L(c)} /></li>)}</ul>
          <p className="small">{t.writeSelf}</p>
        </section>
      )}
      {!locked && (
        <ActionBar>
          {showModel
            ? <BarRow><button type="button" className="btn big ghost" onClick={() => done(false)}>{t.writeNotYet}</button><button type="button" className="btn big grow" onClick={() => done(true)}>{t.writeDone}</button></BarRow>
            : <BarRow>
                {ai && <button type="button" className="btn big ghost" disabled={!value.trim() || busy} onClick={() => void correct()}>{t.writeAi}</button>}
                <button type="button" className="btn big grow" disabled={!value.trim()} onClick={() => setShowModel(true)}>{t.writeModel}</button>
              </BarRow>}
        </ActionBar>
      )}
    </>
  );
}
