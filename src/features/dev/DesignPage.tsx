/**
 * Dev / private-build page: #/dev/design
 * Live preview of the design system (src/styles/tokens.css + shared/ui): every colour token,
 * the type scale, and every building block, in the current theme and language, plus a
 * light/dark side-by-side. Later phases build screens only from what is shown here.
 */
import { useEffect, useState } from "react";
import { PlayerBar } from "../audio/PlayerBar";
import { usePlaylist } from "../audio/usePlaylist";
import { FeedbackSheet } from "../exercises/FeedbackSheet";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Button } from "../../shared/ui/Button";
import { Card } from "../../shared/ui/Card";
import { Chip, Tag } from "../../shared/ui/Chip";
import { Dialog } from "../../shared/ui/Dialog";
import { EmptyState } from "../../shared/ui/EmptyState";
import { ListGroup, ListRow } from "../../shared/ui/ListRow";
import { PageIntro } from "../../shared/ui/PageIntro";
import { ProgressBar, ScoreRing } from "../../shared/ui/Progress";
import { De } from "../../shared/ui/Rich";
import { PlayButton } from "../../shared/ui/Say";
import { Skeleton } from "../../shared/ui/Skeleton";
import { StepDots } from "../../shared/ui/StepDots";
import { toast } from "../../shared/ui/toast";

const TOKENS = [
  "bg", "surface", "surface-2", "surface-3", "ink", "ink-2", "muted", "line",
  "brand", "brand-strong", "brand-tint", "accent", "accent-ink", "accent-tint",
  "good", "good-bg", "bad", "bad-bg", "info", "info-bg", "der", "die", "das",
] as const;

function Swatches() {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    // Read the live values so the page always shows what the theme really uses.
    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      setValues(Object.fromEntries(TOKENS.map((k) => [k, cs.getPropertyValue(`--${k}`).trim()])));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return (
    <div className="ds-swatches">
      {TOKENS.map((k) => (
        <div className="ds-swatch" key={k}>
          <i style={{ background: `var(--${k})` }} />
          <span>--{k}<br /><code dir="ltr">{values[k]}</code></span>
        </div>
      ))}
    </div>
  );
}

function Blocks() {
  const t = useT().design;
  const [chip, setChip] = useState(1);
  return (
    <>
      <div className="ds-row">
        <Button icon="play">{t.primary}</Button>
        <Button variant="secondary">{t.secondary}</Button>
        <Button variant="ghost">{t.ghost}</Button>
        <Button variant="destructive" icon="trash">{t.destructive}</Button>
        <Button disabled>{t.disabled}</Button>
      </div>
      <Button size="lg" iconEnd="arrow">{t.primary}</Button>
      <div className="ds-row">
        {[t.chipA, t.chipB, t.chipC].map((c, i) => <Chip key={c} selected={chip === i} onClick={() => setChip(i)}>{c}</Chip>)}
        <Tag tone="good">{t.tagGood}</Tag><Tag tone="warn">{t.tagWarn}</Tag><Tag tone="new">{t.tagNew}</Tag><Tag>A1.1</Tag>
      </div>
    </>
  );
}

export function DesignPage() {
  const T = useT();
  const t = T.design;
  const [sheet, setSheet] = useState(false);
  const [fb, setFb] = useState(true);
  const pl = usePlaylist([{ text: "Hallo! Ich heiße Anna." }, { text: "Freut mich, Anna. Ich bin Nawfel.", male: true }]);
  return (
    <>
      <div className="lesson-top"><BackLink to="/me" label={T.meTitle} /></div>
      <PageIntro title={t.title} hint={t.hint} />

      <section className="ds-section"><h2>{t.colours}</h2><Swatches /></section>

      <section className="ds-section ds-type">
        <h2>{t.type}</h2>
        <p style={{ fontSize: "var(--fs-2xl)", fontWeight: 700 }}><De>Hallo! Ich heiße …</De></p>
        <p style={{ fontSize: "var(--fs-xl)", fontWeight: 700 }}><De>der, die, das · ä ö ü ß · ẞ</De></p>
        <p style={{ fontSize: "var(--fs-lg)", fontWeight: 600 }}>{t.rowTitle} · <De>Hallo!</De></p>
        <p>{t.body} <span className="de"><De>Wie heißt du? — Ich heiße Nawfel.</De></span></p>
        <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{t.caption} I l 1 · O 0</p>
        <p dir="rtl" lang="ar">اسمي نوفل. — <span lang="de" dir="ltr">Ich heiße Nawfel.</span></p>
      </section>

      <section className="ds-section"><h2>{t.buttons}</h2><Blocks /></section>

      <section className="ds-section">
        <h2>{t.cards}</h2>
        <Card><h3>{t.rowTitle} · <De>Hallo!</De></h3><p className="muted">{t.rowSub}</p><StepDots total={4} current={1} label={t.stepLabel(2, 4)} /></Card>
        <Card tone="quiet" pad="sm"><p>{t.sheetText}</p></Card>
        <ListGroup>
          <ListRow icon="done" title={<>{t.rowTitle} · <De>Hallo!</De></>} sub={t.rowSub} trailing={<Tag tone="good">{t.rowDone}</Tag>} />
          <ListRow icon="path" title={<De>Lektion 2 · du oder Sie?</De>} sub={t.rowSub} to="/dev/design" current trailing={<small className="muted">{t.rowNow}</small>} />
          <ListRow icon="cards" title={<De>Lektion 3 · Woher kommst du?</De>} sub={t.rowSub} to="/dev/design" />
        </ListGroup>
      </section>

      <section className="ds-section">
        <h2>{t.progress}</h2>
        <ProgressBar value={0.4} />
        <div className="ds-row"><ScoreRing value={80} label={t.ring} /></div>
      </section>

      <section className="ds-section">
        <h2>{t.audio}</h2>
        <div className="ds-row"><PlayButton text="Guten Morgen!" /><De>Guten Morgen!</De></div>
        <Card pad="sm"><PlayerBar pl={pl} /></Card>
      </section>

      <section className="ds-section">
        <h2>{t.feedback}</h2>
        <div className="ds-row"><Chip selected={fb} onClick={() => setFb(true)}><De>{t.okTitle}</De></Chip><Chip selected={!fb} onClick={() => setFb(false)}>{t.noTitle}</Chip></div>
        <div className="ds-frame">
          <FeedbackSheet autoFocus={false} ok={fb} title={fb ? <De>{t.okTitle}</De> : t.noTitle} solution={fb ? undefined : "Ich heiße Nawfel."} onContinue={() => setFb(!fb)} label={t.cont}>
            <p className="expl"><De>„heißen“</De> {t.why} <De>Ich heiße …</De></p>
          </FeedbackSheet>
        </div>
      </section>

      <section className="ds-section">
        <h2>{t.states}</h2>
        <Card><EmptyState title={t.emptyTitle} text={t.emptyText} /></Card>
        <Card><Skeleton lines={3} /></Card>
      </section>

      <section className="ds-section">
        <h2>{t.overlays}</h2>
        <div className="ds-row">
          <Button variant="secondary" onClick={() => setSheet(true)}>{t.openSheet}</Button>
          <Button variant="secondary" onClick={() => toast(t.toastMsg)}>{t.showToast}</Button>
        </div>
        {sheet && (
          <Dialog title={t.sheetTitle} onClose={() => setSheet(false)}>
            <h2>{t.sheetTitle}</h2><p>{t.sheetText}</p>
            <Button size="lg" onClick={() => setSheet(false)}>{t.close}</Button>
          </Dialog>
        )}
      </section>

      <section className="ds-section">
        <h2>{t.themes}</h2>
        <div className="ds-themes">
          {(["light", "dark"] as const).map((th) => (
            <div key={th} data-theme={th}><h3>{th === "light" ? t.light : t.dark}</h3><Blocks /></div>
          ))}
        </div>
      </section>
    </>
  );
}
