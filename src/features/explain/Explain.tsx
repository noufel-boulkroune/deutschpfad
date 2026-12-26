/**
 * "Explain this" (U2.2): a small button on words, phrases, grammar boxes and wrong answers that
 * opens a panel with
 *   1. the static explanation (meaning, example, sound tip / rule / why the answer is right), and
 *   2. with AI available (private Claude copy, or the learner's own key): a short explanation
 *      grounded in the lesson (domain/explain.ts), streamed as plain text, plus follow-up
 *      questions; without AI: the question for the learner's own ChatGPT / Claude / Gemini.
 * AI output is always rendered as plain text (never HTML).
 */
import { useEffect, useRef, useState } from "react";
import { exampleSentence, findEntry, getLesson, getPack, type Lesson } from "../../content";
import { AI_PROVIDERS } from "../../domain/aiPrompt";
import { correctAnswer, explainLinkPrompt, explainRequest, targetLabel, type ExplainTarget } from "../../domain/explain";
import { soundTip } from "../../domain/sounds";
import { audio } from "../../services/audio";
import type { ChatMessage } from "../../services/ai/providers";
import { aiComplete, useTutorReady } from "../../services/tutor";
import { useL, useLang, useT } from "../../shared/i18n";
import { Dialog } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import { Rich } from "../../shared/ui/Rich";
import { openInAi } from "../ai/AskAI";

/** The lesson (or lesson-shaped pack) an item belongs to, for grounding. */
export const lessonFor = (id: string | undefined): Lesson | null => (id ? (getLesson(id)?.lesson ?? (getPack(id) as Lesson | undefined) ?? null) : null);

/** Lesson id inside an exercise key ("a11-02#3", "check:a11-g01#w:…", "quick:a11-05#1"). */
export const lessonIdFromKey = (key: string) => /a11-[a-z0-9]+/.exec(key)?.[0] ?? (/pack-[a-z-]+/.exec(key)?.[0]);

export function ExplainButton({ target, lessonId, compact = false }: { target: ExplainTarget; lessonId?: string; compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const what = targetLabel(target, lang);
  return (
    <>
      <button type="button" className={compact ? "iconbtn sm explainbtn" : "btn ghost small explainbtn"} aria-label={t.explainOf(what)} title={t.explainTitle} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>
        <Icon name="info" />{!compact && <> {t.explain}</>}
      </button>
      {open && <ExplainPanel target={target} lesson={lessonFor(lessonId)} onClose={() => setOpen(false)} />}
    </>
  );
}

function StaticExplanation({ target }: { target: ExplainTarget }) {
  const t = useT();
  const L = useL();
  const lang = useLang();
  if (target.kind === "entry") {
    const e = target.entry;
    const indexed = findEntry(e.de);
    const example = indexed ? exampleSentence(indexed) : null;
    const tip = soundTip(e.de);
    return (
      <div className="explain-static">
        <p className="explain-de">
          <b lang="de" dir="ltr">{e.de}</b>
          <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(e.de)}><Icon name="play" /></button>
        </p>
        <p>{lang === "ar" ? e.ar : e.en}</p>
        {example && example !== e.de && (
          <p className="small"><span className="muted">{t.explainExample}:</span> <span lang="de" dir="ltr">{example}</span>{" "}
            <button type="button" className="iconbtn sm" aria-label={t.listen} onClick={() => void audio.play(example)}><Icon name="play" /></button>
          </p>
        )}
        {tip && <p className="small"><span className="muted">{t.explainTip}:</span> {t.sound[tip]}</p>}
      </div>
    );
  }
  if (target.kind === "grammar") return <div className="explain-static"><p><b><Rich text={L(target.section.heading)} /></b></p><p><Rich text={L(target.section.body)} /></p></div>;
  const ex = target.exercise;
  return (
    <div className="explain-static">
      <p>{t.answer} <b lang={ex.type === "choice" || ex.type === "listen" ? undefined : "de"} dir="auto">{correctAnswer(ex, lang)}</b></p>
      {ex.explain && <p><span className="muted">{t.explainWhy}:</span> <Rich text={L(ex.explain)} /></p>}
    </div>
  );
}

type Msg = ChatMessage & { error?: boolean };

export function ExplainPanel({ target, lesson, onClose }: { target: ExplainTarget; lesson: Lesson | null; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const ready = useTutorReady((s) => s.ready);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const req = explainRequest(target, lesson, lang);

  const ask = async (history: ChatMessage[]) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    setMsgs([...history, { role: "assistant", content: "" }]);
    const setLast = (m: Msg) => setMsgs((s) => [...s.slice(0, -1), m]);
    try {
      const reply = await aiComplete(req.system, history, { signal: c.signal, onText: (x) => { if (!c.signal.aborted) setLast({ role: "assistant", content: x }); } });
      if (!c.signal.aborted) setLast({ role: "assistant", content: reply });
    } catch (e) {
      if (c.signal.aborted || (e as Error)?.name === "AbortError") return; // stop() or a newer request already updated the panel
      setLast({ role: "assistant", content: "", error: true });
    } finally {
      if (ctrl.current === c) { ctrl.current = null; setBusy(false); }
    }
  };

  // With AI: explain right away (one obvious step). Stop everything when the panel closes.
  // (One effect for both, so React's dev double-mount re-asks instead of staying aborted.)
  useEffect(() => {
    if (ready) void ask([{ role: "user", content: req.question }]);
    return () => ctrl.current?.abort();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop right away (Claude's built-in sample can't be cancelled: its late reply is ignored).
  const stop = () => {
    ctrl.current?.abort();
    ctrl.current = null;
    setBusy(false);
    setMsgs((s) => { const last = s[s.length - 1]; return last?.role === "assistant" ? [...s.slice(0, -1), { ...last, content: last.content ? last.content + " …" : "…" }] : s; });
  };

  const followUp = (e: React.FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (!q || busy) return;
    setDraft("");
    // Drop a failed turn (its question and the error) so two user messages never follow each other.
    const kept = msgs.filter((m, i) => !m.error && !(m.role === "user" && msgs[i + 1]?.error));
    void ask(kept.length ? [...kept, { role: "user", content: q }] : [{ role: "user", content: `${req.question}\n\n${q}` }]);
  };
  const close = () => { ctrl.current?.abort(); audio.stop(); onClose(); };

  return (
    <Dialog title={t.explainTitle} onClose={close}>
      <StaticExplanation target={target} />
      {ready ? (
        <section className="explain-ai" aria-live="polite">
          <h3 className="small">{t.explainTeacher}</h3>
          {msgs.slice(1).map((m, i) => (
            <p key={i} className={`explain-msg ${m.role}`} dir="auto">
              {m.error ? <span className="muted">{t.explainError}</span> : m.content || <span className="muted">{t.explainThinking}</span>}
            </p>
          ))}
          <form className="explain-ask" onSubmit={followUp}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t.explainAsk} aria-label={t.explainAsk} dir="auto" disabled={busy} />
            {busy
              ? <button type="button" className="btn small ghost" onClick={stop}>{t.explainStop}</button>
              : <button type="submit" className="btn small" disabled={!draft.trim()}>{t.explainSend}</button>}
          </form>
        </section>
      ) : (
        <section className="explain-ai">
          <p className="muted small">{t.explainNoAi}</p>
          <div className="row gap wrap">
            {AI_PROVIDERS.map((p) => (
              <button key={p.id} type="button" className="btn ghost small" onClick={() => openInAi(p.id, p.name, explainLinkPrompt(target, lesson, lang), t)}>{p.name}</button>
            ))}
          </div>
        </section>
      )}
      <button type="button" className="link" onClick={close}>{t.close}</button>
    </Dialog>
  );
}
