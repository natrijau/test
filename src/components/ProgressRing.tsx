interface Props {
  done: number;
  total: number;
  size?: number;
  strokeWidth?: number;
}

export function ProgressRing({ done, total, size = 56, strokeWidth = 5 }: Props) {
  const pct = total === 0 ? 0 : Math.min(1, done / total);
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  return (
    <div className="progress-ring" style={{ ['--size' as string]: `${size}px` }}>
      <svg width={size} height={size}>
        <circle className="track" cx={size / 2} cy={size / 2} r={r} strokeWidth={strokeWidth} fill="none" />
        <circle
          className="meter"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="text" aria-label={`${done} sur ${total}`}>
        {total === 0 ? '—' : `${done}/${total}`}
      </div>
    </div>
  );
}
