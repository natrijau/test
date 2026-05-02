import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { allCards } from '../db/queries';
import { db, type Card } from '../db/schema';

const DAY_MS = 24 * 60 * 60 * 1000;

type Maturity = 'new' | 'learn' | 'young' | 'mature' | 'lapsed';

function maturity(card: Card): Maturity {
  if (card.repetitions === 0) return 'new';
  if (card.lapses > 2) return 'lapsed';
  if (card.repetitions >= 8) return 'mature';
  if (card.repetitions >= 4) return 'young';
  return 'learn';
}

const MATURITY_LABELS: Record<Maturity, string> = {
  new: 'nouvelles',
  learn: 'en apprentissage',
  young: 'consolidées',
  mature: 'maîtrisées',
  lapsed: 'fragiles',
};

export function StatsView() {
  const { refreshToken } = useStore();
  const [cards, setCards] = useState<Card[]>([]);
  const [reviewsByDay, setReviewsByDay] = useState<Map<string, number>>(new Map());
  const [totalReviews, setTotalReviews] = useState(0);
  const [successRate, setSuccessRate] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      setCards(await allCards());
      const rs = await db.reviews.toArray();
      const by = new Map<string, number>();
      let ok = 0;
      for (const r of rs) {
        const k = new Date(r.ts).toISOString().slice(0, 10);
        by.set(k, (by.get(k) ?? 0) + 1);
        if (r.quality >= 3) ok++;
      }
      setReviewsByDay(by);
      setTotalReviews(rs.length);
      setSuccessRate(rs.length === 0 ? null : ok / rs.length);
    })();
  }, [refreshToken]);

  const maturityCounts = useMemo(() => {
    const c: Record<Maturity, number> = { new: 0, learn: 0, young: 0, mature: 0, lapsed: 0 };
    for (const card of cards) c[maturity(card)]++;
    return c;
  }, [cards]);

  const upcoming = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days: { date: Date; count: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today.getTime() + i * DAY_MS);
      const next = d.getTime() + DAY_MS;
      const count = cards.filter((c) => c.dueDate >= d.getTime() && c.dueDate < next).length;
      days.push({ date: d, count });
    }
    // Add overdue
    const overdue = cards.filter((c) => c.repetitions > 0 && c.dueDate < today.getTime()).length;
    return { days, overdue };
  }, [cards]);

  const tagBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards) for (const t of c.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [cards]);

  const maxUpcoming = Math.max(1, ...upcoming.days.map((d) => d.count));
  const maxTag = Math.max(1, ...tagBreakdown.map((t) => t.count));
  const totalCards = cards.length;

  return (
    <div className="stats">
      <h1 style={{ marginBottom: 20 }}>Statistiques</h1>

      <div className="grid">
        <div className="kpi">
          <div className="label">Cartes au total</div>
          <div className="value">{totalCards}</div>
          <div className="sub">
            {maturityCounts.mature + maturityCounts.young} ancrées, {maturityCounts.new} nouvelles
          </div>
        </div>
        <div className="kpi">
          <div className="label">Révisions effectuées</div>
          <div className="value">{totalReviews}</div>
          <div className="sub">
            {reviewsByDay.size} jour{reviewsByDay.size > 1 ? 's' : ''} d'activité
          </div>
        </div>
        <div className="kpi">
          <div className="label">Taux de succès</div>
          <div className="value">
            {successRate === null ? '—' : `${Math.round(successRate * 100)} %`}
          </div>
          <div className="sub">part des révisions rappelées (≥ Difficile)</div>
        </div>
        <div className="kpi">
          <div className="label">En retard</div>
          <div className="value" style={{ color: upcoming.overdue > 0 ? 'var(--q-again)' : undefined }}>
            {upcoming.overdue}
          </div>
          <div className="sub">carte{upcoming.overdue > 1 ? 's' : ''} dont l'échéance est passée</div>
        </div>
      </div>

      <div className="panel">
        <h3>Répartition par maturité</h3>
        {totalCards === 0 ? (
          <p className="muted">Aucune carte pour l'instant.</p>
        ) : (
          <>
            <div className="maturity-bar" aria-label="Répartition des cartes par niveau de maîtrise">
              {(['new', 'learn', 'young', 'mature', 'lapsed'] as Maturity[]).map((k) => {
                const n = maturityCounts[k];
                if (n === 0) return null;
                return (
                  <div key={k} className={`seg seg-${k}`} style={{ flex: n }} title={`${n} ${MATURITY_LABELS[k]}`}>
                    {n / totalCards > 0.08 ? n : ''}
                  </div>
                );
              })}
            </div>
            <div className="legend">
              {(['new', 'learn', 'young', 'mature', 'lapsed'] as Maturity[]).map((k) => (
                <span key={k}>
                  <span className={`dot maturity-${k}`} />
                  {MATURITY_LABELS[k]} · {maturityCounts[k]}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <h3>Charge des 7 prochains jours</h3>
        {totalCards === 0 ? (
          <p className="muted">Aucune carte à planifier.</p>
        ) : (
          <div className="upcoming">
            {upcoming.days.map((d, i) => (
              <div key={i} className="col">
                <div
                  className={`bar ${d.count === 0 ? 'zero' : ''}`}
                  style={{ height: `${(d.count / maxUpcoming) * 100}%` }}
                />
                <span className="n">{d.count}</span>
                <span className="day">
                  {i === 0 ? "auj." : ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'][d.date.getDay()]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3>Top tags</h3>
        {tagBreakdown.length === 0 ? (
          <p className="muted">Aucun tag pour l'instant.</p>
        ) : (
          <div className="tag-breakdown">
            {tagBreakdown.map((t) => (
              <div key={t.name} className="row">
                <span className="name">#{t.name}</span>
                <div className="barwrap">
                  <div className="bar" style={{ width: `${(t.count / maxTag) * 100}%` }} />
                </div>
                <span className="count">{t.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
