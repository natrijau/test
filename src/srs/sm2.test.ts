import { describe, it, expect } from 'vitest';
import { sm2 } from './sm2';
import { newCard } from '../db/schema';

describe('SM-2', () => {
  it('première réussite Good → intervalle 1j', () => {
    const c = newCard({ tags: ['x'] });
    const u = sm2(c, 4);
    expect(u.interval).toBe(1);
    expect(u.repetitions).toBe(1);
  });

  it('deuxième réussite → intervalle 6j', () => {
    const c = newCard({ tags: ['x'], repetitions: 1, interval: 1 });
    const u = sm2(c, 4);
    expect(u.interval).toBe(6);
    expect(u.repetitions).toBe(2);
  });

  it('échec (Again) reset les répétitions et incrémente lapses', () => {
    const c = newCard({ tags: ['x'], repetitions: 3, interval: 15, lapses: 0 });
    const u = sm2(c, 1);
    expect(u.repetitions).toBe(0);
    expect(u.interval).toBe(1);
    expect(u.lapses).toBe(1);
  });

  it('easeFactor borné à 1.3', () => {
    const c = newCard({ tags: ['x'], easeFactor: 1.3 });
    const u = sm2(c, 0);
    expect(u.easeFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('Easy (q=5) augmente easeFactor', () => {
    const c = newCard({ tags: ['x'], easeFactor: 2.5 });
    const u = sm2(c, 5);
    expect(u.easeFactor).toBeGreaterThan(2.5);
  });
});
