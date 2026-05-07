import type { Card, ReviewLog } from './db/schema';

const DAY_MS = 24 * 60 * 60 * 1000;

export function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export interface LevelInfo {
  level: number;
  xpTotal: number;
  xpInLevel: number;
  xpForLevel: number;
  xpToNext: number;
  pct: number;
}

export function computeLevel(totalReviews: number): LevelInfo {
  const level = Math.max(1, Math.floor(totalReviews / 100) + 1);
  const xpInLevel = totalReviews % 100;
  const xpForLevel = 100;
  return {
    level,
    xpTotal: totalReviews,
    xpInLevel,
    xpForLevel,
    xpToNext: xpForLevel - xpInLevel,
    pct: xpInLevel / xpForLevel,
  };
}

export interface StreakInfo {
  current: number;
  longest: number;
  daysActive: number;
}

export function computeGlobalStreak(reviews: ReviewLog[]): StreakInfo {
  const days = new Set<string>();
  for (const r of reviews) days.add(dayKey(r.ts));
  if (days.size === 0) return { current: 0, longest: 0, daysActive: 0 };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  let current = 0;
  for (let i = 0; i < 365; i++) {
    const k = dayKey(today.getTime() - i * DAY_MS);
    if (days.has(k)) current++; else break;
  }

  // Longest streak across all history
  const sorted = [...days].sort();
  let longest = 0, run = 0, prev: string | null = null;
  for (const k of sorted) {
    if (prev) {
      const prevDate = new Date(prev).getTime();
      const curDate = new Date(k).getTime();
      if (curDate - prevDate === DAY_MS) run++;
      else run = 1;
    } else run = 1;
    if (run > longest) longest = run;
    prev = k;
  }
  return { current, longest, daysActive: days.size };
}

export function masteredCount(cards: Card[]): number {
  return cards.filter((c) => c.repetitions >= 8).length;
}

export interface Achievement {
  id: string;
  label: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number;
  threshold: number;
  color: string;
}

export function computeAchievements(args: {
  totalReviews: number;
  totalCards: number;
  mastered: number;
  streakCurrent: number;
  streakLongest: number;
  successPct: number;
}): Achievement[] {
  const { totalReviews, totalCards, mastered, streakCurrent, streakLongest, successPct } = args;
  const list: Achievement[] = [
    { id: 'first', label: 'Premier pas', description: '1 révision', icon: '✨', threshold: 1, progress: totalReviews, unlocked: totalReviews >= 1, color: '#FFB347' },
    { id: 'centenaire', label: 'Centenaire', description: '100 révisions', icon: '💯', threshold: 100, progress: totalReviews, unlocked: totalReviews >= 100, color: '#E84A8E' },
    { id: 'mille', label: 'Millénaire', description: '1 000 révisions', icon: '🏆', threshold: 1000, progress: totalReviews, unlocked: totalReviews >= 1000, color: '#FFD700' },
    { id: 'reg7', label: 'Régulier', description: '7 jours d’affilée', icon: '🔥', threshold: 7, progress: streakLongest, unlocked: streakLongest >= 7, color: '#FF6B6B' },
    { id: 'marathon', label: 'Marathon', description: '30 jours d’affilée', icon: '⚡', threshold: 30, progress: streakLongest, unlocked: streakLongest >= 30, color: '#8B5CF6' },
    { id: 'sage10', label: 'Étincelle', description: '10 cartes maîtrisées', icon: '💫', threshold: 10, progress: mastered, unlocked: mastered >= 10, color: '#3FE0C8' },
    { id: 'sage50', label: 'Sage', description: '50 cartes maîtrisées', icon: '🧠', threshold: 50, progress: mastered, unlocked: mastered >= 50, color: '#6BB7FF' },
    { id: 'col100', label: 'Collectionneur', description: '100 cartes', icon: '📚', threshold: 100, progress: totalCards, unlocked: totalCards >= 100, color: '#9D6FFF' },
    { id: 'sniper', label: 'Tireur d’élite', description: '90% de réussite', icon: '🎯', threshold: 90, progress: Math.round(successPct), unlocked: successPct >= 90 && totalReviews >= 50, color: '#3FE0C8' },
  ];
  return list;
}

export function dailyChallenge(args: {
  dueCount: number;
  newAvail: number;
  doneToday: number;
}) {
  const target = args.dueCount + args.newAvail;
  const total = target + args.doneToday;
  const dots = 4;
  const filled = total === 0 ? 0 : Math.min(dots, Math.round((args.doneToday / total) * dots));
  return { target, total, dots, filled };
}
