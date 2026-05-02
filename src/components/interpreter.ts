import type { Card, Interpreter } from '../db/schema';

export type RunLanguage = Exclude<Interpreter, 'auto' | 'none'>;

export interface InterpreterOption {
  value: RunLanguage;
  label: string;
  badge: string;
}

export const INTERPRETERS: InterpreterOption[] = [
  { value: 'bash', label: 'Bash', badge: 'sh' },
  { value: 'python', label: 'Python', badge: 'py' },
  { value: 'c', label: 'C', badge: 'c' },
  { value: 'cpp', label: 'C++', badge: 'c++' },
  { value: 'html', label: 'HTML / CSS', badge: 'html' },
];

const TAG_TO_LANG: Record<string, RunLanguage> = {
  bash: 'bash', shell: 'bash', sh: 'bash',
  python: 'python', py: 'python', python3: 'python',
  c: 'c',
  cpp: 'cpp', 'c++': 'cpp', cxx: 'cpp', cplusplus: 'cpp',
  html: 'html', css: 'html', web: 'html',
};

export function detectFromTags(tags: string[]): RunLanguage | null {
  for (const t of tags) {
    const lang = TAG_TO_LANG[t.toLowerCase()];
    if (lang) return lang;
  }
  return null;
}

export function resolveInterpreter(card: Card): RunLanguage | null {
  const mode: Interpreter = card.interpreter ?? 'auto';
  if (mode === 'none') return null;
  if (mode === 'auto') return detectFromTags(card.tags);
  return mode;
}

export function languageLabel(lang: RunLanguage): string {
  return INTERPRETERS.find((i) => i.value === lang)?.label ?? lang;
}

const FENCE_RE = /```([a-zA-Z+#0-9]*)\n([\s\S]*?)```/g;
const ALIASES: Record<string, RunLanguage> = {
  bash: 'bash', sh: 'bash', shell: 'bash',
  py: 'python', python: 'python', python3: 'python',
  c: 'c',
  cpp: 'cpp', 'c++': 'cpp', cxx: 'cpp',
  html: 'html', css: 'html',
};

export function extractFirstSnippet(card: Card, lang: RunLanguage): string | null {
  const sources = [card.front, card.back];
  for (const src of sources) {
    if (!src) continue;
    FENCE_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = FENCE_RE.exec(src)) !== null) {
      const fenceLang = (m[1] || '').toLowerCase();
      if (lang === 'html' && (fenceLang === 'html' || fenceLang === 'css')) {
        return m[2];
      }
      if (ALIASES[fenceLang] === lang) {
        return m[2];
      }
    }
  }
  return null;
}
