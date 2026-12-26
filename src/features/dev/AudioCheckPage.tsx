/**
 * Dev / private-build page: #/dev/audio-check
 * Plays every tricky German item through each audio provider separately, so the
 * owner can LISTEN for any English accent before a provider is trusted.
 * (The Claude voice is only enabled in the app after it passes here.)
 */
import { useEffect, useState } from "react";
import { getLessons } from "../../content";
import { collectAudioTexts } from "../../content/audioTexts";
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
  // "Listen to one lesson": every German text of the lesson, exactly as `npm run audio` voices it.
  const [lessonId, setLessonId] = useState("");
  const lesson = getLessons().find((l) => l.lesson.id === lessonId)?.lesson;
  const lessonItems = lesson ? collectAudioTexts([lesson]).map((x) => x.text) : [];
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
      <div className="lesson-top"><BackLink to="/me" label={t.meTitle} /></div>
      <PageIntro title={t.qa.title} hint={t.qa.hint} />
      <section className="card qa-status">
        <p><b>{t.qa.worker}:</b> <span dir="ltr">{TTS_URL || t.qa.notConfigured}</span></p>
        <p><b>{t.qa.claude}:</b> {inClaude() ? (CLAUDE_TTS_APPROVED ? t.qa.approved : t.qa.testing) : t.qa.onlyPrivate}</p>
        <p><b>{t.qa.browserVoice}:</b> <span dir="ltr">{voice || t.qa.none}</span></p>
        <label className="toggle"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> <span><b>{t.qa.slow}</b></span></label>
      </section>
      <section className="card">
        <h3><label htmlFor="qa-lesson">{t.qa.lessonPick}</label></h3>
        <select id="qa-lesson" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
          <option value="">{t.qa.lessonNone}</option>
          {getLessons().map(({ lesson: l, label }) => <option key={l.id} value={l.id}>{label} · {l.title}</option>)}
        </select>
        {lesson && <p className="muted small">{t.qa.lessonItems(lessonItems.length)}</p>}
        {lesson && <QaTable items={lessonItems} cells={cells} play={play} />}
      </section>
      {AUDIO_QA.map((g) => (
        <section className="card" key={g.id}>
          <h3>{t.qa.groups[g.id]}</h3>
          <QaTable items={g.items} cells={cells} play={play} />
        </section>
      ))}
    </>
  );
}

/** One row per German text, one ▶ per audio source. */
function QaTable({ items, cells, play }: { items: string[]; cells: Record<string, Cell>; play: (p: ProviderId, text: string) => Promise<void> }) {
  const t = useT();
  return (
          <div className="tablewrap" dir="ltr">
            <table className="qa">
              <thead><tr><th>{t.qa.german}</th>{COLS.map((c) => <th key={c}>{t.qa.cols[c]}</th>)}</tr></thead>
              <tbody>
                {items.map((item) => (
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
  );
}
