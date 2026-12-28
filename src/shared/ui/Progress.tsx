export function ProgressBar({ value, slim, label }: { value: number; slim?: boolean; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`progress ${slim ? "slim" : ""}`} role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: pct + "%" }} />
    </div>
  );
}

export function ScoreRing({ value, label }: { value: number; label: string }) {
  return (
    <div className="scorering" style={{ ["--p" as string]: value }}>
      <b>{value}%</b>
      <small>{label}</small>
    </div>
  );
}
