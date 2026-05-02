import { create } from 'zustand';
import type { Card } from '../db/schema';
import type { TagExpr } from '../tags/parser';

export type ViewName = 'today' | 'study' | 'browse' | 'stats' | 'settings';
export type StudyMode = 'due' | 'free';

interface StoreState {
  view: ViewName;
  setView: (v: ViewName) => void;

  studyMode: StudyMode;
  setStudyMode: (m: StudyMode) => void;

  tagExprText: string;
  tagExpr: TagExpr | null;
  setTagExpr: (text: string, expr: TagExpr | null) => void;

  selectedCardId: string | null;
  selectCard: (id: string | null) => void;

  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;

  refreshToken: number;
  bumpRefresh: () => void;

  cards: Card[];
  setCards: (cards: Card[]) => void;
}

export const useStore = create<StoreState>((set) => ({
  view: 'today',
  setView: (v) => set({ view: v }),

  studyMode: 'due',
  setStudyMode: (m) => set({ studyMode: m }),

  tagExprText: '',
  tagExpr: null,
  setTagExpr: (text, expr) => set({ tagExprText: text, tagExpr: expr }),

  selectedCardId: null,
  selectCard: (id) => set({ selectedCardId: id }),

  theme: 'light',
  setTheme: (t) => {
    document.documentElement.dataset.theme = t;
    set({ theme: t });
  },

  refreshToken: 0,
  bumpRefresh: () => set((s) => ({ refreshToken: s.refreshToken + 1 })),

  cards: [],
  setCards: (cards) => set({ cards }),
}));
