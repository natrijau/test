/**
 * Logo Bankiz — variante "groove pastel".
 * Le glyphe iceberg conserve sa silhouette (pointe + masse immergée +
 * ligne d'horizon) mais bascule sur un dégradé moutarde → terre brûlée
 * pour épouser la palette funk. Le wordmark passe en display Righteous.
 */

interface Props {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

export function Logo({ size = 28, withWordmark = true, className }: Props) {
  return (
    <span
      className={`logo ${className ?? ''}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: Math.round(size * 0.32),
        lineHeight: 1,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        role="img"
        aria-label="Bankiz"
        style={{ flexShrink: 0 }}
        className="logo-mark"
      >
        <defs>
          <linearGradient id="bkz-peak" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFB347" />
            <stop offset="50%" stopColor="#E84A8E" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="bkz-sub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3FE0C8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#2D1B4E" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        <path d="M6 18 L26 18 L22 29 L10 29 Z" fill="url(#bkz-sub)" />
        <line
          x1="3" y1="18" x2="29" y2="18"
          stroke="#E8B594" strokeWidth="0.75" strokeDasharray="1.5 2"
        />
        <path d="M16 3 L27 18 L5 18 Z" fill="url(#bkz-peak)" />
        <path
          d="M13 9 L13 17 M13 9 L16 9 Q18 9 18 11 Q18 12.5 16.5 13 Q18.5 13.5 18.5 15 Q18.5 17 16 17 L13 17"
          stroke="#FFFBF0"
          strokeWidth="1.4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        />
      </svg>
      {withWordmark && (
        <span
          style={{
            fontFamily: "'Lobster', 'Righteous', cursive",
            fontWeight: 400,
            fontSize: Math.round(size * 0.78),
            letterSpacing: '0.01em',
            color: 'var(--fg-strong)',
          }}
        >
          bankiz
        </span>
      )}
    </span>
  );
}
