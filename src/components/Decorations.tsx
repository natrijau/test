/**
 * Stickers décoratifs — formes abstraites uniquement (pas de référence
 * culturelle). Toutes les pièces sont géométriques : disques, anneaux,
 * blobs organiques, arcs concentriques. Elles partagent la même API
 * pour simplifier les substitutions dans les vues.
 *
 * Tous les éléments sont `aria-hidden`.
 */

import type { CSSProperties } from 'react';

interface SVGProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** Disque solaire — anneaux concentriques en dégradé chaud, sans visage. */
export function SunSticker({ size = 80, className, style }: SVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="abs-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FFE5A0" />
          <stop offset="60%" stopColor="#FFB347" />
          <stop offset="100%" stopColor="#E84A8E" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="34" fill="url(#abs-sun)" />
      <circle cx="40" cy="40" r="26" fill="none" stroke="#FFFBF0" strokeWidth="1.5" opacity="0.55" />
      <circle cx="40" cy="40" r="18" fill="none" stroke="#FFFBF0" strokeWidth="1.2" opacity="0.7" />
      <circle cx="40" cy="40" r="10" fill="#FFFBF0" opacity="0.85" />
    </svg>
  );
}

/** Blob organique — forme libre en dégradé, animation laissée au CSS. */
export function FlowerSticker({ size = 56, className, style }: SVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="abs-blob" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFB347" />
          <stop offset="100%" stopColor="#E84A8E" />
        </linearGradient>
      </defs>
      <path
        d="M 32 6 C 48 6 58 18 58 30 C 58 44 48 56 34 58 C 18 60 8 50 6 36 C 4 20 16 6 32 6 Z"
        fill="url(#abs-blob)"
        opacity="0.92"
      />
      <circle cx="40" cy="24" r="6" fill="#FFFBF0" opacity="0.45" />
    </svg>
  );
}

/** Anneau bicolore — pur disque évidé en dégradé teal→violet. */
export function PeaceSticker({ size = 56, className, style }: SVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="abs-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3FE0C8" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="url(#abs-ring)" />
      <circle cx="32" cy="32" r="14" fill="#FFFBF0" />
      <circle cx="32" cy="32" r="6" fill="url(#abs-ring)" opacity="0.85" />
    </svg>
  );
}

/** Onde concentrique — empilement d'anneaux fins, sans centre "vinyle". */
export function VinylSticker({ size = 64, className, style }: SVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="abs-rings" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E84A8E" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#3FE0C8" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#abs-rings)" strokeWidth="2">
        <circle cx="32" cy="32" r="28" opacity="0.30" />
        <circle cx="32" cy="32" r="22" opacity="0.50" />
        <circle cx="32" cy="32" r="16" opacity="0.70" />
        <circle cx="32" cy="32" r="10" opacity="0.90" />
      </g>
      <circle cx="32" cy="32" r="4" fill="url(#abs-rings)" />
    </svg>
  );
}

/** Spirale géométrique — courbe pure. */
export function SpiralSticker({ size = 80, className, style }: SVGProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <g transform="translate(40 40)" fill="none" strokeWidth="3" strokeLinecap="round">
        <path
          d="M0 0 m -2 0 a 2 2 0 1 1 4 0 a 4 4 0 1 1 -8 0 a 6 6 0 1 1 12 0 a 8 8 0 1 1 -16 0 a 10 10 0 1 1 20 0 a 12 12 0 1 1 -24 0 a 14 14 0 1 1 28 0 a 16 16 0 1 1 -32 0 a 18 18 0 1 1 36 0"
          stroke="currentColor"
        />
      </g>
    </svg>
  );
}
