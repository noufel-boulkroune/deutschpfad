/**
 * #/listen/:unit — Listen & read for one Stunde (U5.1/5.2).
 * Dialogue: two German voices (A = female, B = male recordings). "Listen" (audio only, lines show the
 * speaker + …; tap one to reveal and hear it) or "Listen + read" (full text, line highlighted and scrolled
 * into view); the choice is kept on the device. One player bar (Play/Pause, Stop, ⏮ ↻ ⏭, 1×/0.75×).
 * Dictation lines, 3 questions. Story: karaoke (sentence + word follow the audio), tap any word to hear
 * it and see its meaning, tap a sentence to hear it alone, 3 questions. Listening time is logged.
 */
import { gloss as gloss$ } from "../../content/glossary";
import { Sentence } from "../../shared/ui/Sentence";
import { useEffect, useMemo, useRef, useState } from "react";
import { RepeatLines } from "./RepeatLines";
import { Link, Navigate, useParams } from "react-router";
import { allListening, getListening, getUnit, type ListeningUnit } from "../../content";
import { storyWords } from "../../content/audioTexts";
import type { Question } from "../../content/types";
import { gradeDictation } from "../../domain/dictation";
import { wordTimings } from "../../domain/progress";
import { audio } from "../../services/audio";
import { useDevice, type ListenMode } from "../../services/device";
import { PlayerBar } from "../audio/PlayerBar";
import { NextInline } from "../next/NextInline";
import { usePlaylist } from "../audio/usePlaylist";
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
const useLogListen = (unitId: string) => {
  const logActivity = useApp((s) => s.logActivity);
  const logUnitListen = useApp((s) => s.logUnitListen);
  return (text: string, slow = false, male = false, speed = 1) => {
    const listened = audio.clipSeconds(text, slow, male, speed) ?? Math.max(1, text.split(/\s+/).length * 0.5);
    logActivity({ listened });
    logUnitListen(unitId, listened); // "Where am I?": this Stunde's Listen step
  };
};

function Listen({ data }: { data: ListeningUnit }) {
  const t = useT();
  const L = useL();
  const unit = getUnit(data.unitId);
  const [tab, setTab] = useState<"dialogue" | "story">("dialogue");
  /** Heard to the end or all questions answered: show what's next (never a dead end). */
  const [finished, setFinished] = useState(false);
  const markPlanDone = useApp((s) => s.markPlanDone);
  const fin = () => { markPlanDone("listen"); setFinished(true); };
  useEffect(() => () => audio.stop(), []);
  return (
    <>
      <BackLink to={unit ? `/session/${unit.id}` : "/practice"} label={unit ? unitLabel(unit, L) : t.practiceTitle} />
      <PageIntro title={t.listenTitle} hint={t.listenHint}>{unit && <p className="muted small" dir="auto">{unitLabel(unit, L)} · {L(unit.name)}</p>}</PageIntro>
      <div className="row gap" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "dialogue"} className={`chip ${tab === "dialogue" ? "on" : ""}`} onClick={() => { audio.stop(); setTab("dialogue"); }}>{t.dialogueTab}</button>
        <button type="button" role="tab" aria-selected={tab === "story"} className={`chip ${tab === "story" ? "on" : ""}`} onClick={() => { audio.stop(); setTab("story"); }}>{t.storyTab}</button>
      </div>
      {tab === "dialogue" ? <DialogueView data={data} onFinished={fin} /> : <StoryView data={data} onFinished={fin} />}
      {finished && <NextInline title={t.nx.listenDone} />}
      <details className="small otherunits">
        <summary>{t.listenOther}</summary>
        <div className="row gap wrap">
          {allListening().map((u) => { const un = getUnit(u.unitId); return un ? <Link key={u.unitId} className="chip" to={`/listen/${u.unitId}`}>{unitLabel(un, L)}</Link> : null; })}
        </div>
      </details>
    </>
  );
}

/** Keep the line being played in view (smooth unless the learner asked for less motion). */
const scrollToLine = (el: Element | null | undefined) => {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
};

function DialogueView({ data, onFinished }: { data: ListeningUnit; onFinished: () => void }) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const logListen = useLogListen(data.unitId);
  const d = data.dialogue;
  const mode = useDevice((s) => s.listenMode);
  const setMode = useDevice((s) => s.setListenMode);
  /** Lines the learner tapped open in "Listen" mode (listen first, read only what you ask for). */
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  /** Lines heard to the end (any order, also one by one): all of them = the dialogue was heard. */
  const heard = useRef(new Set<number>());
  const items = useMemo(() => d.lines.map((l) => ({ text: l.de, male: l.speaker === "B" })), [d]);
  const pl = usePlaylist(items, {
    onLine: (i) => scrollToLine(rows.current[i]),
    onHeard: (i, sp) => {
      logListen(d.lines[i].de, false, d.lines[i].speaker === "B", sp); // counted once heard to the end
      heard.current.add(i);
      if (heard.current.size === d.lines.length) onFinished();
    },
    onEnd: onFinished,
  });
  const read = mode === "read";
  const visible = (i: number) => read || revealed.has(i);
  const start = (m: ListenMode) => { setMode(m); pl.play(0); };
  const tapLine = (i: number) => { setRevealed((r) => new Set(r).add(i)); pl.playLine(i); };
  const line = pl.pos.index;
  const active = pl.pos.status !== "idle";
  const [repeating, setRepeating] = useState(false);
  const repeatLines = useMemo(() => d.lines.map((l) => ({ de: l.de, tr: l[lang] || l.en, male: l.speaker === "B" })), [d, lang]);

  if (repeating) {
    return (
      <section className="listen">
        <h2 dir="auto">{L(d.title)}</h2>
        <RepeatLines lines={repeatLines} onHeard={(l) => logListen(l.de, false, l.male)} onDone={onFinished} onClose={() => setRepeating(false)} />
      </section>
    );
  }

  return (
    <section className="listen">
      <h2 dir="auto">{L(d.title)}</h2>
      {!read && <p className="muted small" dir="auto">{t.tapToReveal}</p>}
      <ol className="dialogue">
        {d.lines.map((l, i) => (
          <li key={i} ref={(el) => { rows.current[i] = el; }} className={`dl ${l.speaker} ${line === i && active ? "on" : ""}`} aria-current={line === i && active ? "true" : undefined}>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${d.names[l.speaker]}`} onClick={() => tapLine(i)}><Icon name="play" /></button>
            <span className="who">{d.names[l.speaker]}</span>
            {visible(i) ? (
              <span>
                <b lang="de" dir="ltr"><Sentence de={l.de} /></b>
                {read && <small dir="auto">{l[lang] || l.en}</small>}
              </span>
            ) : (
              <button type="button" className="hidden-line" onClick={() => tapLine(i)} aria-label={`${t.tapToReveal}: ${d.names[l.speaker]}`}>…</button>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="btn big repeatbtn" onClick={() => { pl.stop(); setRepeating(true); }}>
        <Icon name="mic" /> <span>{t.repeatLinesTitle}<small className="btnsub">{t.repeatLinesSub}</small></span>
      </button>
      <Questions qs={d.questions} onAll={onFinished} />
      <details className="small dictchallenge">
        <summary>{t.dictChallenge}</summary>
        <h3>{t.dictTitle}</h3>
        {d.dictation.map((i) => <DictationLine key={i} text={d.lines[i].de} male={d.lines[i].speaker === "B"} />)}
      </details>
      <ActionBar>
        {active ? (
          <PlayerBar pl={pl} extra={
            <button type="button" data-listen="text" className={`chip pb-speed ${read ? "on" : ""}`} aria-pressed={read} onClick={() => setMode(read ? "listen" : "read")}>{t.showTextChip}</button>
          } />
        ) : (
          <BarRow>
            <button type="button" data-listen="listen" className={`btn big ${read ? "ghost" : "grow"}`} onClick={() => start("listen")}>
              <Icon name="play" /> <span>{t.listenOnly}<small className="btnsub">{t.listenOnlySub}</small></span>
            </button>
            <button type="button" data-listen="read" className={`btn big ${read ? "grow" : "ghost"}`} onClick={() => start("read")}>
              <Icon name="play" /> <span>{t.listenRead}<small className="btnsub">{t.listenReadSub}</small></span>
            </button>
          </BarRow>
        )}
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

function Questions({ qs, onAll }: { qs: Question[]; onAll?: () => void }) {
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
                onClick={() => { const p = { ...picked, [qi]: oi }; setPicked(p); if (Object.keys(p).length === qs.length) onAll?.(); }}>{L(o)}</button>
            ))}
          </div>
        </fieldset>
      ))}
      {answered === qs.length && <p className="pron-status" aria-live="polite">{right === qs.length ? t.allRight : t.someWrong(right, qs.length)}</p>}
    </section>
  );
}

function StoryView({ data, onFinished }: { data: ListeningUnit; onFinished: () => void }) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const logListen = useLogListen(data.unitId);
  const s = data.story;
  const [cur, setCur] = useState<{ s: number; w: number } | null>(null);
  const [gloss, setGloss] = useState<{ word: string; meaning: string } | null>(null);
  const rows = useRef<(HTMLParagraphElement | null)[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => clearTimers(), []);

  // Karaoke: highlight the sentence, and each word at its estimated time inside the clip.
  const follow = (si: number, speed: number) => {
    clearTimers();
    const words = storyWords(s.sentences[si].de);
    const dur = audio.clipSeconds(s.sentences[si].de, false, false, speed) ?? (words.length * 0.45) / speed;
    wordTimings(words, dur).forEach((tm, wi) => timers.current.push(setTimeout(() => setCur({ s: si, w: wi }), tm.start * 1000)));
    setCur({ s: si, w: 0 });
    scrollToLine(rows.current[si]);
  };
  const items = useMemo(() => s.sentences.map((x) => ({ text: x.de, gapAfterMs: 500 })), [s]);
  const pl = usePlaylist(items, {
    onLine: follow,
    onHeard: (i, sp) => logListen(s.sentences[i].de, false, false, sp),
    onHalt: () => { clearTimers(); setCur(null); },
    onEnd: onFinished,
  });
  const tapWord = (w: string) => {
    void audio.play(w); // ends the story playback (one sound at a time)
    const k = w.toLowerCase();
    const m = s.glossary[k] ?? s.glossary[k.replace(/['’]s$/, "")]; // geht's → geht
    setGloss({ word: w, meaning: m ? L(m) : gloss$(w)?.[lang] ?? "" });
  };

  return (
    <section className="listen story">
      <h2 lang="de" dir="ltr">{s.title}</h2>
      <p className="muted small" dir="auto">{L(s.titleTr)} · {t.tapWord}</p>
      <div className="storytext" lang="de" dir="ltr">
        {s.sentences.map((x, si) => (
          <p key={si} ref={(el) => { rows.current[si] = el; }} className={`ss ${cur?.s === si ? "on" : ""}`}>
            <button type="button" className="iconbtn sm" aria-label={`${t.listen}: ${x.de}`} onClick={() => pl.playLine(si)}><Icon name="play" /></button>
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
      <details className="small"><summary>{t.translationLabel}</summary>{s.sentences.map((x, i) => <p key={i} dir="auto">{x[lang] || x.en}</p>)}</details>
      <Questions qs={s.questions} onAll={onFinished} />
      <ActionBar>
        <PlayerBar pl={pl} />
      </ActionBar>
    </section>
  );
}
