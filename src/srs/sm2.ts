import type { Card } from '../db/schema';

export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SrsUpdate {
  easeFactor: number;
  interval: number;
  repetitions: number;
  dueDate: number;
  lapses: number;
}

/**
 * SM-2 algorithm (SuperMemo 2) fidèle à la formule originale.
 * q < 3 : échec — répétitions reset, intervalle = 1 jour, lapse +1.
 * q >= 3 : succès — progression normale d'intervalle.
 */
export function sm2(card: Card, q: Quality, now = Date.now()): SrsUpdate {
  let { easeFactor, interval, repetitions, lapses } = card;

  if (q < 3) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
  } else {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
  }

  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  easeFactor = Math.max(1.3, easeFactor + delta);

  const dueDate = now + interval * DAY_MS;
  return { easeFactor, interval, repetitions, lapses, dueDate };
}

export function applySm2(card: Card, q: Quality, now = Date.now()): Card {
  return { ...card, ...sm2(card, q, now), updatedAt: now };
}
