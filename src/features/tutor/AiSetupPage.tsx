/**
 * Settings → AI assistant (optional). Choose Claude, OpenAI or Gemini and add your own API key.
 * The key is kept for this session only unless "Remember on this device" is ticked; it is sent
 * only to that provider and can be deleted any time. Billing is explained up front.
 */
import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { AI_PROVIDER_IDS, AI_PROVIDER_INFO, looksLikeKey, pickModel, type AiProviderId } from "../../domain/aiModels";
import { deleteKey, getKey, saveKey, useAiKeys } from "../../services/ai/keys";
import { AiError, listModels } from "../../services/ai/providers";
import { useDevice } from "../../services/device";
import { useTutorReady } from "../../services/tutor";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { CopyPrompt } from "../ai/CopyPrompt";

export function AiSetupPage() {
  const t = useT();
  const id = useId();
  const ai = useDevice((s) => s.ai);
  const setAi = useDevice((s) => s.setAi);
  const places = useAiKeys((s) => s.places);
  const builtin = useTutorReady((s) => s.builtin);
  const provider: AiProviderId = ai.provider ?? "claude";
  const info = AI_PROVIDER_INFO[provider];
  const place = places[provider];
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | AiError["code"]>("idle");

  // Changing provider: forget the typed key and the old model list.
  useEffect(() => { setKey(""); setModels([]); setStatus("idle"); }, [provider]);

  const check = async (k: string) => {
    setStatus("checking");
    try {
      const list = await listModels(provider, k);
      setModels(list);
      const current = ai.models[provider];
      if (!current || !list.includes(current)) setAi({ models: { [provider]: pickModel(provider, list) } });
      setStatus("ok");
    } catch (e) {
      setStatus(e instanceof AiError ? e.code : "other");
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const k = key.trim();
    if (!looksLikeKey(provider, k)) { setStatus("auth"); return; }
    saveKey(provider, k, remember);
    setAi({ provider });
    setKey("");
    toast(remember ? t.aiKeySavedDevice : t.aiKeySavedSession);
    void check(k);
  };

  const model = ai.models[provider] || info.defaultModel;
  return (
    <>
      <BackLink to="/settings" label={t.settings} />
      <PageIntro title={t.aiSetupTitle} hint={t.aiSetupHint} />
      {builtin && <p className="okbox"><Icon name="check" /> {t.aiBuiltin}</p>}

      <section className="card" aria-labelledby={`${id}-p`}>
        <h3 id={`${id}-p`}>{t.aiProvider}</h3>
        <div className="styles" role="radiogroup" aria-label={t.aiProvider}>
          {AI_PROVIDER_IDS.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={provider === p} className={`amount ${provider === p ? "on" : ""}`} onClick={() => setAi({ provider: p })}>
              <strong className="pname">{AI_PROVIDER_INFO[p].name}</strong>
              <small className="muted">{places[p] ? (places[p] === "device" ? t.aiKeyOnDevice : t.aiKeyInSession) : t.aiNoKey}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="card warnbox billing">
        <h3><Icon name="info" /> {t.aiBillingTitle}</h3>
        <p className="small">{t.aiBilling}</p>
        <a className="link small" href={info.console} target="_blank" rel="noopener noreferrer"><Icon name="link" /> {t.aiConsole(info.name)}</a>
      </section>

      <section className="card" aria-labelledby={`${id}-k`}>
        <h3 id={`${id}-k`}>{t.aiKeyTitle(info.name)}</h3>
        {place ? (
          <>
            <p className="small"><Icon name="lock" /> {place === "device" ? t.aiKeyOnDeviceLong : t.aiKeyInSessionLong}</p>
            <div className="row gap wrap">
              <button type="button" className="btn ghost small" onClick={() => { const k = getKey(provider); if (k) void check(k); }}>{t.aiCheckKey}</button>
              <button type="button" className="btn bad small" onClick={() => { deleteKey(provider); setModels([]); setStatus("idle"); toast(t.aiKeyDeleted); }}><Icon name="trash" /> {t.aiDeleteKey}</button>
            </div>
          </>
        ) : (
          <form className="form" onSubmit={save}>
            <label>{t.aiKeyLabel}
              <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} autoCapitalize="off" dir="ltr" placeholder={provider === "claude" ? "sk-ant-…" : provider === "openai" ? "sk-…" : "AIza…"} />
            </label>
            <label className="toggle"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span><b>{t.aiRemember}</b><small className="muted">{t.aiRememberSub}</small></span></label>
            <button className="btn" disabled={!key.trim()}>{t.save}</button>
          </form>
        )}
        <p className="muted small">{t.aiKeyPrivacy(info.origin.replace("https://", ""))}</p>
        <p className="small" role="status" aria-live="polite">
          {status === "checking" ? t.aiChecking : status === "ok" ? t.aiKeyWorks : status !== "idle" ? `⚠️ ${t.aiErrors[status]}` : ""}
        </p>
      </section>

      {place && (
        <section className="card">
          <h3>{t.aiModel}</h3>
          {models.length ? (
            <select value={model} onChange={(e) => setAi({ models: { [provider]: e.target.value } })} dir="ltr" aria-label={t.aiModel}>
              {[...new Set([model, ...models])].filter(Boolean).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          ) : (
            <input value={model} onChange={(e) => setAi({ models: { [provider]: e.target.value.trim() } })} dir="ltr" aria-label={t.aiModel} placeholder={t.aiModelHint} />
          )}
          <p className="muted small">{t.aiModelSub}</p>
          <Link className="btn big" to="/tutor">{t.tutorTitle} <Icon name="arrow" className="flip" /></Link>
        </section>
      )}

      <h2 className="sectionh">{t.aiNoKeyTitle}</h2>
      <CopyPrompt />
    </>
  );
}
