import { useEffect } from 'react';
import { RATING_BUTTONS } from '../srs/rating';
import type { Quality } from '../srs/sm2';
import { sm2 } from '../srs/sm2';
import type { Card } from '../db/schema';

interface Props {
  card: Card;
  onRate: (q: Quality) => void;
}

function fmtInterval(days: number): string {
  if (days < 1) return '< 1 j';
  if (days === 1) return '1 j';
  if (days < 30) return `${days} j`;
  if (days < 365) return `${Math.round(days / 30)} mois`;
  return `${(days / 365).toFixed(1)} ans`;
}

function previewInterval(card: Card, q: Quality): string {
  const u = sm2(card, q);
  return fmtInterval(u.interval);
}

export function RatingButtons({ card, onRate }: Props) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const btn = RATING_BUTTONS.find((b) => b.shortcut === e.key);
      if (btn) { e.preventDefault(); onRate(btn.quality); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onRate]);

  return (
    <div className="rating-buttons" role="group" aria-label="Évaluer la mémorisation">
      {RATING_BUTTONS.map((b) => (
        <button
          key={b.key}
          className={`q-${b.key}`}
          onClick={() => onRate(b.quality)}
          aria-label={`${b.label} — prochaine révision dans ${previewInterval(card, b.quality)}, raccourci ${b.shortcut}`}
        >
          <div className="top">
            <span className="label">{b.label}</span>
            <span className="kbd" aria-hidden="true">{b.shortcut}</span>
          </div>
          <span className="interval">
            → <b>{previewInterval(card, b.quality)}</b>
          </span>
        </button>
      ))}
    </div>
  );
}
