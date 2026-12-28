/** "Step x of y" as dots + text; done = filled, current = wide. The label is what screen readers hear. */
export function StepDots({ total, current, label }: { total: number; current: number; label: string }) {
  return (
    <div className="stepdots" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < current ? "done" : i === current ? "now" : ""} />)}
    </div>
  );
}
