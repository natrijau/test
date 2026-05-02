import type { Quality } from './sm2';

export interface RatingButton {
  key: 'again' | 'hard' | 'good' | 'easy';
  label: string;
  helper: string;
  quality: Quality;
  shortcut: string;
}

export const RATING_BUTTONS: RatingButton[] = [
  { key: 'again', label: 'Encore',    helper: 'non mémorisée',   quality: 1, shortcut: '1' },
  { key: 'hard',  label: 'Difficile', helper: 'avec hésitation', quality: 3, shortcut: '2' },
  { key: 'good',  label: 'Bien',      helper: 'sans effort',     quality: 4, shortcut: '3' },
  { key: 'easy',  label: 'Facile',    helper: 'immédiate',       quality: 5, shortcut: '4' },
];
