/**
 * "Practise with your AI": opens the learner's own ChatGPT / Claude / Gemini with a
 * teacher prompt for this lesson (no AI cost for us). The prompt is always copied too,
 * because Gemini (and some browsers) can't prefill it.
 */
import { AI_PROVIDERS, aiLink, lessonPrompt, type AiProvider } from "../../domain/aiPrompt";
import { studyPagePath, type Lesson } from "../../content";
import { useDevice } from "../../services/device";
import { useApp } from "../../store";
import { weakCardIds } from "../../store/selectors";
import { useLang, useT, type Messages } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { toast } from "../../shared/ui/toast";

/** Start copying NOW (synchronously inside the tap, before a new tab steals focus), finish asynchronously. */
export function copy(text: string): Promise<boolean> {
  const started = navigator.clipboard?.writeText(text);
  return (started ?? Promise.reject(new Error("no clipboard"))).then(() => true, () => fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Copy the prompt (while the page has focus), then open the AI site in a new tab; toast what happened. */
export function openInAi(p: AiProvider, name: string, prompt: string, t: Messages) {
  const { url, prefilled } = aiLink(p, prompt);
  const copied = copy(prompt);
  window.open(url, "_blank", "noopener");
  void copied.then((ok) => toast(prefilled ? (ok ? t.aiOpened : t.aiOpenedNoCopy) : ok ? t.aiPaste(name) : t.aiCopyFailed));
}

export function AskAI({ lesson }: { lesson: Lesson }) {
  const t = useT();
  const lang = useLang();
  // Weak words make the prompt personal; read once (a prompt shouldn't change while it's being copied).
  const prompt = lessonPrompt(lesson, lang, { weakWords: weakCardIds(useApp.getState(), 8).map((id) => id.slice(2)) });
  const study = studyPagePath(lesson.id);
  const chosen = useDevice((s) => s.voiceApp ?? "claude");
  const setPrefs = useDevice((s) => s.setPrefs);
  const app = AI_PROVIDERS.find((p) => p.id === chosen) ?? AI_PROVIDERS[0];
  // copy first while this page still has focus, then open inside the tap so it isn't blocked
  const open = (p: AiProvider, name: string) => openInAi(p, name, prompt, t);
  return (
    <section className="card askai" aria-labelledby="askai-h">
      <h3 id="askai-h"><Icon name="chat" /> {t.aiTitle}</h3>
      <p className="muted small">{t.aiSub}</p>
      <button type="button" className="btn" onClick={() => open(app.id, app.name)}><Icon name="mic" /> {t.aiStart(app.name)}</button>
      <div className="row gap wrap" role="group" aria-label={t.aiAppLabel}>
        {AI_PROVIDERS.map((p) => (
          <button key={p.id} type="button" className={`chip ${p.id === app.id ? "on" : ""}`} aria-pressed={p.id === app.id} onClick={() => setPrefs({ voiceApp: p.id })}>{p.name}</button>
        ))}
      </div>
      <details className="small">
        <summary>{t.aiShowPrompt}</summary>
        <textarea readOnly value={prompt} rows={7} dir="auto" aria-label={t.aiShowPrompt} />
        <button type="button" className="btn ghost small" onClick={() => void copy(prompt).then((ok) => toast(ok ? t.aiCopied : t.aiCopyFailed))}>{t.aiCopy}</button>
      </details>
      {study && <a className="link small" href={import.meta.env.BASE_URL + study} target="_blank" rel="noopener"><Icon name="doc" /> {t.studySheet}</a>}
    </section>
  );
}
