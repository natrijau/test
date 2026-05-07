import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { allCards, allTags, getDueCards, getNewCards } from '../db/queries';
import { getSettings, db, type Card } from '../db/schema';
import { IconFlame, IconPlay, IconSparkle } from '../components/Icons';
import { SunSticker, FlowerSticker, PeaceSticker, SpiralSticker } from '../components/Decorations';

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function dayLabelShort(date: Date): string {
  return ['D', 'L', 'M', 'M', 'J', 'V', 'S'][date.getDay()];
}

function frenchGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Bonne nuit.';
  if (h < 12) return 'Bonjour.';
  if (h < 18) return 'Bon après-midi.';
  return 'Bonsoir.';
}

interface WeekBar {
  date: Date;
  count: number;
  isToday: boolean;
}

export function TodayView() {
  const { setView, setStudyMode, refreshToken, bumpRefresh: _bump, setTagExpr } = useStore();
  const [dueToday, setDueToday] = useState<Card[]>([]);
  const [newAvail, setNewAvail] = useState<Card[]>([]);
  const [sessionSize, setSessionSize] = useState(0);
  const [totalCards, setTotalCards] = useState(0);
  const [week, setWeek] = useState<WeekBar[]>([]);
  const [streak, setStreak] = useState(0);
  const [topTags, setTopTags] = useState<{ name: string; count: number }[]>([]);

  useEffect(() => {
    (async () => {
      const settings = await getSettings();
      const due = await getDueCards(null);
      const fresh = await getNewCards(null, settings.newPerDay);
      setDueToday(due);
      setNewAvail(fresh);
      setSessionSize(due.length + fresh.length);

      const all = await allCards();
      setTotalCards(all.length);

      // Top tags
      const tags = await allTags();
      const counts = new Map<string, number>();
      for (const c of all) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      const top = tags
        .map((t) => ({ name: t, count: counts.get(t) ?? 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);
      setTopTags(top);

      // Review activity (7 last days)
      const reviews = await db.reviews.toArray();
      const byDay = new Map<string, number>();
      for (const r of reviews) {
        const k = dayKey(r.ts);
        byDay.set(k, (byDay.get(k) ?? 0) + 1);
      }
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const bars: WeekBar[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today.getTime() - i * DAY_MS);
        const k = dayKey(d.getTime());
        bars.push({ date: d, count: byDay.get(k) ?? 0, isToday: i === 0 });
      }
      setWeek(bars);

      // Streak: consecutive days ending today with >= 1 review
      let s = 0;
      for (let i = 0; ; i++) {
        const d = new Date(today.getTime() - i * DAY_MS);
        const k = dayKey(d.getTime());
        if ((byDay.get(k) ?? 0) > 0) s++;
        else break;
        if (i > 365) break;
      }
      setStreak(s);
    })();
  }, [refreshToken]);

  const maxBar = Math.max(1, ...week.map((b) => b.count));

  const doneToday = week.length > 0 ? week[week.length - 1].count : 0;
  const progressPct = sessionSize === 0 ? 100 : Math.min(100, Math.round((doneToday / (doneToday + sessionSize)) * 100));

  const headline = useMemo(() => {
    if (totalCards === 0) return { kind: 'empty' as const };
    if (sessionSize === 0) return { kind: 'done' as const };
    return { kind: 'work' as const, count: sessionSize };
  }, [sessionSize, totalCards]);

  const startStudy = () => { setStudyMode('due'); setView('study'); };
  const startFreeStudy = () => { setStudyMode('free'); setView('study'); };
  const openTag = (t: string) => {
    setTagExpr(`#${t}`, { t: 'tag', name: t });
    setView('browse');
  };

  if (headline.kind === 'empty') {
    return (
      <div className="today">
        <div className="hero">
          <div className="greeting">{frenchGreeting()}</div>
          <div className="headline">
            Aucune carte pour l'instant.
          </div>
          <p className="muted" style={{ maxWidth: 440 }}>
            Crée ta première carte dans l'<b>Atelier</b>, ou importe un export Markdown existant.
          </p>
          <div className="hero-cta" style={{ marginTop: 12 }}>
            <button className="primary" onClick={() => setView('browse')}>
              <IconSparkle size={16} /> Créer une carte
            </button>
            <button onClick={() => setView('browse')}>Importer</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="today">
      <div className="hero">
        <SpiralSticker className="hero-spiral" size={220} />
        <SunSticker className="hero-sun" size={120} />
        <FlowerSticker className="hero-flower" size={56} />
        <PeaceSticker className="hero-peace" size={42} />
        <div className="greeting">{frenchGreeting()}</div>
        {streak > 1 && (
          <div className="streak" title={`${streak} jours consécutifs avec au moins une révision`}>
            <IconFlame size={12} /> {streak} j de suite
          </div>
        )}
        <div className="headline">
          {headline.kind === 'done' ? (
            <>Rien à réviser aujourd'hui. Bien joué.</>
          ) : (
            <>
              <span className="count">{headline.count}</span> carte{headline.count > 1 ? 's' : ''} à
              réviser aujourd'hui.
            </>
          )}
        </div>
        {headline.kind === 'work' && (
          <div className="progress-bar" aria-label={`Progression du jour : ${progressPct}%`}>
            <div className="fill" style={{ width: `${progressPct}%` }} />
          </div>
        )}
        <div className="hero-cta">
          {headline.kind === 'work' ? (
            <>
              <button className="primary" onClick={startStudy}>
                <IconPlay size={14} /> Entrainement quotidien
              </button>
              <span className="muted" style={{ alignSelf: 'center', fontSize: 13 }}>
                {dueToday.length} due{dueToday.length > 1 ? 's' : ''} · {newAvail.length} nouvelle
                {newAvail.length > 1 ? 's' : ''}
              </span>
            </>
          ) : (
            <>
              <button onClick={startFreeStudy}>S'entraîner librement</button>
              <button className="ghost" onClick={() => setView('browse')}>
                Parcourir la bibliothèque
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid2">
        <div className="card-panel">
          <h3>Cette semaine</h3>
          <div className="week">
            {week.map((b, i) => (
              <div
                key={i}
                className={`bar ${b.isToday ? 'today-bar' : ''}`}
                style={{ height: `${(b.count / maxBar) * 100}%` }}
                title={`${b.count} révision${b.count > 1 ? 's' : ''}`}
              />
            ))}
          </div>
          <div className="week-labels">
            {week.map((b, i) => (
              <span key={i}>{dayLabelShort(b.date)}</span>
            ))}
          </div>
        </div>

        <div className="card-panel">
          <h3>Tags actifs</h3>
          <div className="tag-cloud">
            {topTags.length === 0 && <span className="muted" style={{ fontSize: 13 }}>Aucun tag.</span>}
            {topTags.map((t) => (
              <span key={t.name} className="chip" onClick={() => openTag(t.name)}>
                #{t.name} <span className="muted" style={{ marginLeft: 4 }}>{t.count}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
