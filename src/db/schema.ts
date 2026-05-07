import Dexie, { type Table } from 'dexie';

export type Interpreter = 'auto' | 'none' | 'bash' | 'python' | 'c' | 'cpp' | 'html';

export interface Card {
  id: string;
  front: string;
  back: string;
  tags: string[];
  easeFactor: number;
  interval: number;
  repetitions: number;
  dueDate: number;
  lapses: number;
  createdAt: number;
  updatedAt: number;
  interpreter?: Interpreter;
}

export interface MediaBlob {
  id: string;
  mime: string;
  blob: Blob;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  ts: number;
  quality: number;
  intervalAfter: number;
}

export interface Settings {
  id: 'singleton';
  newPerDay: number;
  theme: 'light' | 'dark';
  onboardingComplete?: boolean;
  reducedMotion?: boolean;
}

export interface CustomDeck {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  tagFilters: string[];
  includedCardIds: string[];
  excludedCardIds: string[];
  forkOf?: string;
  createdAt: number;
  updatedAt: number;
  lastStudiedAt?: number;
}

export class BankizDB extends Dexie {
  cards!: Table<Card, string>;
  media!: Table<MediaBlob, string>;
  settings!: Table<Settings, string>;
  reviews!: Table<ReviewLog, string>;
  customDecks!: Table<CustomDeck, string>;

  constructor() {
    super('bankiz');
    this.version(1).stores({
      cards: 'id, dueDate, *tags, createdAt, updatedAt',
      media: 'id',
      settings: 'id',
    });
    this.version(2).stores({
      cards: 'id, dueDate, *tags, createdAt, updatedAt',
      media: 'id',
      settings: 'id',
      reviews: 'id, cardId, ts',
    });
    this.version(3).stores({
      cards: 'id, dueDate, *tags, createdAt, updatedAt',
      media: 'id',
      settings: 'id',
      reviews: 'id, cardId, ts',
    });
    this.version(4).stores({
      cards: 'id, dueDate, *tags, createdAt, updatedAt',
      media: 'id',
      settings: 'id',
      reviews: 'id, cardId, ts',
      customDecks: 'id, updatedAt, lastStudiedAt',
    });

    // Carte d'accueil pour la première utilisation.
    this.on('populate', () => {
      const now = Date.now();
      this.cards.add({
        id: crypto.randomUUID(),
        front: '## Bienvenue sur Bankiz 👋\n\nCeci est ta première carte. Essaie de te souvenir de la réponse, puis clique **Afficher la réponse**.',
        back: '### La répétition espacée\n\nL\'algorithme SM-2 planifie chaque carte au moment où tu es sur le point de l\'oublier — c\'est le moment le plus efficace pour la réviser.\n\n*Supprime cette carte quand tu es prêt·e à créer les tiennes dans l\'Atelier.*',
        tags: ['bienvenue'],
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        dueDate: now,
        lapses: 0,
        createdAt: now,
        updatedAt: now,
      });
    });
  }
}

export const db = new BankizDB();

export function newCard(partial: Partial<Card> = {}): Card {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    front: '',
    back: '',
    tags: [],
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    dueDate: now,
    lapses: 0,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export async function getSettings(): Promise<Settings> {
  const existing = await db.settings.get('singleton');
  if (existing) return existing;
  const defaults: Settings = {
    id: 'singleton',
    newPerDay: 20,
    theme: 'light',
    onboardingComplete: false,
    reducedMotion: false,
  };
  await db.settings.put(defaults);
  return defaults;
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next: Settings = { ...current, ...patch, id: 'singleton' };
  await db.settings.put(next);
  return next;
}

export async function logReview(entry: Omit<ReviewLog, 'id'>): Promise<void> {
  await db.reviews.add({ id: crypto.randomUUID(), ...entry });
}
