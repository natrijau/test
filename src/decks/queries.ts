import { db, type Card, type CustomDeck, type ReviewLog } from '../db/schema';
import { allCards } from '../db/queries';

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function computeStreak(cardIds: Set<string>, reviews: ReviewLog[]): number {
  const days = new Set<string>();
  for (const r of reviews) {
    if (cardIds.has(r.cardId)) days.add(dayKey(r.ts));
  }
  if (days.size === 0) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const k = dayKey(today.getTime() - i * DAY_MS);
    if (days.has(k)) streak++;
    else break;
  }
  return streak;
}

export type DeckKind = 'auto' | 'custom';

export interface Deck {
  id: string;
  kind: DeckKind;
  name: string;
  tags: string[];
  color?: string;
  icon?: string;
  cards: Card[];
  dueCount: number;
  newCount: number;
  masteryPct: number;
  streak: number;
  lastStudiedAt?: number;
  forkOf?: string;
}

const AURORA_COLORS = ['#E84A8E', '#3FE0C8', '#8B5CF6', '#FFB347', '#5BB4FF', '#F06AC8'];

export function deckColorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AURORA_COLORS[h % AURORA_COLORS.length];
}

function masteryFor(c: Card): number {
  if (c.lapses > 2) return 0.25;
  if (c.repetitions === 0) return 0;
  if (c.repetitions >= 8) return 1;
  if (c.repetitions >= 4) return 0.7;
  return 0.4;
}

function summarize(cards: Card[], now = Date.now()) {
  let due = 0, fresh = 0, m = 0;
  for (const c of cards) {
    if (c.repetitions === 0) fresh++;
    else if (c.dueDate <= now) due++;
    m += masteryFor(c);
  }
  const masteryPct = cards.length === 0 ? 0 : Math.round((m / cards.length) * 100);
  return { dueCount: due, newCount: fresh, masteryPct };
}

export async function listAutoDecks(): Promise<Deck[]> {
  const [cards, reviews] = await Promise.all([allCards(), db.reviews.toArray()]);
  return buildAutoDecks(cards, reviews);
}

function buildAutoDecks(cards: Card[], reviews: ReviewLog[]): Deck[] {
  const byTag = new Map<string, Card[]>();
  for (const c of cards) {
    for (const t of c.tags) {
      const arr = byTag.get(t) ?? [];
      arr.push(c);
      byTag.set(t, arr);
    }
  }
  const decks: Deck[] = [];
  for (const [tag, list] of byTag) {
    if (list.length === 0) continue;
    const stats = summarize(list);
    const ids = new Set(list.map((c) => c.id));
    decks.push({
      id: `auto:${tag}`,
      kind: 'auto',
      name: tag,
      tags: [tag],
      color: deckColorFor(tag),
      cards: list,
      streak: computeStreak(ids, reviews),
      ...stats,
    });
  }
  decks.sort((a, b) => b.cards.length - a.cards.length);
  return decks;
}

export async function listCustomDecks(): Promise<Deck[]> {
  const [stored, cards, reviews] = await Promise.all([
    db.customDecks.orderBy('updatedAt').reverse().toArray(),
    allCards(),
    db.reviews.toArray(),
  ]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return stored.map((d) => buildCustomDeck(d, cards, byId, reviews));
}

function buildCustomDeck(
  d: CustomDeck,
  allList: Card[],
  byId: Map<string, Card>,
  reviews: ReviewLog[],
): Deck {
  const excluded = new Set(d.excludedCardIds);
  const set = new Map<string, Card>();
  if (d.tagFilters.length > 0) {
    const tagSet = new Set(d.tagFilters);
    for (const c of allList) {
      if (excluded.has(c.id)) continue;
      if (c.tags.some((t) => tagSet.has(t))) set.set(c.id, c);
    }
  }
  for (const id of d.includedCardIds) {
    if (excluded.has(id)) continue;
    const c = byId.get(id);
    if (c) set.set(id, c);
  }
  const cards = [...set.values()];
  const stats = summarize(cards);
  const ids = new Set(cards.map((c) => c.id));
  return {
    id: `custom:${d.id}`,
    kind: 'custom',
    name: d.name,
    tags: d.tagFilters,
    color: d.color ?? deckColorFor(d.id),
    icon: d.icon,
    cards,
    streak: computeStreak(ids, reviews),
    lastStudiedAt: d.lastStudiedAt,
    forkOf: d.forkOf,
    ...stats,
  };
}

export async function listAllDecks(): Promise<Deck[]> {
  const [cards, reviews, stored] = await Promise.all([
    allCards(),
    db.reviews.toArray(),
    db.customDecks.orderBy('updatedAt').reverse().toArray(),
  ]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const auto = buildAutoDecks(cards, reviews);
  const custom = stored.map((d) => buildCustomDeck(d, cards, byId, reviews));
  return [...custom, ...auto];
}

export async function getRecentDecks(limit = 6): Promise<Deck[]> {
  const all = await listAllDecks();
  return all
    .filter((d) => d.cards.length > 0)
    .map((d) => ({ d, score: d.dueCount * 10 + d.newCount + (d.lastStudiedAt ? 1 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.d);
}

export function rawCustomId(deckId: string): string {
  return deckId.startsWith('custom:') ? deckId.slice(7) : deckId;
}

export async function createCustomDeck(input: {
  name: string;
  tagFilters?: string[];
  includedCardIds?: string[];
  color?: string;
  icon?: string;
  forkOf?: string;
}): Promise<string> {
  const now = Date.now();
  const id = crypto.randomUUID();
  const deck: CustomDeck = {
    id,
    name: input.name.trim() || 'Nouveau deck',
    color: input.color,
    icon: input.icon,
    tagFilters: input.tagFilters ?? [],
    includedCardIds: input.includedCardIds ?? [],
    excludedCardIds: [],
    forkOf: input.forkOf,
    createdAt: now,
    updatedAt: now,
  };
  await db.customDecks.put(deck);
  return id;
}

export async function updateCustomDeck(id: string, patch: Partial<CustomDeck>): Promise<void> {
  const existing = await db.customDecks.get(id);
  if (!existing) return;
  const next: CustomDeck = { ...existing, ...patch, id, updatedAt: Date.now() };
  await db.customDecks.put(next);
}

export async function deleteCustomDeck(id: string): Promise<void> {
  await db.customDecks.delete(id);
}

export async function forkAutoDeck(tag: string, name?: string): Promise<string> {
  return createCustomDeck({
    name: name ?? `${tag} (perso)`,
    tagFilters: [tag],
    color: deckColorFor(tag),
    forkOf: `auto:${tag}`,
  });
}

export async function markStudied(deckId: string): Promise<void> {
  if (!deckId.startsWith('custom:')) return;
  const id = rawCustomId(deckId);
  await updateCustomDeck(id, { lastStudiedAt: Date.now() });
}
