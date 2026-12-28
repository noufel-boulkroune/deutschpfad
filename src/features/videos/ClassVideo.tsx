/**
 * The class video of one Stunde, in one place with its practice. Sources, first that exists wins:
 *   1. the class recording (owner's private file, or the encrypted class file unlocked with the class code)
 *   2. a video the learner attached on THIS device (private link or local file; never uploaded or exported)
 * Resumes where you stopped (files and direct links); for embedded players you can note the time.
 * Lessons work without any video.
 */
import { useEffect, useId, useRef, useState } from "react";
import { embedAt, formatTime, parseTime, parseVideoLink } from "../../domain/videoLink";
import { useClass } from "../../services/class";
import { useDevice } from "../../services/device";
import { loadVideoFile } from "../../services/device/videoFiles";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { toast } from "../../shared/ui/toast";
import { UnlockClass } from "./UnlockClass";

/** Is there a video to watch for this Stunde (class recording or your own)? */
export const useHasVideo = (unitId: string) => {
  const cls = useClass((s) => !!s.data?.videos[unitId]);
  const own = useDevice((s) => !!s.videos[unitId]);
  return cls || own;
};

/**
 * `compact`: only show a video if there is one (lists, lesson pages, the topic check);
 * otherwise also offer to unlock the class videos or to attach your own.
 */
export function ClassVideo({ unitId, title, compact = false }: { unitId: string; title: string; compact?: boolean }) {
  const t = useT();
  const classUrl = useClass((s) => s.data?.videos[unitId]);
  const locked = useClass((s) => !s.data && s.lockedUnits.includes(unitId));
  const video = useDevice((s) => s.videos[unitId]);
  const removeVideo = useDevice((s) => s.removeVideo);
  const [editing, setEditing] = useState(false);
  if (classUrl) {
    return (
      <section className="card videobox" aria-label={title}>
        <LinkPlayer unitId={unitId} url={classUrl} title={title} />
      </section>
    );
  }
  if (!video || editing) {
    if (compact) return locked ? <p className="muted small"><Icon name="lock" /> {t.lockedShort}</p> : null;
    if (locked && !editing) {
      return (
        <>
          <UnlockClass title={t.classVideoUnlock} />
          <details className="card ownvideo">
            <summary><Icon name="video" /> {t.videoAttach}</summary>
            <AttachVideo unitId={unitId} onDone={() => setEditing(false)} canCancel={false} />
          </details>
        </>
      );
    }
    return <AttachVideo unitId={unitId} onDone={() => setEditing(false)} canCancel={!!video} />;
  }
  return (
    <section className="card videobox" aria-label={title}>
      {video.kind === "file" ? <FilePlayer unitId={unitId} title={title} /> : <LinkPlayer unitId={unitId} url={video.url} title={title} />}
      <div className="row gap wrap">
        <button type="button" className="btn ghost small" onClick={() => setEditing(true)}><Icon name="link" /> {t.videoChange}</button>
        <button type="button" className="btn ghost small" onClick={() => void removeVideo(unitId).then(() => toast(t.videoRemoved))}><Icon name="trash" /> {t.videoRemove}</button>
      </div>
      <p className="muted small"><Icon name="lock" /> {t.videoPrivate}</p>
    </section>
  );
}

function AttachVideo({ unitId, onDone, canCancel }: { unitId: string; onDone: () => void; canCancel: boolean }) {
  const t = useT();
  const id = useId();
  const attachLink = useDevice((s) => s.attachLink);
  const attachFile = useDevice((s) => s.attachFile);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parseVideoLink(url)) { setErr(t.videoBadLink); return; }
    attachLink(unitId, url.trim());
    setUrl(""); setErr(""); onDone();
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("video/")) { setErr(t.videoBadFile); return; }
    setBusy(true);
    try { await attachFile(unitId, f); setErr(""); onDone(); } catch { setErr(t.videoSaveFailed); } finally { setBusy(false); }
  };
  return (
    <section className="card attachvideo" aria-labelledby={`${id}-h`}>
      <h3 id={`${id}-h`}><Icon name="video" /> {t.videoAttach}</h3>
      <p className="muted small">{t.videoAttachHint}</p>
      <form className="addlink" onSubmit={submit}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" inputMode="url" placeholder="https://…" aria-label={t.videoLink} dir="ltr" autoComplete="off" />
        <button className="btn small">{t.add}</button>
      </form>
      <label className="btn ghost small filepick">
        <Icon name="video" /> {busy ? t.videoSaving : t.videoFile}
        <input type="file" accept="video/*" className="sr-only" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {err && <p className="badtext small" role="alert">{err}</p>}
      {canCancel && <button type="button" className="link small" onClick={onDone}>{t.cancel}</button>}
      <p className="muted small"><Icon name="lock" /> {t.videoPrivate}</p>
    </section>
  );
}

/** <video> that resumes where you stopped and remembers it (every few seconds and on pause). */
function ResumingVideo({ unitId, src, title }: { unitId: string; src: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const setPosition = useDevice((s) => s.setPosition);
  const lastSaved = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = useDevice.getState().positions[unitId] ?? 0;
    const seek = () => { if (start > 0 && start < (el.duration || Infinity) - 3) el.currentTime = start; };
    el.addEventListener("loadedmetadata", seek, { once: true });
    const save = () => { setPosition(unitId, el.currentTime); lastSaved.current = Date.now(); };
    const tick = () => { if (Date.now() - lastSaved.current > 5000) save(); };
    el.addEventListener("timeupdate", tick);
    el.addEventListener("pause", save);
    const ended = () => setPosition(unitId, 0);
    el.addEventListener("ended", ended);
    return () => {
      el.removeEventListener("timeupdate", tick); el.removeEventListener("pause", save); el.removeEventListener("ended", ended);
      if (el.currentTime > 0 && !el.ended) save();
    };
  }, [unitId, src, setPosition]);
  return <video ref={ref} className="player" src={src} controls playsInline preload="metadata" title={title} />;
}

function FilePlayer({ unitId, title }: { unitId: string; title: string }) {
  const t = useT();
  const [src, setSrc] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    loadVideoFile(unitId).then((blob) => {
      if (!alive) return;
      if (!blob) { setMissing(true); return; }
      url = URL.createObjectURL(blob);
      setSrc(url);
    }, () => alive && setMissing(true));
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [unitId]);
  if (missing) return <p className="badtext small">{t.videoFileMissing}</p>;
  return src ? <ResumingVideo unitId={unitId} src={src} title={title} /> : <div className="player loading" aria-busy="true" />;
}

function LinkPlayer({ unitId, url, title, startOpen = false }: { unitId: string; url: string; title: string; startOpen?: boolean }) {
  const t = useT();
  const link = parseVideoLink(url);
  const position = useDevice((s) => s.positions[unitId] ?? 0);
  const [open, setOpen] = useState(startOpen);
  if (!link) return null;
  if (link.kind === "direct") return <ResumingVideo unitId={unitId} src={link.url} title={title} />;
  return (
    <>
      {link.kind === "embed" && open ? (
        <EmbedFrame src={embedAt(link, position)} title={title} href={link.url} />
      ) : link.kind === "embed" ? (
        <button type="button" className="videothumb" onClick={() => setOpen(true)}>
          <span className="playcircle"><Icon name="play" /></span>
          <span><b>{title}</b><small>{position ? t.videoResumeAt(formatTime(position)) : t.tapToWatch}</small></span>
        </button>
      ) : null}
      <a className="btn small ghost openvideo" data-open-video href={link.url} target="_blank" rel="noopener noreferrer"><Icon name="link" /> {t.openVideo}</a>
      <StoppedAt unitId={unitId} />
    </>
  );
}

/** A frame that hasn't loaded after this long gets an "Open video" offer under it (slow network, or a player that refuses to be framed). */
const FRAME_TIMEOUT_MS = 8000;

/**
 * The embedded player. It stays mounted (a slow connection may still load it); if it hasn't loaded after
 * 8 s, an "Open video" card appears under it, and goes away once it loads. (Browsers often fire `load`
 * even for a refused frame, so the always-visible "Open video" link below is the real safety net.)
 */
function EmbedFrame({ src, title, href }: { src: string; title: string; href: string }) {
  const t = useT();
  const [state, setState] = useState<{ src: string; s: "loading" | "ok" | "slow" }>({ src, s: "loading" });
  const cur = state.src === src ? state.s : "loading"; // a new video starts over
  useEffect(() => {
    if (cur !== "loading") return;
    const id = setTimeout(() => setState({ src, s: "slow" }), FRAME_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [cur, src]);
  return (
    <>
      <div className="player">
        <iframe src={src} title={title} onLoad={() => setState({ src, s: "ok" })} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      {cur === "slow" && (
        <div className="player blocked" data-frame="slow">
          <p className="small">{t.videoNoFrame}</p>
          <a className="btn" href={href} target="_blank" rel="noopener noreferrer"><Icon name="video" /> {t.openVideo}</a>
        </div>
      )}
    </>
  );
}

/** For players we can't read: "I stopped at 12:30". */
function StoppedAt({ unitId }: { unitId: string }) {
  const t = useT();
  const position = useDevice((s) => s.positions[unitId] ?? 0);
  const setPosition = useDevice((s) => s.setPosition);
  const [text, setText] = useState(position ? formatTime(position) : "");
  return (
    <form className="addlink stoppedat" onSubmit={(e) => { e.preventDefault(); const s = parseTime(text); if (s != null) { setPosition(unitId, s); toast(t.videoSavedAt(formatTime(s))); } }}>
      <label className="small">{t.videoStoppedAt}<input value={text} onChange={(e) => setText(e.target.value)} placeholder="12:30" inputMode="numeric" dir="ltr" size={7} /></label>
      <button className="btn ghost small">{t.save}</button>
    </form>
  );
}
