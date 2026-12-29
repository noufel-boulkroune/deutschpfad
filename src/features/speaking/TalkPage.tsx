/**
 * #/talk — voice conversation (U4.2), private Claude copy only. Hands-free loop:
 * the learner speaks (dictation) → Claude replies as a teacher (domain/conversation.ts format) →
 * our German voice chain reads the corrected sentence and the next question (never Claude's voice) →
 * listens again. Topic = the current Stunde; recurring mistakes are practised on purpose.
 * Transcripts are saved on this device. Public site: the "Practise with your AI" fallback.
 */
import { useEffect, useRef, useState } from "react";
import { getLesson, getLessons, getUnit } from "../../content";
import { looksGerman, parseTurn, speakable, talkSystem, TALK_MODES, wasCorrected, type TalkContext, type TalkMode, type Transcript } from "../../domain/conversation";
import { correctAnswer } from "../../domain/explain";
import { weakSkills, weakSounds } from "../../domain/skills";
import { audio } from "../../services/audio";
import type { ChatMessage } from "../../services/ai/providers";
import { inClaude } from "../../services/claude/runtime";
import { useTalks } from "../../services/device/talks";
import { listenGerman, type ListenHandle } from "../../services/speech/recognizer";
import { aiComplete } from "../../services/tutor";
import { useApp } from "../../store";
import { nextLesson } from "../../store/selectors";
import { useL, useLang, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { AskAI } from "../ai/AskAI";
import { unitLabel } from "../course/unitLabel";
import { ActionBar, BarRow } from "../exercises/ActionBar";

/** Topic + known words + weak points for the conversation (from the store). */
function useTalkContext(): TalkContext & { shown: string } {
  const L = useL();
  const lang = useLang();
  const s = useApp.getState();
  const placed = nextLesson(s) ?? getLessons().at(-1)!;
  // Grundlagen and the alphabet aren't conversation topics: start with "First contacts" (Stunde 1).
  const unit = placed.unit.id === "g0" || placed.unit.id === "s0" ? (getUnit("s1") ?? placed.unit) : placed.unit;
  const label = (n: string) => (unit.number == null ? n : `${unitLabel(unit, L)} · ${n}`);
  const lessons = unit.lessons.map((l) => getLesson(l.id)?.lesson).filter((x) => !!x);
  const items: string[] = [];
  for (const [key] of Object.entries(s.mistakes).filter(([k, m]) => m.count > 0 && !k.startsWith("handsfree:")).sort((a, b) => b[1].count - a[1].count).slice(0, 10)) {
    const gen = key.split("#gen:")[1];
    if (gen) { items.push(gen.split(":").slice(1).join(":")); continue; }
    const [lid, n] = key.split("#");
    const ex = getLesson(lid)?.lesson.exercises[Number(n)];
    if (ex) items.push(correctAnswer(ex, "en"));
  }
  return {
    lang,
    topic: label(unit.name.en),
    shown: label(L(unit.name)),
    known: lessons.flatMap((l) => [...l.words, ...l.phrases].map((e) => e.de)),
    weak: { items, sounds: weakSounds(s.skills), grammar: weakSkills(s.skills, "grammar:").map((w) => w.id) },
  };
}

type Phase = "idle" | "thinking" | "speaking" | "listening" | "paused";
/** Earlier messages sent along each turn (keeps long chats cheap). */
const HISTORY = 30;
type Turn = Transcript["turns"][number];

export function TalkPage() {
  const t = useT();
  const placed = useApp((s) => nextLesson(s)) ?? getLessons().at(-1)!;
  if (!inClaude()) {
    return (
      <>
        <BackLink to="/practice" label={t.practiceTitle} />
        <PageIntro title={t.talkTitle} hint={t.talkHint} />
        <p className="muted">{t.talkPrivateOnly}</p>
        <AskAI lesson={placed.lesson} />
      </>
    );
  }
  return <Talk />;
}

function Talk() {
  const t = useT();
  const ctx = useTalkContext();
  const save = useTalks((s) => s.save);
  const talks = useTalks((s) => s.talks);
  const [mode, setMode] = useState<TalkMode>("guided");
  const [phase, setPhase] = useState<Phase>("idle");
  const [turns, setTurns] = useState<Turn[]>([]);
  const history = useRef<ChatMessage[]>([]);
  const listen = useRef<ListenHandle | null>(null);
  const stopAudio = useRef<() => void>(() => {});
  const alive = useRef(0); // bumped on stop/unmount: late callbacks of an old conversation do nothing
  const misses = useRef(0);
  const started = useRef<number>(0);
  // Leaving mid-conversation (Back, another tab) saves it too.
  const latest = useRef({ turns, mode, topic: ctx.topic });
  latest.current = { turns, mode, topic: ctx.topic };
  useEffect(() => () => {
    alive.current++; listen.current?.abort(); stopAudio.current();
    const l = latest.current;
    if (l.turns.length > 1) useTalks.getState().save({ id: String(started.current), at: started.current, mode: l.mode, topic: l.topic, turns: l.turns });
  }, []);

  const teacher = async (learnerText: string, my: number) => {
    setPhase("thinking");
    history.current.push({ role: "user", content: learnerText });
    let raw: string;
    try { raw = await aiComplete(talkSystem(mode, ctx), history.current.slice(-HISTORY)); } catch {
      history.current.pop(); // never send two learner messages in a row next time
      if (alive.current === my) { setPhase("paused"); toast(t.explainError); }
      return;
    }
    if (alive.current !== my) return;
    history.current.push({ role: "assistant", content: raw });
    const turn = parseTurn(raw);
    setTurns((ts) => [...ts, { role: "teacher", text: turn.question ?? turn.raw, corrected: wasCorrected(turn) ? turn.corrected : undefined, reason: turn.reason }]);
    setPhase("speaking");
    // Our German voice chain reads the correction + question; then it listens again (hands-free).
    stopAudio.current = audio.playAll(speakable(turn), () => { if (alive.current === my) hear(my); });
  };

  const hear = (my: number) => {
    setPhase("listening");
    const h = listenGerman({ expectedWords: 8, profile: "recall" });
    listen.current = h;
    h.result.then((alts) => {
      if (alive.current !== my) return;
      misses.current = 0;
      const text = alts[0] ?? "";
      setTurns((ts) => [...ts, { role: "learner", text }]);
      useApp.getState().logActivity({ spoken: 1 });
      void teacher(text, my);
    }, () => {
      if (alive.current !== my) return;
      // Silence: listen once more, then pause (no pressure).
      if (++misses.current < 2) hear(my); else setPhase("paused");
    });
  };

  const start = () => {
    const my = ++alive.current;
    history.current = []; misses.current = 0; started.current = Date.now();
    setTurns([]);
    void teacher("Start the conversation now.", my);
  };
  const end = () => {
    alive.current++; listen.current?.abort(); stopAudio.current(); audio.stop();
    if (turns.length > 1) { save({ id: String(started.current), at: started.current, mode, topic: ctx.topic, turns }); toast(t.talkSaved); }
    latest.current = { ...latest.current, turns: [] }; // already saved
    setPhase("idle"); setTurns([]);
  };

  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.talkTitle} hint={t.talkHint} />
      <p className="muted small" dir="auto">{t.talkTopic(ctx.shown)}</p>
      {phase === "idle" && (
        <div className="row gap wrap" role="radiogroup" aria-label={t.talkTitle}>
          {TALK_MODES.map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} className={`chip ${mode === m ? "on" : ""}`} onClick={() => setMode(m)}>{t.talkModes[m]}</button>)}
        </div>
      )}
      <ol className="talk" aria-live="polite">
        {turns.map((x, i) => (
          <li key={i} className={`tturn ${x.role}`}>
            <small className="muted">{x.role === "learner" ? t.talkYou : t.talkTeacher}</small>
            {x.corrected && <b className="tcorr" lang="de" dir="ltr">✔ {x.corrected}</b>}
            {x.reason && <span className="treason" dir="auto">💬 {x.reason}</span>}
            {looksGerman(x.text) ? <span lang="de" dir="ltr">{x.text}</span> : <span dir="auto">{x.text}</span>}
          </li>
        ))}
      </ol>
      {phase !== "idle" && <p className="pron-status">{phase === "thinking" ? t.talkThinking : phase === "speaking" ? t.talkSpeaking : phase === "listening" ? t.talkListening : t.talkPaused}</p>}
      {phase === "idle" && talks.length > 0 && (
        <details className="card">
          <summary>{t.talkHistory}</summary>
          {talks.map((tr) => (
            <div key={tr.id} className="talkold">
              <small className="muted">{new Date(tr.at).toLocaleString()} · {t.talkModes[tr.mode]}</small>
              <ul className="small">{tr.turns.filter((x) => x.corrected).map((x, i) => <li key={i} lang="de" dir="ltr">✔ {x.corrected}{x.reason ? <span dir="auto"> — {x.reason}</span> : null}</li>)}</ul>
            </div>
          ))}
        </details>
      )}
      <ActionBar>
        {phase === "idle"
          ? <button type="button" className="btn big" onClick={start}><Icon name="mic" /> {t.talkStart}</button>
          : <BarRow>
              {/* paused before the teacher's first question (it failed): ask again instead of listening */}
              {phase === "paused" && <button type="button" className="roundbtn" aria-label={t.speakIt} onClick={() => (history.current.length ? hear(alive.current) : void teacher("Start the conversation now.", alive.current))}><Icon name="mic" /></button>}
              <button type="button" className="btn big grow ghost" onClick={end}>{t.talkEnd}</button>
            </BarRow>}
      </ActionBar>
    </>
  );
}
