/** Small progress ring with a number or percentage in the middle; a tick when full. */
export function Ring({ share, text }: { share: number; text?: string }) {
  const r = 15, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, share));
  return (
    <svg className={`ring ${v >= 1 ? "full" : ""}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} className="track" />
      {v > 0 && <circle cx="18" cy="18" r={r} className="fill" strokeDasharray={`${c * v} ${c}`} transform="rotate(-90 18 18)" />}
      {v >= 1 ? <path d="M12 18.5l4 4 8-9" className="tick" /> : <text x="18" y="22.5" textAnchor="middle">{text}</text>}
    </svg>
  );
}
