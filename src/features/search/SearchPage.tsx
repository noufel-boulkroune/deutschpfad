/**
 * #/search (U2.3): local full-text search over words, phrases, grammar and the Grundlagen,
 * in German, English or Arabic (domain/search.ts). Works offline in every build.
 * With AI (private Claude copy or the learner's own key): "Ask the teacher" — a short answer
 * grounded in the top results, which stay listed (and linked) above it. Plain text only.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { searchDocs } from "../../content";
import { askTeacherRequest, buildIndex, hitHref, search, type SearchHit } from "../../domain/search";
import { aiComplete, useTutorReady } from "../../services/tutor";
import { useL, useLang, useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { PlayButton } from "../../shared/ui/Say";

let index: ReturnType<typeof buildIndex> | null = null;
const getIndex = () => (index ??= buildIndex(searchDocs()));

export function SearchPage() {
  const t = useT();
  const L = useL();
  const lang = useLang();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const query = useDeferredValue(q);
  const hits = useMemo(() => search(getIndex(), query), [query]);
  const ready = useTutorReady((s) => s.ready);
  // Keep the query in the URL (shareable, survives reload) without adding history entries.
  useEffect(() => { setParams(q.trim() ? { q: q.trim() } : {}, { replace: true }); }, [q, setParams]);

  return (
    <>
      <PageIntro title={t.searchTitle} hint={t.searchHint} />
      <label className="search">
        <Icon name="search" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPlaceholder} dir="auto" aria-label={t.searchTitle} autoFocus />
      </label>
      {query.trim() && <p className="muted small" aria-live="polite">{hits.length ? t.searchCount(hits.length) : t.searchNone}</p>}
      <ol className="results">
        {hits.map((h, i) => (
          <li key={h.doc.id}>
            <Link className="result" to={hitHref(h.doc)}>
              <span className="rnum" aria-hidden="true">{i + 1}</span>
              <span className="rt">
                <small className="muted">{h.doc.kind === "word" ? t.kindWord : h.doc.kind === "phrase" ? t.kindPhrase : t.kindGrammar} · <span dir="auto">{(lang === "ar" ? h.doc.whereAr : lang === "fr" ? h.doc.whereFr : undefined) ?? h.doc.where}</span></small>
                {h.doc.kind === "grammar"
                  ? <b dir="auto">{L({ en: h.doc.en, ar: h.doc.ar, fr: h.doc.fr })}</b>
                  : <><b lang="de" dir="ltr">{h.doc.de}</b><span dir="auto">{h.doc[lang] || h.doc.en}</span></>}
              </span>
            </Link>
            {h.doc.kind !== "grammar" && <PlayButton text={h.doc.de} />}
          </li>
        ))}
      </ol>
      {ready && hits.length > 0 && <AskTeacher key={query} q={query} hits={hits} />}
    </>
  );
}

function AskTeacher({ q, hits }: { q: string; hits: SearchHit[] }) {
  const t = useT();
  const lang = useLang();
  const [answer, setAnswer] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const ask = async () => {
    const c = new AbortController();
    ctrl.current = c;
    setState("busy");
    setAnswer("");
    const req = askTeacherRequest(q, hits, lang);
    try {
      const text = await aiComplete(req.system, [{ role: "user", content: req.question }], { signal: c.signal, onText: (x) => { if (!c.signal.aborted) setAnswer(x); } });
      if (!c.signal.aborted) { setAnswer(text); setState("idle"); }
    } catch {
      if (!c.signal.aborted) setState("error");
    }
  };
  return (
    <section className="card askteacher" aria-live="polite">
      <h3><Icon name="chat" /> {t.askTeacher}</h3>
      <p className="muted small">{t.askTeacherSub}</p>
      {answer ? <p className="explain-msg assistant" dir="auto">{answer}</p> : null}
      {state === "busy" && !answer && <p className="muted">{t.explainThinking}</p>}
      {state === "error" && <p className="muted">{t.explainError}</p>}
      {answer === null && <button type="button" className="btn small" onClick={() => void ask()}>{t.askTeacher}</button>}
    </section>
  );
}
