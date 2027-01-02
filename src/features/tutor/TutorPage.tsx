import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { DEFAULT_LEVEL, getLessons } from "../../content";
import { audio } from "../../services/audio";
import { getDictation } from "../../services/claude/runtime";
import { resetTutor, sendToTutor, startTutor, stopTutor, TUTOR_MODES, useTutor, useTutorReady, type LearnerContext, type TutorMode, type TutorMsg } from "../../services/tutor";
import { useApp } from "../../store";
import { isFinished } from "../../domain/lessonStatus";
import { nextLesson, weakCardIds } from "../../store/selectors";
import { localize, useT, type Messages } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { CopyPrompt } from "../ai/CopyPrompt";

/** What the tutor knows: level, finished lessons, the current lesson and weak words. Nothing personal. */
export function learnerContext(): LearnerContext {
  const s = useApp.getState();
  const cur = nextLesson(s);
  const plain = (x: string) => x.replace(/\*\*/g, "");
  return {
    lang: s.settings.lang,
    level: DEFAULT_LEVEL,
    finished: getLessons().filter((l) => isFinished(s.lessons[l.lesson.id])).map((l) => l.lesson.title),
    current: cur ? {
      title: cur.lesson.title,
      subtitle: localize("en", cur.lesson.subtitle),
      goal: plain(localize("en", cur.lesson.goal)),
      words: cur.lesson.words.slice(0, 30).map((w) => `${w.de} (${w.en})`),
      phrases: cur.lesson.phrases.slice(0, 10).map((p) => p.de),
    } : null,
    weakWords: weakCardIds(s, 12).map((id) => id.slice(2)),
  };
}

function errorText(t: Messages, code: NonNullable<TutorMsg["error"]>): string {
  return t.aiErrors[code === "busy" ? "other" : code];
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
        if (/^✏️/.test(line)) return <div key={i} className="fix" dir="auto">{inline(line.replace(/^✏️\s*/, ""))}</div>;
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
    const reply = await sendToTutor(msg, learnerContext(), { hidden });
    const firstDe = reply?.match(/^>\s*(.+)$/m)?.[1];
    if (firstDe) void audio.play(firstDe.replace(/\*\*/g, ""));
  };

  useEffect(() => {
    if (!ready || !pending) return;
    useTutor.setState({ pending: null });
    startTutor("correct");
    void send(pending);
  }, [ready, pending]);

  // braces: newer browsers return a Promise from scrollIntoView, and an effect may only return a cleanup function
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  if (!ready) {
    return (
      <>
        <BackLink to="/practice" label={t.practiceTitle} />
        <PageIntro title={t.tutorTitle} hint={t.tutorNotSetUp} />
        <div className="col narrow"><Link className="btn big" to="/me/ai">{t.aiSetupTitle} <Icon name="arrow" className="flip" /></Link></div>
        <CopyPrompt />
      </>
    );
  }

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
            {m.role === "user" ? <p dir="auto">{m.content}</p> : m.error ? <p dir="auto">{errorText(t, m.error)}{m.error === "auth" || m.error === "model" ? <> <Link to="/me/ai">{t.aiSetupTitle}</Link></> : null}</p> : m.content ? <TutorText text={m.content} /> : <p className="muted">{t.tutorThinking}</p>}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); const v = text; setText(""); void send(v); }}>
        <button type="button" className={`iconbtn micbtn ${listening ? "on" : ""}`} aria-label={t.speak} onClick={() => void mic()}><Icon name="mic" /></button>
        <textarea ref={box} rows={1} value={text} placeholder={t.typeMsg} dir="auto" lang="de"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        {busy ? <button type="button" className="btn ghost" onClick={stopTutor}>{t.stop}</button> : <button className="btn">{t.send}</button>}
      </form>
      <div className="umlauts tuml">
        {["ä", "ö", "ü", "ß"].map((c) => <button key={c} type="button" className="uml" onClick={() => { setText(text + c); box.current?.focus(); }}>{c}</button>)}
      </div>
    </>
  );
}
