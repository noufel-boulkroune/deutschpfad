/**
 * Dev / private-build page: #/dev/audio-check
 * Plays every tricky German item through each audio provider separately, so the
 * owner can LISTEN for any English accent before a provider is trusted.
 * (The Claude voice is only enabled in the app after it passes here.)
 */
import { useEffect, useState } from "react";
import { AUDIO_QA } from "../../domain/audioQa";
import { audio, CLAUDE_TTS_APPROVED, TTS_URL, tts, type ProviderId } from "../../services/audio";
import { inClaude } from "../../services/claude/runtime";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { useT } from "../../shared/i18n";

const COLS: ProviderId[] = ["pack", "worker", "claude", "browser"];

type Cell = "playing" | "played" | "n/a";

export function AudioCheckPage() {
  const t = useT();
  const [slow, setSlow] = useState(false);
  const [cells, setCells] = useState<Record<string, Cell>>({});
  const [voice, setVoice] = useState<string>("…");
  useEffect(() => {
    const upd = () => setVoice(tts.pick("")?.name ?? "");
    upd();
    return tts.onVoicesChanged(upd) as () => void;
  }, []);

  const play = async (p: ProviderId, text: string) => {
    const key = `${p}|${text}`;
    setCells((c) => ({ ...c, [key]: "playing" }));
    const used = await audio.playWith(p, text, slow);
    // interrupted by another tap: leave the cell unmarked (it is not "n/a")
    setCells((c) => { const n = { ...c }; if (used === "cancelled") delete n[key]; else n[key] = used ? "played" : "n/a"; return n; });
  };

  return (
    <>
      <div className="lesson-top"><BackLink to="/more" label={t.more} /></div>
      <PageIntro title={t.qa.title} hint={t.qa.hint} />
      <section className="card qa-status">
        <p><b>{t.qa.worker}:</b> <span dir="ltr">{TTS_URL || t.qa.notConfigured}</span></p>
        <p><b>{t.qa.claude}:</b> {inClaude() ? (CLAUDE_TTS_APPROVED ? t.qa.approved : t.qa.testing) : t.qa.onlyPrivate}</p>
        <p><b>{t.qa.browserVoice}:</b> <span dir="ltr">{voice || t.qa.none}</span></p>
        <label className="toggle"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> <span><b>{t.qa.slow}</b></span></label>
      </section>
      {AUDIO_QA.map((g) => (
        <section className="card" key={g.id}>
          <h3>{t.qa.groups[g.id]}</h3>
          <div className="tablewrap" dir="ltr">
            <table className="qa">
              <thead><tr><th>{t.qa.german}</th>{COLS.map((c) => <th key={c}>{t.qa.cols[c]}</th>)}</tr></thead>
              <tbody>
                {g.items.map((item) => (
                  <tr key={item}>
                    <td lang="de"><b>{item}</b></td>
                    {COLS.map((c) => {
                      const state = cells[`${c}|${item}`];
                      return (
                        <td key={c}>
                          <button type="button" className={`iconbtn sm ${state === "playing" ? "playing" : ""}`} aria-label={`${t.qa.cols[c]}: ${item}`} onClick={() => void play(c, item)}>
                            <Icon name="play" />
                          </button>
                          {state && state !== "playing" && <small className={state === "n/a" ? "muted" : "good"}> {state === "n/a" ? t.qa.na : t.qa.played}</small>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
