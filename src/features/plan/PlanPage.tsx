/**
 * Optional study plan: which days and how long (5 minutes to 2+ hours) → an estimated finish
 * date for A1.1. Skippable, editable, removable. Missing a day changes nothing but the estimate.
 */
import { useNavigate } from "react-router";
import { useApp } from "../../store";
import { useT } from "../../shared/i18n";
import { BackLink } from "../../shared/ui/BackLink";
import { Icon } from "../../shared/ui/Icon";
import { PageIntro } from "../../shared/ui/PageIntro";
import { toast } from "../../shared/ui/toast";
import { PlanEditor } from "./PlanEditor";

export function PlanPage() {
  const t = useT();
  const navigate = useNavigate();
  const plan = useApp((s) => s.plan);
  const setPlan = useApp((s) => s.setPlan);
  return (
    <>
      <BackLink to="/me/progress" label={t.meProgress} />
      <PageIntro title={t.planTitle} hint={t.planHint} />
      <section className="card">
        <PlanEditor onSaved={() => navigate("/me/progress")} />
      </section>
      {plan && (
        <p className="center">
          <button type="button" className="link" onClick={() => { setPlan(null); toast(t.planRemoved); }}><Icon name="trash" /> {t.planRemove}</button>
        </p>
      )}
      <p className="muted small center">{t.planNoGuilt}</p>
    </>
  );
}
