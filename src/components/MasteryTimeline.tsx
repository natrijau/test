import type { Card } from '../db/schema';

interface Props {
  card: Card;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function fmtInterval(days: number): string {
  if (days < 1) return '< 1 j';
  if (days === 1) return '1 j';
  if (days < 30) return `${days} j`;
  if (days < 365) return `${Math.round(days / 30)} mois`;
  return `${(days / 365).toFixed(1)} ans`;
}

function levelLabel(reps: number, lapses: number): string {
  if (reps === 0) return 'nouvelle';
  if (lapses > 2) return 'fragile';
  if (reps >= 8) return 'maîtrisée';
  if (reps >= 4) return 'consolidée';
  return 'en apprentissage';
}

/**
 * Timeline : dernière révision → maintenant → prochaine échéance.
 * L'utilisateur voit littéralement où il en est dans la courbe d'Ebbinghaus.
 */
export function MasteryTimeline({ card }: Props) {
  const now = Date.now();
  const last = card.repetitions > 0 && card.interval > 0
    ? card.dueDate - card.interval * DAY_MS
    : card.createdAt;
  const total = Math.max(1, card.dueDate - last);
  const progressed = Math.min(1, Math.max(0, (now - last) / total));

  const daysUntilDue = Math.round((card.dueDate - now) / DAY_MS);
  const dueText =
    daysUntilDue < 0 ? `en retard de ${-daysUntilDue} j` :
    daysUntilDue === 0 ? `due aujourd'hui` :
    daysUntilDue === 1 ? `due demain` :
    `due dans ${daysUntilDue} j`;

  const level = levelLabel(card.repetitions, card.lapses);

  return (
    <div className="mastery-timeline" aria-label="Chronologie de la mémorisation">
      <div className="summary">
        <span><b>État</b> : {level}</span>
        <span><b>Intervalle</b> : {fmtInterval(card.interval)}</span>
        <span><b>Facilité</b> : {card.easeFactor.toFixed(2)}</span>
        <span><b>Révisions</b> : {card.repetitions}</span>
      </div>
      <div className="track" role="presentation">
        <div className="fill" style={{ width: `${progressed * 100}%` }} />
        <div className="marker past" style={{ left: `0%` }} aria-hidden="true" />
        <div className="marker" style={{ left: `${progressed * 100}%` }} aria-hidden="true" />
      </div>
      <div className="labels">
        <span>{card.repetitions > 0 ? 'dernière révision' : 'créée'}</span>
        <span><b>{dueText}</b></span>
      </div>
    </div>
  );
}
