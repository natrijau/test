import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { allCards } from '../db/queries';
import { db, type Card } from '../db/schema';
import { listAllDecks, type Deck } from '../decks/queries';
import {
  computeAchievements,
  computeGlobalStreak,
  computeLevel,
  dayKey,
  masteredCount,
} from '../gamification';
import { IconFlame, IconSparkle } from '../components/Icons';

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
  const { refreshToken, setView, setStudyDeck, setStudyMode, triggerMobileReview } = useStore();
  const [cards, setCards] = useState<Card[]>([]);
  const [reviewsByDay, setReviewsByDay] = useState<Map<string, number>>(new Map());
  const [totalReviews, setTotalReviews] = useState(0);
  const [successRate, setSuccessRate] = useState<number | null>(null);
  const [streak, setStreak] = useState({ current: 0, longest: 0, daysActive: 0 });
  const [decks, setDecks] = useState<Deck[]>([]);

  useEffect(() => {
    (async () => {
      const [c, rs, allDecks] = await Promise.all([
        allCards(),
        db.reviews.toArray(),
        listAllDecks(),
      ]);
      setCards(c);
      setDecks(allDecks);
      const by = new Map<string, number>();
      let ok = 0;
      for (const r of rs) {
        const k = dayKey(r.ts);
        by.set(k, (by.get(k) ?? 0) + 1);
        if (r.quality >= 3) ok++;
      }
      setReviewsByDay(by);
      setTotalReviews(rs.length);
      setSuccessRate(rs.length === 0 ? null : ok / rs.length);
      setStreak(computeGlobalStreak(rs));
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
    const overdue = cards.filter((c) => c.repetitions > 0 && c.dueDate < today.getTime()).length;
    return { days, overdue };
  }, [cards]);

  const heatmap = useMemo(() => {
    // 12 weeks (84 days) ending today, columns of 7
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const weeks = 12;
    const cells: { date: Date; count: number }[] = [];
    for (let i = weeks * 7 - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * DAY_MS);
      const k = dayKey(d.getTime());
      cells.push({ date: d, count: reviewsByDay.get(k) ?? 0 });
    }
    return cells;
  }, [reviewsByDay]);
  const heatMax = Math.max(1, ...heatmap.map((c) => c.count));

  const topStreakDecks = useMemo(
    () => [...decks].sort((a, b) => b.streak - a.streak).filter((d) => d.streak > 0).slice(0, 5),
    [decks],
  );

  const totalCards = cards.length;
  const mastered = masteredCount(cards);
  const lvl = computeLevel(totalReviews);
  const achievements = computeAchievements({
    totalReviews,
    totalCards,
    mastered,
    streakCurrent: streak.current,
    streakLongest: streak.longest,
    successPct: successRate === null ? 0 : successRate * 100,
  });
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const maxUpcoming = Math.max(1, ...upcoming.days.map((d) => d.count));

  const playDeck = (deck: Deck) => {
    const hasDue = deck.dueCount > 0 || deck.newCount > 0;
    setStudyDeck(deck.id, deck.cards.map((c) => c.id));
    setStudyMode(hasDue ? 'due' : 'free');
    useStore.getState().setTagExpr('', null);
    triggerMobileReview();
    setView('study');
  };

  return (
    <div className="stats stats-gamif">
      <header className="stats-hero">
        <div className="stats-hero-left">
          <div className="lvl-hex big"><span>{lvl.level}</span></div>
          <div>
            <div className="hero-eyebrow">Niveau actuel</div>
            <h1 className="hero-title">Niveau {lvl.level}</h1>
            <div className="hero-xp">XP {lvl.xpTotal} <span className="muted">/ {lvl.level * lvl.xpForLevel}</span></div>
            <div className="hero-bar"><i style={{ width: `${lvl.pct * 100}%` }} /></div>
            <div className="hero-next muted">{lvl.xpToNext} XP avant niveau {lvl.level + 1}</div>
          </div>
        </div>
        <div className="stats-hero-right">
          <div className="hero-kpi">
            <span className="hk-icon" style={{ background: 'rgba(232, 74, 142, 0.15)', color: 'var(--q-again)' }}>
              <IconFlame size={18} />
            </span>
            <div>
              <div className="hk-num">{streak.current}<span className="hk-unit">j</span></div>
              <div className="hk-lbl">série en cours</div>
            </div>
          </div>
          <div className="hero-kpi">
            <span className="hk-icon" style={{ background: 'rgba(255, 179, 71, 0.18)', color: 'var(--sun)' }}>🏆</span>
            <div>
              <div className="hk-num">{streak.longest}<span className="hk-unit">j</span></div>
              <div className="hk-lbl">record</div>
            </div>
          </div>
          <div className="hero-kpi">
            <span className="hk-icon" style={{ background: 'rgba(63, 224, 200, 0.18)', color: 'var(--glacier)' }}>💎</span>
            <div>
              <div className="hk-num">{mastered}</div>
              <div className="hk-lbl">cartes maîtrisées</div>
            </div>
          </div>
          <div className="hero-kpi">
            <span className="hk-icon" style={{ background: 'rgba(139, 92, 246, 0.18)', color: 'var(--plum)' }}>
              <IconSparkle size={16} />
            </span>
            <div>
              <div className="hk-num">{successRate === null ? '—' : `${Math.round(successRate * 100)}%`}</div>
              <div className="hk-lbl">taux de succès</div>
            </div>
          </div>
        </div>
      </header>

      <section className="panel achievements-panel">
        <header className="panel-h">
          <h3>Succès <span className="muted">({unlockedCount}/{achievements.length})</span></h3>
        </header>
        <div className="achievements">
          {achievements.map((a) => {
            const pct = Math.min(100, Math.round((a.progress / a.threshold) * 100));
            return (
              <div
                key={a.id}
                className={'ach-card' + (a.unlocked ? ' on' : '')}
                style={{ ['--c' as any]: a.color }}
                title={`${a.label} — ${a.description}`}
              >
                <div className="ach-emoji">{a.icon}</div>
                <div className="ach-body">
                  <div className="ach-label">{a.label}</div>
                  <div className="ach-desc muted">{a.description}</div>
                  {!a.unlocked && (
                    <div className="ach-progress">
                      <div className="ach-bar"><i style={{ width: `${pct}%` }} /></div>
                      <span className="ach-pct">{a.progress}/{a.threshold}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid">
        <div className="kpi">
          <div className="label">Cartes au total</div>
          <div className="value">{totalCards}</div>
          <div className="sub">{mastered} maîtrisées · {maturityCounts.new} nouvelles</div>
        </div>
        <div className="kpi">
          <div className="label">Révisions effectuées</div>
          <div className="value">{totalReviews}</div>
          <div className="sub">{streak.daysActive} jour{streak.daysActive > 1 ? 's' : ''} d'activité</div>
        </div>
        <div className="kpi">
          <div className="label">Taux de succès</div>
          <div className="value">{successRate === null ? '—' : `${Math.round(successRate * 100)} %`}</div>
          <div className="sub">part rappelée (≥ Difficile)</div>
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
        <h3>Activité — 12 dernières semaines</h3>
        {totalReviews === 0 ? (
          <p className="muted">Aucune révision pour l'instant.</p>
        ) : (
          <div className="heatmap">
            {Array.from({ length: 12 }).map((_, w) => (
              <div key={w} className="hm-col">
                {Array.from({ length: 7 }).map((_, d) => {
                  const cell = heatmap[w * 7 + d];
                  const intensity = cell.count === 0 ? 0 : Math.max(0.18, cell.count / heatMax);
                  return (
                    <span
                      key={d}
                      className="hm-cell"
                      style={{
                        background: cell.count === 0
                          ? 'var(--bg-alt)'
                          : `color-mix(in srgb, var(--aurora) ${intensity * 100}%, var(--bg-alt))`,
                      }}
                      title={`${cell.date.toISOString().slice(0, 10)} — ${cell.count} rev.`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3>Répartition par maturité</h3>
        {totalCards === 0 ? (
          <p className="muted">Aucune carte pour l'instant.</p>
        ) : (
          <>
            <div className="maturity-bar">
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

      {topStreakDecks.length > 0 && (
        <div className="panel">
          <h3>Decks champions <span className="muted">— les plus longues séries</span></h3>
          <ul className="champ-list">
            {topStreakDecks.map((d, i) => (
              <li key={d.id} className="champ-row" onClick={() => playDeck(d)} role="button" tabIndex={0}>
                <span className="champ-rank" style={{ color: d.color }}>#{i + 1}</span>
                <span
                  className="champ-glyph"
                  style={{
                    background: `color-mix(in srgb, ${d.color} 18%, var(--panel))`,
                    color: d.color,
                  }}
                >
                  {d.icon || (d.kind === 'auto' ? '#' : d.name.charAt(0).toUpperCase())}
                </span>
                <div className="champ-body">
                  <div className="champ-name">{d.kind === 'auto' ? `#${d.name}` : d.name}</div>
                  <div className="champ-meta">{d.cards.length} cartes · {d.masteryPct}% maîtrisé</div>
                </div>
                <span className="champ-streak"><IconFlame size={12} /> {d.streak} j</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
