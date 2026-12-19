import { useState } from "react";
import { embedUrl } from "../../services/class";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";

/** The class recording, playable inside the page. The player loads only when tapped. */
export function ClassVideo({ url, title, open: startOpen = false }: { url: string; title: string; open?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(startOpen);
  const src = embedUrl(url);
  return (
    <div className="videobox">
      {open && src ? (
        <div className="player">
          <iframe src={src} title={title} allow="fullscreen; autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        </div>
      ) : (
        <button type="button" className="videothumb" onClick={() => (src ? setOpen(true) : window.open(url, "_blank", "noopener"))}>
          <span className="playcircle"><Icon name="play" /></span>
          <span><b>{title}</b><small>{t.tapToWatch}</small></span>
        </button>
      )}
      <a className="link small" href={url} target="_blank" rel="noopener noreferrer"><Icon name="link" /> {t.openNewTab}</a>
    </div>
  );
}
