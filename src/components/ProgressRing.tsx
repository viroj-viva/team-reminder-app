export function ProgressRing({ percent, size = 72 }: { percent: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(100, percent)) / 100);
  return (
    <div className={`ring${percent === 100 ? ' done' : ''}`} style={{ position: 'relative', width: size, height: size }}
      role="img" aria-label={`ความคืบหน้า ${percent}%`}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="7" />
        <circle className="ring-bar" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="7"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} />
      </svg>
      <span className="num" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: size / 4.2 }}>
        {percent}%
      </span>
    </div>
  );
}
