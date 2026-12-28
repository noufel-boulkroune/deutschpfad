/** Grey placeholder while something loads (keeps the layout from jumping). Respects reduced motion. */
export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  if (height) return <div className="skel" style={{ height }} aria-hidden="true" />;
  return (
    <div className="skel-lines" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => <div key={i} className="skel" style={{ width: i === lines - 1 ? "60%" : "100%" }} />)}
    </div>
  );
}
