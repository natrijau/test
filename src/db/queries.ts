import { db, type Card, type MediaBlob } from './schema';
import type { TagExpr } from '../tags/parser';
import { evaluate } from '../tags/evaluator';

export async function upsertCard(card: Card): Promise<void> {
  if (!card.tags || card.tags.length === 0) {
    throw new Error('Une carte doit avoir au moins un tag.');
  }
  card.updatedAt = Date.now();
  await db.cards.put(card);
}

export async function deleteCard(id: string): Promise<void> {
  await db.cards.delete(id);
}

export async function allCards(): Promise<Card[]> {
  return db.cards.orderBy('updatedAt').reverse().toArray();
}

export async function allTags(): Promise<string[]> {
  const cards = await db.cards.toArray();
  const set = new Set<string>();
  for (const c of cards) for (const t of c.tags) set.add(t);
  return [...set].sort();
}

export function matchesExpr(card: Card, expr: TagExpr | null): boolean {
  if (!expr) return true;
  return evaluate(expr, new Set(card.tags));
}

export async function filterByExpr(expr: TagExpr | null): Promise<Card[]> {
  const cards = await allCards();
  return cards.filter((c) => matchesExpr(c, expr));
}

export async function getDueCards(expr: TagExpr | null, now = Date.now()): Promise<Card[]> {
  const cards = await filterByExpr(expr);
  return cards
    .filter((c) => c.repetitions > 0 && c.dueDate <= now)
    .sort((a, b) => a.dueDate - b.dueDate);
}

export async function getNewCards(expr: TagExpr | null, limit: number): Promise<Card[]> {
  const cards = await filterByExpr(expr);
  return cards.filter((c) => c.repetitions === 0).slice(0, limit);
}

export async function putMedia(mime: string, blob: Blob): Promise<string> {
  const id = crypto.randomUUID();
  const record: MediaBlob = { id, mime, blob };
  await db.media.put(record);
  return id;
}

export async function getMedia(id: string): Promise<MediaBlob | undefined> {
  return db.media.get(id);
}

export async function allMedia(): Promise<MediaBlob[]> {
  return db.media.toArray();
}

const urlCache = new Map<string, string>();

export async function mediaUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return cached;
  const m = await getMedia(id);
  if (!m) return null;
  const url = URL.createObjectURL(m.blob);
  urlCache.set(id, url);
  return url;
}

export function invalidateMediaUrl(id: string) {
  const u = urlCache.get(id);
  if (u) {
    URL.revokeObjectURL(u);
    urlCache.delete(id);
  }
}
