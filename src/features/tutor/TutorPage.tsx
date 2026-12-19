import { useEffect, useRef, useState } from "react";
import { getLessons } from "../../content";
import { audio } from "../../services/audio";
import { getDictation } from "../../services/claude/runtime";
import { resetTutor, sendToTutor, startTutor, TUTOR_MODES, useTutor, useTutorReady, type LearnerContext, type TutorMode } from "../../services/tutor";
import { useApp } from "../../store";
import { nextLesson, weakCardIds } from "../../store/selectors";
import { localize, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { toast } from "../../shared/ui/toast";

function learnerContext(): LearnerContext {
  const s = useApp.getState();
  const finished = getLessons().filter((l) => s.lessons[l.lesson.id]?.done).map((l) => ({ title: l.lesson.title, words: l.lesson.words.map((w) => w.de) }));
  const cur = nextLesson(s);
  return {
    lang: s.settings.lang,
    finished,
    current: cur ? { title: cur.lesson.title, subtitle: localize("en", cur.lesson.subtitle), words: cur.lesson.words.map((w) => w.de) } : null,
    weakWords: weakCardIds(s, 10).map((id) => id.slice(2)),
  };
}

/** Lines starting with "> " are German to repeat; "✏️" is a correction. */
function TutorText({ text }: { text: string }) {
  const t = useT();
  const inline = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));
  return (
    <>
      {text.split("\n").map((line, i) => {
        const de = line.match(/^>\s*(.+)$/);
        if (de) {
          const raw = de[1].replace(/\*\*/g, "");
          return (
            <div key={i} className="de-line" lang="de" dir="ltr">
              <button type="button" className="iconbtn sm" aria-label={t.playAloud} onClick={() => void audio.play(raw)}><Icon name="play" /></button>
              <span>{inline(de[1])}</span>
            </div>
          );
        }
        if (/^✏️/.test(line)) return <div key={i} className="fix" dir="auto">{inline(line)}</div>;
        return line.trim() ? <p key={i} dir="auto">{inline(line)}</p> : null;
      })}
    </>
  );
}

export function TutorPage() {
  const t = useT();
  const ready = useTutorReady((s) => s.ready);
  const { msgs, busy, pending } = useTutor();
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const send = async (msg: string, hidden = false) => {
    const reply = await sendToTutor(msg, learnerContext(), { hidden, errorText: t.tutorErr });
    const firstDe = reply?.match(/^>\s*(.+)$/m)?.[1];
    if (firstDe) void audio.play(firstDe.replace(/\*\*/g, ""));
  };

  useEffect(() => {
    if (!ready || !pending) return;
    useTutor.setState({ pending: null });
    startTutor("correct");
    void send(pending);
  }, [ready, pending]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [msgs]);

  if (!ready) return <><h1>{t.tutor}</h1><div className="card empty"><p className="muted">{t.tutorErr}</p></div></>;

  const pick = (m: TutorMode) => { startTutor(m); void send(m === "correct" ? "Hallo! Ich möchte üben. Bitte korrigieren Sie meine Sätze." : "Hallo!", true); };

  const mic = async () => {
    const d = await getDictation();
    if (!d) return;
    if (listening) { void d.stop(); return; }
    const base = text ? text + " " : "";
    let finals = "";
    const offs: unknown[] = [];
    offs.push(d.onPartial(({ text: p }) => setText(base + finals + p)));
    offs.push(d.onFinal(({ text: f }) => { finals += f + " "; setText(base + finals); }));
    offs.push(d.onState(({ state }) => {
      setListening(state === "listening");
      if (state === "idle") offs.forEach((f) => typeof f === "function" && f());
    }));
    d.start().catch(() => toast(t.micDenied));
  };

  const shown = msgs.filter((m) => !m.hidden);
  return (
    <>
      <div className="row between">
        <div><h1>{t.tutorTitle}</h1><p className="muted small">{t.tutorSub}</p></div>
        {msgs.length > 0 && <button type="button" className="btn ghost small" onClick={resetTutor}>{t.newChat}</button>}
      </div>
      {!msgs.length && (
        <>
          <p><b>{t.tutorModes}</b></p>
          <div className="modes">{TUTOR_MODES.map((m) => <button key={m} type="button" className="mode" onClick={() => pick(m)}>{t.modes[m]}</button>)}</div>
        </>
      )}
      <div className="msgs">
        {shown.map((m, i) => (
          <div key={i} className={`msg ${m.role === "user" ? "me" : "bot"} ${m.error ? "err" : ""}`}>
            {m.role === "user" ? <p dir="auto">{m.content}</p> : m.content ? <TutorText text={m.content} /> : <p className="muted">{t.tutorThinking}</p>}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); const v = text; setText(""); void send(v); }}>
        <button type="button" className={`iconbtn micbtn ${listening ? "on" : ""}`} aria-label={t.speak} onClick={() => void mic()}><Icon name="mic" /></button>
        <textarea ref={box} rows={1} value={text} placeholder={t.typeMsg} dir="auto" lang="de"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button className="btn" disabled={busy}>{t.send}</button>
      </form>
      <div className="umlauts tuml">
        {["ä", "ö", "ü", "ß"].map((c) => <button key={c} type="button" className="uml" onClick={() => { setText(text + c); box.current?.focus(); }}>{c}</button>)}
      </div>
    </>
  );
}
