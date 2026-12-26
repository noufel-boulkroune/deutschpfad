/**
 * #/listen/:unit — Listen & read for one Stunde (U5.1/5.2).
 * Dialogue: two German voices (A = female, B = male recordings), normal / slow, line by line,
 * dictation lines, 3 questions. Story: karaoke (sentence + word follow the audio), tap any word to hear
 * it and see its meaning, tap a sentence to hear it alone, 3 questions. Listening time is logged.
 */
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { allListening, getListening, getUnit, type ListeningUnit } from "../../content";
import { storyWords } from "../../content/audioTexts";
import type { Question } from "../../content/types";
import { gradeDictation } from "../../domain/dictation";
import { wordTimings } from "../../domain/progress";
import { audio } from "../../services/audio";
import { useApp } from "../../store";
import { useL, useLang, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ActionBar, BarRow } from "../exercises/ActionBar";
import { unitLabel } from "../course/unitLabel";

/** Same word pattern as storyWords (content/audioTexts.ts), as a capturing split: odd parts are words. */
const WORD_SPLIT = /([\p{L}ß]+(?:['’][\p{L}]+)?(?:-[\p{L}]+)*)/u;

export function ListenPage() {
  const { unit = "" } = useParams();
  const data = getListening(unit);
  if (!data) return <Navigate to={`/listen/${allListening()[0]?.unitId ?? ""}`} replace />;
  return <Listen key={unit} data={data} />;
}

/** Log listened seconds for a played clip (recorded clip length, else a rough estimate). */
const useLogListen = () => {
  const logActivity = useApp((s) => s.logActivity);
  return (text: string, slow = false, male = false) => logActivity({ listened: audio.clipSeconds(text, slow, male) ?? Math.max(1, text.split(/\s+/).length * 0.5) });
};

function Listen({ data }: { data: ListeningUnit }) {
  const t = useT();
  const L = useL();
  const unit = getUnit(data.unitId);
  const [tab, setTab] = useState<"dialogue" | "story">("dialogue");
  useEffect(() => () => audio.stop(), []);
  return (
    <>
      <BackLink to={unit ? `/session/${unit.id}` : "/practice"} label={unit ? unitLabel(unit, L) : t.practiceTitle} />
      <PageIntro title={t.listenTitle} hint={t.listenHint}>{unit && <p className="muted small" dir="auto">{unitLabel(unit, L)} · {L(unit.name)}</p>}</PageIntro>
      <div className="row gap" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "dialogue"} className={`chip ${tab === "dialogue" ? "on" : ""}`} onClick={() => { audio.stop(); setTab("dialogue"); }}>{t.dialogueTab}</button>
        <button type="button" role="tab" aria-selected={tab === "story"} className={`chip ${tab === "story" ? "on" : ""}`} onClick={() => { audio.stop(); setTab("story"); }}>{t.storyTab}</button>
      </div>
      {tab === "dialogue" ? <DialogueView data={data} /> : <StoryView data={data} />}
      <details className="small otherunits">
        <summary>{t.listenOther}</summary>
        <div className="row gap wrap">
          {allListening().map((u) => { const un = getUnit(u.unitId); return un ? <Link key={u.unitId} className="chip" to={`/listen/${u.unitId}`}>{unitLabel(un, L)}</Link> : null; })}
        </div>
      </details>
    </>
  );
}

function DialogueView({ data }: { data: ListeningUnit }) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const logListen = useLogListen();
  const d = data.dialogue;
  const [line, setLine] = useState<number | null>(null);
  const [step, setStep] = useState<number | null>(null); // line-by-line mode: the line shown so far
  const [showText, setShowText] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const playFrom = (from: number, slow: boolean, only = false) => {
    stop.current();
    const lines = only ? [d.lines[from]] : d.lines.slice(from);
    stop.current = audio.playSequence(lines.map((l) => ({ text: l.de, slow, male: l.speaker === "B", gapAfterMs: 450 })), {
      onItem: (i, phase) => { if (phase === "play") setLine(from + i); else logListen(lines[i].de, slow, lines[i].speaker === "B"); }, // counted once heard to the end
      onDone: () => { setLine(null); if (!only) setShowText(true); }, // one line (line by line / ▶) never reveals the rest
      onCancel: () => setLine(null),
    });
  };
  const nextLine = () => { const n = step == null ? 0 : step + 1; if (n >= d.lines.length) { setStep(null); setShowText(true); return; } setStep(n); playFrom(n, false, true); };
  const visible = (i: number) => showText || (step != null && i <= step);

  return (
    <section className="listen">
      <h2 dir="auto">{L(d.title)}</h2>
      <ol className="dialogue">
        {d.lines.map((l, i) => (
          <li key={i} className={`dl ${l.speaker} ${line === i ? "on" : ""}`}>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${d.names[l.speaker]}`} onClick={() => playFrom(i, false, true)}><Icon name="play" /></button>
            <span className="who">{d.names[l.speaker]}</span>
            <span>
              {visible(i) ? <b lang="de" dir="ltr">{l.de}</b> : <b className="hidden-line" aria-hidden="true">· · ·</b>}
              {showText && <small dir="auto">{lang === "ar" ? l.ar : l.en}</small>}
            </span>
          </li>
        ))}
      </ol>
      {!showText && <button type="button" className="link" onClick={() => setShowText(true)}>{t.showText}</button>}
      <h3>{t.dictTitle}</h3>
      {d.dictation.map((i) => <DictationLine key={i} text={d.lines[i].de} male={d.lines[i].speaker === "B"} />)}
      <Questions qs={d.questions} />
      <ActionBar>
        <BarRow>
          <button type="button" className="roundbtn" aria-label={t.listenSlow} title={t.listenSlow} onClick={() => playFrom(0, true)}><Icon name="slow" /></button>
          <button type="button" className="btn big ghost" onClick={nextLine}>{step == null ? t.lineByLine : t.nextLine}</button>
          <button type="button" className="btn big grow" onClick={() => { setStep(null); playFrom(0, false); }}><Icon name="play" /> {t.listenPlay}</button>
        </BarRow>
      </ActionBar>
    </section>
  );
}

function DictationLine({ text, male }: { text: string; male: boolean }) {
  const t = useT();
  const [value, setValue] = useState("");
  const [res, setRes] = useState<ReturnType<typeof gradeDictation> | null>(null);
  return (
    <form className="dictline" onSubmit={(e) => { e.preventDefault(); if (value.trim()) setRes(gradeDictation(value, text)); }}>
      <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(text, { male })}><Icon name="play" /></button>
      <input className={`fill sm ${res ? (res.ok ? "right" : "bad") : ""}`} value={value} onChange={(e) => setValue(e.target.value)} lang="de" dir="ltr" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label={t.dictTitle} />
      <button type="submit" className="btn small" disabled={!value.trim()}>{t.check}</button>
      {res && !res.ok && <small className="solution" lang="de" dir="ltr">{text}</small>}
    </form>
  );
}

function Questions({ qs }: { qs: Question[] }) {
  const t = useT();
  const L = useL();
  const [picked, setPicked] = useState<Record<number, number>>({});
  const answered = Object.keys(picked).length;
  const right = qs.filter((q, i) => picked[i] === q.answer).length;
  return (
    <section className="questions">
      <h3>{t.questionsTitle}</h3>
      {qs.map((q, qi) => (
        <fieldset key={qi} className="dq">
          <legend dir="auto">{L(q.prompt)}</legend>
          <div className="opts">
            {q.options.map((o, oi) => (
              <button key={oi} type="button" dir="auto" disabled={picked[qi] != null}
                className={`opt ${picked[qi] == null ? "" : oi === q.answer ? "right" : picked[qi] === oi ? "bad" : "dim"}`}
                onClick={() => setPicked((p) => ({ ...p, [qi]: oi }))}>{L(o)}</button>
            ))}
          </div>
        </fieldset>
      ))}
      {answered === qs.length && <p className="pron-status" aria-live="polite">{right === qs.length ? t.allRight : t.someWrong(right, qs.length)}</p>}
    </section>
  );
}

function StoryView({ data }: { data: ListeningUnit }) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const logListen = useLogListen();
  const s = data.story;
  const [cur, setCur] = useState<{ s: number; w: number } | null>(null);
  const [gloss, setGloss] = useState<{ word: string; meaning: string } | null>(null);
  const stop = useRef<() => void>(() => {});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { stop.current(); clearTimers(); }, []);

  // Karaoke: highlight the sentence, and each word at its estimated time inside the clip.
  const follow = (si: number, slow: boolean) => {
    clearTimers();
    const words = storyWords(s.sentences[si].de);
    const dur = audio.clipSeconds(s.sentences[si].de, slow) ?? words.length * 0.45;
    wordTimings(words, dur).forEach((tm, wi) => timers.current.push(setTimeout(() => setCur({ s: si, w: wi }), tm.start * 1000)));
    setCur({ s: si, w: 0 });
  };
  const play = (from: number, slow: boolean, only = false) => {
    stop.current(); clearTimers();
    const list = only ? [s.sentences[from]] : s.sentences.slice(from);
    stop.current = audio.playSequence(list.map((x) => ({ text: x.de, slow, gapAfterMs: 500 })), {
      onItem: (i, phase) => { if (phase === "play") follow(from + i, slow); else logListen(list[i].de, slow); },
      onDone: () => { clearTimers(); setCur(null); },
      onCancel: () => { clearTimers(); setCur(null); },
    });
  };
  const tapWord = (w: string) => {
    stop.current(); clearTimers(); setCur(null);
    void audio.play(w);
    const k = w.toLowerCase();
    const m = s.glossary[k] ?? s.glossary[k.replace(/['’]s$/, "")]; // geht's → geht
    setGloss({ word: w, meaning: m ? L(m) : "" });
  };

  return (
    <section className="listen story">
      <h2 lang="de" dir="ltr">{s.title}</h2>
      <p className="muted small" dir="auto">{L(s.titleTr)} · {t.tapWord}</p>
      <div className="storytext" lang="de" dir="ltr">
        {s.sentences.map((x, si) => (
          <p key={si} className={`ss ${cur?.s === si ? "on" : ""}`}>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${x.de}`} onClick={() => play(si, false, true)}><Icon name="play" /></button>
            {/* words are buttons; spaces and punctuation between them stay plain text */}
            {x.de.split(WORD_SPLIT).map((part, k) => {
              if (k % 2 === 0) return part ? <span key={k}>{part}</span> : null;
              const wi = (k - 1) / 2;
              return <button key={k} type="button" className={`sw ${cur?.s === si && cur.w === wi ? "now" : ""}`} onClick={() => tapWord(part)}>{part}</button>;
            })}
          </p>
        ))}
      </div>
      {gloss && <p className="glossline" aria-live="polite"><b lang="de" dir="ltr">{gloss.word}</b> <span dir="auto">= {gloss.meaning}</span></p>}
      <details className="small"><summary>{t.translationLabel}</summary>{s.sentences.map((x, i) => <p key={i} dir="auto">{lang === "ar" ? x.ar : x.en}</p>)}</details>
      <Questions qs={s.questions} />
      <ActionBar>
        <BarRow>
          <button type="button" className="roundbtn" aria-label={t.listenSlow} title={t.listenSlow} onClick={() => play(0, true)}><Icon name="slow" /></button>
          <button type="button" className="btn big grow" onClick={() => play(0, false)}><Icon name="play" /> {t.listenPlay}</button>
        </BarRow>
      </ActionBar>
    </section>
  );
}
