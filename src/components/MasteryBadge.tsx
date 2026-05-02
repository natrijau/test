import type { Card } from '../db/schema';
import { MarkdownRenderer } from '../markdown/Renderer';

function fmtDue(dueMs: number): string {
  const diff = dueMs - Date.now();
  const days = Math.round(diff / (24 * 60 * 60 * 1000));
  if (days < 0) return `en retard (${-days}j)`;
  if (days === 0) return `aujourd'hui`;
  if (days === 1) return `demain`;
  return `dans ${days}j`;
}

function level(reps: number, lapses: number): string {
  if (reps === 0) return 'nouvelle';
  if (lapses > 2) return 'fragile';
  if (reps >= 8) return 'maîtrisée';
  if (reps >= 4) return 'consolidée';
  return 'en apprentissage';
}

export function MasteryBadge({ card }: { card: Card }) {
  const lvl = level(card.repetitions, card.lapses);
  const md =
    `**État :** _${lvl}_ · ` +
    `intervalle **${card.interval}j** · ` +
    `facilité **${card.easeFactor.toFixed(2)}** · ` +
    `révisions **${card.repetitions}** · ` +
    `échéance **${fmtDue(card.dueDate)}**`;
  return (
    <div className="mastery-badge">
      <MarkdownRenderer source={md} />
    </div>
  );
}
