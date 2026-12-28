/**
 * The next step as a card inside a page whose bottom bar is busy (Listen keeps its player there):
 * what's next and why, ONE primary button, "Back to Today". Same engine as CompletionCard.
 */
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { useApp } from "../../store";
import { gentleStreak, nextStepFor } from "../../store/selectors";
import { useT } from "../../shared/i18n";
import { Icon } from "../../shared/ui/Icon";
import { usePlanText } from "./CompletionCard";

export function NextInline({ title }: { title: string }) {
  const t = useT();
  const planText = usePlanText();
  useApp((s) => s.days); // re-render when today's log changes
  const s = useApp.getState();
  const step = nextStepFor(s);
  const streak = gentleStreak(s);
  const ref = useRef<HTMLElement>(null);
  // bring it into view once (it appears at the end of the page)
  useEffect(() => { ref.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, []);
  const p = step.kind === "plan" ? { ...planText(step), href: step.href } : { action: t.todayDone.oneMore, reason: "", href: "/continue" };
  return (
    <section ref={ref} className="card nextinline" aria-live="polite" data-done={step.kind}>
      <h3>✓ {title}</h3>
      {step.kind === "todayDone" && (
        <>
          <p><b>{t.todayDone.title}</b></p>
          {streak.longest > 0 && <p className="small">{t.statWeek(streak.week)} · {t.statLongest(streak.longest)}</p>}
        </>
      )}
      {p.reason && <p className="nextwhy" dir="auto">{p.reason}</p>}
      <Link className="btn big" data-primary to={p.href}>{p.action} <Icon name="arrow" className="flip" /></Link>
      <Link className="link small" to="/">{t.nx.backToday}</Link>
    </section>
  );
}
