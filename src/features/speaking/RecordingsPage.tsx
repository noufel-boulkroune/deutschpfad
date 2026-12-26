/**
 * #/recordings — "Send 3 recordings to my teacher" (U4.3). Lists the pronunciation-loop recordings
 * kept on this device (services/device/recordings.ts); the learner picks up to 3 and shares them with
 * the system share sheet or downloads them. Nothing is uploaded by us.
 */
import { useEffect, useState } from "react";
import { MAX_SHARE, recordingFileName, teacherMessage } from "../../domain/recordingShare";
import { deleteRecording, listRecordings, type SavedRecording } from "../../services/device/recordings";
import { useLang, useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { copy } from "../ai/AskAI";
import { ActionBar, BarRow } from "../exercises/ActionBar";

export function RecordingsPage() {
  const t = useT();
  const lang = useLang();
  const [items, setItems] = useState<SavedRecording[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => { void listRecordings().then(setItems); }, []);
  useEffect(() => {
    if (!items) return;
    const u = Object.fromEntries(items.map((r) => [r.id, URL.createObjectURL(r.blob)]));
    setUrls(u);
    return () => Object.values(u).forEach((x) => URL.revokeObjectURL(x));
  }, [items]);

  const chosen = (items ?? []).filter((r) => picked.includes(r.id));
  const files = () => chosen.map((r) => new File([r.blob], recordingFileName(r.text, r.at, r.blob.type), { type: r.blob.type || "audio/webm" }));
  const note = () => teacherMessage(chosen.map((r) => r.text), lang);
  // Can this device share audio files at all? (Checked once, not per selection, so the button doesn't change.)
  const [canShareFiles] = useState(() => { try { return !!navigator.canShare?.({ files: [new File(["x"], "a.webm", { type: "audio/webm" })] }); } catch { return false; } });
  const download = () => {
    files().forEach((f, i) => setTimeout(() => {
      // In the DOM and one by one: Safari / iOS keep only the first of several instant downloads.
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f); a.download = f.name; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, i * 600));
  };
  const share = async () => {
    try { await navigator.share({ files: files(), text: note() }); }
    catch (e) { if ((e as Error)?.name !== "AbortError") download(); } // sharing failed (not cancelled): download instead
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_SHARE ? [...p, id] : p));
  const remove = async (id: string) => { await deleteRecording(id); setPicked((p) => p.filter((x) => x !== id)); setItems((xs) => (xs ?? []).filter((r) => r.id !== id)); };

  return (
    <>
      <BackLink to="/practice" label={t.practiceTitle} />
      <PageIntro title={t.recTitle} hint={t.recHint} />
      {items && !items.length && <p className="muted">{t.recNone}</p>}
      <ul className="reclist">
        {(items ?? []).map((r) => (
          <li key={r.id} className={picked.includes(r.id) ? "on" : ""}>
            <label className="toggle">
              <input type="checkbox" checked={picked.includes(r.id)} disabled={!picked.includes(r.id) && picked.length >= MAX_SHARE} onChange={() => toggle(r.id)} />
              <span><b lang="de" dir="ltr">{r.text}</b><small className="muted">{new Date(r.at).toLocaleString(lang === "ar" ? "ar" : "en")}{r.score != null ? ` · ${r.score}` : ""}{r.passed ? " ✓" : ""}</small></span>
            </label>
            {urls[r.id] && <audio controls src={urls[r.id]} preload="none" />}
            <button type="button" className="iconbtn sm" aria-label={`${t.recDelete}: ${r.text}`} onClick={() => void remove(r.id)}><Icon name="trash" /></button>
          </li>
        ))}
      </ul>
      {(items?.length ?? 0) > 0 && (
        <ActionBar>
          <p className="barhint small" aria-live="polite">{t.recPicked(picked.length, MAX_SHARE)}</p>
          <BarRow>
            <button type="button" className="btn big ghost" disabled={!picked.length} onClick={() => void copy(note()).then((ok) => ok && toast(t.recNoteCopied))}>{t.recCopyNote}</button>
            {canShareFiles
              ? <button type="button" className="btn big grow" disabled={!picked.length} onClick={() => void share()}>{t.recShare}</button>
              : <button type="button" className="btn big grow" disabled={!picked.length} onClick={download}>{t.recDownload}</button>}
          </BarRow>
        </ActionBar>
      )}
    </>
  );
}
