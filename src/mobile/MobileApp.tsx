import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import {
  allCards, allTags, deleteCard, filterByExpr, getDueCards, getNewCards, upsertCard,
} from '../db/queries';
import {
  db, getSettings, logReview, newCard, updateSettings,
  type Card, type Interpreter, type Settings,
} from '../db/schema';
import { applySm2, sm2, type Quality } from '../srs/sm2';
import { RATING_BUTTONS } from '../srs/rating';
import { parseTagExpr } from '../tags/parser';
import { MarkdownRenderer } from '../markdown/Renderer';
import { cardsToMarkdown, downloadMarkdown } from '../markdown/export';
import { parseMarkdown } from '../markdown/import';
import { InterpreterPanel } from '../components/InterpreterPanel';
import {
  INTERPRETERS, detectFromTags, languageLabel, resolveInterpreter,
  type RunLanguage,
} from '../components/interpreter';
import { Onboarding } from '../components/Onboarding';
import { DeckModal } from '../views/IceDecksView';
import {
  createCustomDeck,
  forkAutoDeck,
  getRecentDecks,
  listAllDecks,
  type Deck,
} from '../decks/queries';
import {
  computeAchievements,
  computeGlobalStreak,
  computeLevel,
  dayKey as gamifDayKey,
  masteredCount,
} from '../gamification';

const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------- Icons ---------- */
type IconName =
  | 'home' | 'edit' | 'stats' | 'settings' | 'moon' | 'sun' | 'play' | 'search'
  | 'plus' | 'back' | 'close' | 'save' | 'trash' | 'flame' | 'skip' | 'refresh'
  | 'arrow-right' | 'code' | 'download' | 'upload' | 'menu' | 'sparkle' | 'chevron'
  | 'edit-pen' | 'eye' | 'split' | 'deck';

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const p = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.7,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  };
  switch (name) {
    case 'home': return <svg {...p}><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/></svg>;
    case 'edit': return <svg {...p}><path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="m13 6 4 4"/></svg>;
    case 'stats': return <svg {...p}><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/></svg>;
    case 'settings': return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>;
    case 'moon': return <svg {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>;
    case 'sun': return <svg {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>;
    case 'play': return <svg {...p} fill="currentColor" stroke="none"><path d="M7 5v14l12-7z"/></svg>;
    case 'search': return <svg {...p}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;
    case 'plus': return <svg {...p}><path d="M12 5v14"/><path d="M5 12h14"/></svg>;
    case 'back': return <svg {...p}><path d="m15 6-6 6 6 6"/></svg>;
    case 'close': return <svg {...p}><path d="M6 6l12 12"/><path d="M18 6 6 18"/></svg>;
    case 'save': return <svg {...p}><path d="M5 3h11l3 3v15H5z"/><path d="M7 3v6h9V3"/><path d="M7 21v-7h10v7"/></svg>;
    case 'trash': return <svg {...p}><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6v14h12V6"/></svg>;
    case 'flame': return <svg {...p}><path d="M12 3c1 4 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8z"/></svg>;
    case 'skip': return <svg {...p}><path d="M5 4v16l8-8z"/><path d="M14 4v16l8-8z"/></svg>;
    case 'refresh': return <svg {...p}><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>;
    case 'arrow-right': return <svg {...p}><path d="M5 12h14"/><path d="m13 5 7 7-7 7"/></svg>;
    case 'code': return <svg {...p}><path d="m8 8-5 4 5 4"/><path d="m16 8 5 4-5 4"/><path d="m14 4-4 16"/></svg>;
    case 'download': return <svg {...p}><path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>;
    case 'upload': return <svg {...p}><path d="M12 20V8"/><path d="m7 13 5-5 5 5"/><path d="M5 4h14"/></svg>;
    case 'menu': return <svg {...p}><path d="M3 6h18"/><path d="M3 12h18"/><path d="M3 18h18"/></svg>;
    case 'sparkle': return <svg {...p}><path d="M12 3v6"/><path d="M12 15v6"/><path d="M3 12h6"/><path d="M15 12h6"/><path d="m6 6 3 3"/><path d="m15 15 3 3"/><path d="m6 18 3-3"/><path d="m15 9 3-3"/></svg>;
    case 'chevron': return <svg {...p}><path d="m9 6 6 6-6 6"/></svg>;
    case 'edit-pen': return <svg {...p}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>;
    case 'eye': return <svg {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>;
    case 'split': return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></svg>;
    case 'deck': return <svg {...p}><rect x="3" y="6" width="14" height="14" rx="2.5"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/><path d="M6.5 11.5h7M6.5 14.5h7"/></svg>;
  }
}

/* ---------- Helpers ---------- */
type Tab = 'home' | 'atelier' | 'icedecks' | 'stats' | 'settings';

function frenchGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Bonne nuit.';
  if (h < 12) return 'Bonjour.';
  if (h < 18) return 'Bon après-midi.';
  return 'Bonsoir.';
}

function dayKey(ts: number): string { return new Date(ts).toISOString().slice(0, 10); }

function statusOf(c: Card): 'nouvelle' | 'appren' | 'consol' | 'fragile' | 'maitrise' {
  if (c.lapses > 2) return 'fragile';
  if (c.repetitions === 0) return 'nouvelle';
  if (c.repetitions >= 8) return 'maitrise';
  if (c.repetitions >= 4) return 'consol';
  return 'appren';
}

function statusLabel(s: ReturnType<typeof statusOf>): string {
  return ({
    nouvelle: 'Nouvelle', appren: 'En apprentissage', consol: 'Consolidée',
    fragile: 'Fragile', maitrise: 'Maîtrisée',
  })[s];
}

function cardTitle(c: Card): string {
  const firstLine = c.front.split('\n').find((l) => l.trim().length > 0) ?? '(carte vide)';
  return firstLine.replace(/[#*_`~$]/g, '').slice(0, 80) || '(carte vide)';
}

function fmtInterval(days: number): string {
  if (days < 1 / 24) return Math.max(1, Math.round(days * 24 * 60)) + ' min';
  if (days < 1) return Math.max(1, Math.round(days * 24)) + ' h';
  if (days < 30) return Math.round(days) + ' j';
  if (days < 365) return Math.round(days / 30) + ' m';
  return Math.round(days / 365) + ' a';
}

function predictedInterval(card: Card, q: Quality): string {
  const updated = sm2(card, q);
  if (q < 3) return '< 1 min';
  return fmtInterval(updated.interval);
}

/* ---------- Top Bar ---------- */
function TopBar({ title, showBack, onBack }: { title?: string; showBack?: boolean; onBack?: () => void }) {
  const { theme, setTheme } = useStore();
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    updateSettings({ theme: next });
  };
  return (
    <>
      <div className="bk-topbar">
        {showBack ? (
          <button className="bk-icon-btn" onClick={onBack} aria-label="Retour"><Icon name="back" size={18}/></button>
        ) : (
          <div className="bk-brand"><span className="bk-brand-mark"></span>bankiz</div>
        )}
        {title && <div className="bk-topbar-title">{title}</div>}
        <button className="bk-icon-btn" onClick={toggleTheme} aria-label="Thème">
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={16}/>
        </button>
      </div>
      <div className="bk-rainbow"></div>
    </>
  );
}

/* ---------- Bottom Nav ---------- */
function BottomNav({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const items: { id: Tab; icon: IconName; label: string }[] = [
    { id: 'home', icon: 'home', label: "Aujourd'hui" },
    { id: 'atelier', icon: 'edit', label: 'Atelier' },
    { id: 'icedecks', icon: 'deck', label: 'IceDecks' },
    { id: 'stats', icon: 'stats', label: 'Stats' },
    { id: 'settings', icon: 'settings', label: 'Réglages' },
  ];
  return (
    <nav className="bk-nav">
      {items.map((it) => (
        <button
          key={it.id}
          className={'bk-nav-item' + (active === it.id ? ' is-active' : '')}
          onClick={() => onChange(it.id)}
        >
          <span className="bk-nav-icon-wrap"><Icon name={it.icon} size={20}/></span>
          <span className="bk-nav-label">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

/* ---------- Mastery badge / timeline ---------- */
function MasteryBadge({ card }: { card: Card }) {
  const s = statusOf(card);
  return (
    <span className="bk-mastery-badge">
      <span className="star"></span>
      {statusLabel(s)} · {card.repetitions} rév · EF {card.easeFactor.toFixed(2)}
    </span>
  );
}

function MasteryTimeline({ card }: { card: Card }) {
  const reps = card.repetitions;
  const total = 8;
  const labels = ['Nouvelle', 'Apprent.', 'Apprent.', 'Jeune', 'Jeune', 'Consol.', 'Consol.', 'Maîtrisée'];
  const lvl = labels[Math.min(reps, total - 1)];
  return (
    <div className="bk-mastery-timeline">
      <span className="lbl">{lvl}</span>
      {Array.from({ length: total }).map((_, i) => {
        let cls = 'seg';
        if (i < reps) cls += ' passed';
        else if (i === reps) cls += ' now';
        return <div key={i} className={cls}></div>;
      })}
      <span className="lbl">EF {card.easeFactor.toFixed(2)}</span>
    </div>
  );
}

/* ---------- Home (Today) ---------- */
function HomeScreen({
  onStart, onFreeStart, onOpenTag, onGoAtelier,
}: {
  onStart: () => void;
  onFreeStart: () => void;
  onOpenTag: (t: string) => void;
  onGoAtelier: () => void;
}) {
  const { refreshToken } = useStore();
  const [dueToday, setDueToday] = useState<Card[]>([]);
  const [newAvail, setNewAvail] = useState<Card[]>([]);
  const [totalCards, setTotalCards] = useState(0);
  const [week, setWeek] = useState<{ date: Date; count: number; isToday: boolean }[]>([]);
  const [streak, setStreak] = useState(0);
  const [topTags, setTopTags] = useState<{ name: string; count: number }[]>([]);
  const [successRate, setSuccessRate] = useState<number>(0);

  useEffect(() => {
    (async () => {
      const settings = await getSettings();
      const due = await getDueCards(null);
      const fresh = await getNewCards(null, settings.newPerDay);
      setDueToday(due);
      setNewAvail(fresh);
      const all = await allCards();
      setTotalCards(all.length);
      const tags = await allTags();
      const counts = new Map<string, number>();
      for (const c of all) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      setTopTags(tags.map((t) => ({ name: t, count: counts.get(t) ?? 0 }))
        .sort((a, b) => b.count - a.count).slice(0, 6));
      const reviews = await db.reviews.toArray();
      const byDay = new Map<string, number>();
      for (const r of reviews) {
        const k = dayKey(r.ts);
        byDay.set(k, (byDay.get(k) ?? 0) + 1);
      }
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const bars: { date: Date; count: number; isToday: boolean }[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today.getTime() - i * DAY_MS);
        bars.push({ date: d, count: byDay.get(dayKey(d.getTime())) ?? 0, isToday: i === 0 });
      }
      setWeek(bars);
      let s = 0;
      for (let i = 0; i < 365; i++) {
        const d = new Date(today.getTime() - i * DAY_MS);
        if ((byDay.get(dayKey(d.getTime())) ?? 0) > 0) s++;
        else break;
      }
      setStreak(s);
      const ok = reviews.filter((r) => r.quality >= 3).length;
      setSuccessRate(reviews.length === 0 ? 0 : Math.round((ok / reviews.length) * 100));
    })();
  }, [refreshToken]);

  const sessionSize = dueToday.length + newAvail.length;
  const maxBar = Math.max(1, ...week.map((b) => b.count));
  const dayLabel = (d: Date) => ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()];
  const todayCount = week.length > 0 ? week[week.length - 1].count : 0;
  const progressPct = sessionSize === 0
    ? 100
    : Math.min(100, Math.round((todayCount / (todayCount + sessionSize)) * 100));

  if (totalCards === 0) {
    return (
      <div className="bk-page">
        <div className="bk-hero">
          <div className="bk-hero-greet"><span className="dot"></span> {frenchGreeting()}</div>
          <h1 className="bk-hero-title">Aucune carte<br/>pour l'instant.</h1>
          <p style={{ color: 'var(--ink-2)', fontSize: 14, margin: '0 0 16px' }}>
            Crée ta première carte dans l'Atelier ou importe un export Markdown.
          </p>
          <button className="bk-btn-primary" onClick={onGoAtelier}>
            <Icon name="sparkle" size={14}/> Créer une carte
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bk-page">
      <div className="bk-hero">
        <div className="bk-hero-deco"></div>
        <div className="bk-hero-blob"></div>
        <div className="bk-hero-greet"><span className="dot"></span> {frenchGreeting()}</div>
        {streak > 1 && (
          <div className="bk-streak"><Icon name="flame" size={12}/> {streak} j de suite</div>
        )}
        <h1 className="bk-hero-title">
          {sessionSize === 0 ? (
            <>Rien à réviser<br/>aujourd'hui. Bien joué.</>
          ) : (
            <><span className="num">{sessionSize}</span> carte{sessionSize > 1 ? 's' : ''} à réviser<br/>aujourd'hui.</>
          )}
        </h1>
        {sessionSize > 0 && (
          <div className="bk-progress" aria-label={`${progressPct}%`}>
            <div className="bk-progress-fill" style={{ width: `${progressPct}%` }}></div>
          </div>
        )}
        {sessionSize > 0 ? (
          <>
            <button className="bk-btn-primary" onClick={onStart}>
              <Icon name="play" size={14}/> Entrainement quotidien
            </button>
            <div className="bk-row-actions" style={{ marginTop: 10 }}>
              <button className="bk-btn-secondary" onClick={onFreeStart}>S'entraîner librement</button>
              <button className="bk-btn-secondary" onClick={onGoAtelier}>Bibliothèque</button>
            </div>
            <div className="bk-meta" style={{ marginTop: 10, textAlign: 'center' }}>
              <strong>{dueToday.length} due{dueToday.length > 1 ? 's' : ''}</strong> · {newAvail.length} nouvelle{newAvail.length > 1 ? 's' : ''}
            </div>
          </>
        ) : (
          <div className="bk-row-actions">
            <button className="bk-btn-secondary" onClick={onFreeStart}>S'entraîner librement</button>
            <button className="bk-btn-secondary" onClick={onGoAtelier}>Bibliothèque</button>
          </div>
        )}
      </div>

      <div className="bk-row-2">
        <div className="bk-card">
          <p className="bk-eyebrow">Cette semaine</p>
          <div className="bk-week">
            {week.map((b, i) => (
              <div key={i} className="bk-week-bar">
                <i style={{ height: `${(b.count / maxBar) * 100}%` }}></i>
              </div>
            ))}
          </div>
          <div className="bk-week" style={{ marginTop: 0 }}>
            {week.map((b, i) => (
              <div key={i} className={'bk-week-day' + (b.isToday ? ' is-today' : '')}>{dayLabel(b.date)}</div>
            ))}
          </div>
        </div>

        <div className="bk-card">
          <p className="bk-eyebrow">Tags actifs</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {topTags.length === 0 && (
              <span style={{ color: 'var(--ink-mute)', fontSize: 13 }}>Aucun tag.</span>
            )}
            {topTags.map((t) => (
              <span key={t.name} className="bk-tag" onClick={() => onOpenTag(t.name)}>
                #{t.name} <span className="count">{t.count}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="bk-section-h"><h3>Aperçu</h3></div>
      <div className="bk-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: 'var(--bk-serif)', fontSize: 32, fontWeight: 700, color: 'var(--magenta)', letterSpacing: '-1px', lineHeight: 1 }}>{totalCards}</div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 4 }}>
            cartes au total {successRate > 0 && <>· {successRate} % de succès</>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {week.map((b, i) => (
            <span key={i} style={{
              width: 8, height: Math.max(6, (b.count / maxBar) * 24),
              borderRadius: 4,
              background: b.isToday ? 'var(--magenta)' : 'rgba(230,23,139,0.25)',
            }}></span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Atelier list ---------- */
function AtelierScreen({ onOpenCard, onNew }: { onOpenCard: (c: Card) => void; onNew: () => void }) {
  const { tagExprText, setTagExpr, refreshToken } = useStore();
  const [cards, setCards] = useState<Card[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [allCardsList, setAllCardsList] = useState<Card[]>([]);
  const [search, setSearch] = useState('');
  const [exprDraft, setExprDraft] = useState(tagExprText);
  const [ioOpen, setIoOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const expr = exprDraft.trim() ? parseTagExpr(exprDraft) : null;
      const filtered = await filterByExpr(expr);
      setCards(filtered);
      setAllCardsList(await allCards());
      setTags(await allTags());
    })();
  }, [exprDraft, refreshToken]);

  const applyExpr = (text: string) => {
    setExprDraft(text);
    const expr = text.trim() ? parseTagExpr(text) : null;
    setTagExpr(text, expr);
  };

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of allCardsList) for (const t of c.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  }, [allCardsList]);

  const toggleTag = (tag: string) => {
    const token = `#${tag}`;
    const text = exprDraft.trim();
    if (!text) { applyExpr(token); return; }
    if (text.includes(token)) {
      const next = text.replace(new RegExp(`\\s*(AND|OR|ET|OU|NOT|NON)?\\s*${token}`, 'g'), '').trim();
      applyExpr(next);
    } else {
      applyExpr(`${text} AND ${token}`);
    }
  };

  const filtered = cards.filter((c) =>
    !search.trim() || cardTitle(c).toLowerCase().includes(search.toLowerCase())
    || c.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  const exportOne = async (e: React.MouseEvent, c: Card) => {
    e.stopPropagation();
    const md = await cardsToMarkdown([c], 'Export carte');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadMarkdown(`bankiz-carte-${stamp}.md`, md);
  };

  const exportAll = async () => {
    if (filtered.length === 0) return;
    const md = await cardsToMarkdown(filtered, exprDraft ? `Export [${exprDraft}]` : 'Export complet');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadMarkdown(`bankiz-${exprDraft ? 'recherche' : 'tout'}-${stamp}.md`, md);
  };

  const ingest = async (text: string, label: string) => {
    setImportStatus('Analyse…');
    try {
      const parsed = await parseMarkdown(text);
      if (parsed.length === 0) { setImportStatus('Aucune carte détectée.'); return; }
      for (const { card } of parsed) {
        if (card.tags.length === 0) card.tags = ['importé'];
        await upsertCard(card);
      }
      const creates = parsed.filter((x) => !x.isUpdate).length;
      const updates = parsed.filter((x) => x.isUpdate).length;
      setImportStatus(`${label} : ${creates} créée(s), ${updates} mise(s) à jour.`);
      useStore.getState().bumpRefresh();
    } catch (e) {
      setImportStatus(`Échec : ${(e as Error).message}`);
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) await ingest(await f.text(), f.name);
  };

  return (
    <div className="bk-page">
      <h1 className="bk-h1">Atelier</h1>
      <p style={{ color: 'var(--ink-2)', fontSize: 14, margin: '0 0 16px' }}>
        {allCardsList.length} carte{allCardsList.length > 1 ? 's' : ''} · {tags.length} tag{tags.length > 1 ? 's' : ''}
      </p>

      <div className="bk-search">
        <Icon name="search" size={18}/>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher dans les cartes…"
        />
      </div>

      <div className="bk-tag-filter">
        <h5>Filtre par tags</h5>
        <input
          value={exprDraft}
          onChange={(e) => applyExpr(e.target.value)}
          placeholder="ex. #méthode AND NOT #algo"
        />
        <p className="hint">
          Combine avec <code>AND</code> · <code>OR</code> · <code>NOT</code> (ou <code>ET</code> · <code>OU</code> · <code>NON</code>).
        </p>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {tags.map((t) => (
          <span
            key={t}
            className={'bk-chip' + (exprDraft.includes(`#${t}`) ? ' is-on' : '')}
            onClick={() => toggleTag(t)}
          >
            #{t} · {tagCounts.get(t) ?? 0}
          </span>
        ))}
      </div>

      <p className="bk-eyebrow">Cartes ({filtered.length})</p>
      {filtered.length === 0 && (
        <div className="bk-card" style={{ textAlign: 'center', color: 'var(--ink-mute)', padding: 24 }}>
          {allCardsList.length === 0 ? "Crée ta première carte avec le +." : 'Aucune carte ne correspond.'}
        </div>
      )}
      {filtered.map((c) => (
        <div key={c.id} className="bk-card-row" onClick={() => onOpenCard(c)}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="ttl">{cardTitle(c)}</p>
            <div className="meta">
              <span className={'bk-status-dot ' + statusOf(c)}></span>
              {c.tags.slice(0, 3).map((t) => <span key={t}>#{t}</span>)}
              {c.tags.length > 3 && <span>+{c.tags.length - 3}</span>}
              {c.interpreter && c.interpreter !== 'auto' && c.interpreter !== 'none' && (
                <span style={{ color: 'var(--violet)', fontWeight: 600, fontSize: 11 }}>· {c.interpreter}</span>
              )}
            </div>
          </div>
          <div className="row-actions">
            <button className="bk-icon-btn" onClick={(e) => exportOne(e, c)} aria-label="Exporter" title="Exporter cette carte">
              <Icon name="download" size={14}/>
            </button>
            <Icon name="chevron" size={18}/>
          </div>
        </div>
      ))}

      <div className={'bk-io' + (ioOpen ? ' open' : '')}>
        <button className="bk-io-toggle" onClick={() => setIoOpen((v) => !v)} aria-expanded={ioOpen}>
          <Icon name="upload" size={16}/> Importer / Exporter Markdown
          <span className="chev"><Icon name="chevron" size={14}/></span>
        </button>
        {ioOpen && (
          <div className="bk-io-body">
            <div
              className={'bk-dropzone' + (dragOver ? ' drag' : '')}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault(); setDragOver(false);
                if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
              }}
              role="button" tabIndex={0}
            >
              <Icon name="upload" size={20}/>
              <div className="main">Glisse un .md ici</div>
              <div className="sub">ou touche pour parcourir</div>
            </div>
            <input
              ref={fileRef} type="file" accept=".md,text/markdown" multiple
              style={{ display: 'none' }}
              onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }}
            />
            <button className="bk-btn-secondary" onClick={exportAll} disabled={filtered.length === 0}>
              <Icon name="download" size={14}/>
              {exprDraft ? `Exporter résultats (${filtered.length})` : `Exporter tout (${filtered.length})`}
            </button>
            {importStatus && <div className="bk-import-status">{importStatus}</div>}
            <p style={{ fontSize: 11.5, color: 'var(--ink-mute)', margin: 0, lineHeight: 1.4 }}>
              Cartes avec <code>id</code> connu mises à jour, autres créées. Médias inlinés en base64.
            </p>
          </div>
        )}
      </div>

      <button className="bk-fab" onClick={onNew} aria-label="Nouvelle carte">
        <Icon name="plus" size={22}/>
      </button>
    </div>
  );
}

/* ---------- Atelier editor ---------- */
function AtelierEditor({
  card, onBack, onDeleted,
}: { card: Card; onBack: () => void; onDeleted: () => void }) {
  const { bumpRefresh } = useStore();
  const [allTagsList, setAllTagsList] = useState<string[]>([]);
  const [draft, setDraft] = useState<Card>(card);
  const [dirty, setDirty] = useState(false);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    allTags().then(setAllTagsList);
    setDraft(card);
    setDirty(false);
  }, [card.id]);

  const tools: { id: string; label: string; insert: string }[] = [
    { id: 'h', label: 'H', insert: '\n\n## Titre\n\n' },
    { id: 'b', label: 'B', insert: ' **gras** ' },
    { id: 'i', label: 'I', insert: ' *italique* ' },
    { id: 'code', label: '</>', insert: ' `code` ' },
    { id: 'block', label: '```', insert: '\n\n```\ncode\n```\n\n' },
    { id: 'ul', label: '•', insert: '\n- élément' },
    { id: 'ol', label: '1.', insert: '\n1. élément' },
    { id: 'quote', label: '❝', insert: '\n\n> citation\n\n' },
    { id: 'math', label: '∑', insert: '\n\n$$ a^2 + b^2 = c^2 $$\n\n' },
    { id: 'link', label: '↗', insert: ' [texte](https://) ' },
  ];

  const removeTag = (t: string) => {
    setDraft({ ...draft, tags: draft.tags.filter((x) => x !== t) });
    setDirty(true);
  };
  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (!t || draft.tags.includes(t)) { setTagInput(''); return; }
    setDraft({ ...draft, tags: [...draft.tags, t] });
    setDirty(true);
    setTagInput('');
  };

  const setInterp = (i: Interpreter) => {
    setDraft({ ...draft, interpreter: i });
    setDirty(true);
  };

  const save = async () => {
    const missing: string[] = [];
    if (!draft.front.trim()) missing.push('le recto');
    if (!draft.back.trim()) missing.push('le verso');
    if (draft.tags.length === 0) missing.push('au moins un tag');
    if (missing.length > 0) {
      alert(`Champs requis : ${missing.join(', ')}.`);
      return;
    }
    await upsertCard(draft);
    setDirty(false);
    bumpRefresh();
  };

  const remove = async () => {
    if (!confirm('Supprimer cette carte ?')) return;
    await deleteCard(draft.id);
    bumpRefresh();
    onDeleted();
  };

  const exportThis = async () => {
    const md = await cardsToMarkdown([draft], 'Export carte');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadMarkdown(`bankiz-carte-${stamp}.md`, md);
  };

  const detectedAuto = (() => {
    const mode = draft.interpreter ?? 'auto';
    if (mode === 'auto') return detectFromTags(draft.tags);
    if (mode === 'none') return null;
    return mode as RunLanguage;
  })();

  return (
    <div className="bk-page bk-editor">
      <div className="bk-edit-head">
        <MasteryBadge card={draft}/>
        <div className="actions">
          <button className="bk-btn-primary" style={{ width: 'auto', padding: '10px 16px', minHeight: 40, fontSize: 13 }}
            onClick={save} disabled={!dirty}>
            <Icon name="save" size={14}/> {dirty ? 'Enregistrer' : 'Enregistré'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className="bk-view-toggle" style={{ display: 'flex', width: '100%', maxWidth: 400 }}>
          <button style={{ flex: 1 }} className={view === 'edit' ? 'active' : ''} onClick={() => setView('edit')} title="Édition" aria-label="Édition">Éditeur</button>
          <button style={{ flex: 1 }} className={view === 'preview' ? 'active' : ''} onClick={() => setView('preview')} title="Aperçu" aria-label="Aperçu">Aperçu interactif</button>
        </div>
      </div>

      {view === 'edit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4>Recto (question)</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {tools.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { setDraft(d => ({ ...d, front: d.front + t.insert })); setDirty(true); }}
                    style={{
                      border: '1px solid var(--card-line)', background: 'var(--paper-2)',
                      padding: '4px 8px', borderRadius: 8, font: '600 11px var(--bk-mono)',
                      color: 'var(--ink-2)', cursor: 'pointer', minWidth: 28,
                    }}
                  >{t.label}</button>
                ))}
              </div>
            </div>
            <textarea
              style={{ marginTop: 8, overflow: 'hidden', resize: 'none' }}
              value={draft.front}
              ref={el => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }}
              onChange={(e) => { setDraft({ ...draft, front: e.target.value }); setDirty(true); }}
              placeholder="Question…"
            />
            <div className="bk-edit-meta">
              <span>{draft.front.length} car. · {draft.front.split(/\s+/).filter(Boolean).length} mots</span>
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4>Verso (réponse)</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {tools.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { setDraft(d => ({ ...d, back: d.back + t.insert })); setDirty(true); }}
                    style={{
                      border: '1px solid var(--card-line)', background: 'var(--paper-2)',
                      padding: '4px 8px', borderRadius: 8, font: '600 11px var(--bk-mono)',
                      color: 'var(--ink-2)', cursor: 'pointer', minWidth: 28,
                    }}
                  >{t.label}</button>
                ))}
              </div>
            </div>
            <textarea
              style={{ marginTop: 8, overflow: 'hidden', resize: 'none' }}
              value={draft.back}
              ref={el => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }}
              onChange={(e) => { setDraft({ ...draft, back: e.target.value }); setDirty(true); }}
              placeholder="Réponse…"
            />
            <div className="bk-edit-meta">
              <span>{draft.back.length} car. · {draft.back.split(/\s+/).filter(Boolean).length} mots</span>
            </div>
          </div>
        </div>
      )}

      {view === 'preview' && (
        <div className="field">
          <h4>Aperçu rendu</h4>
          <div className="bk-md-preview">
            <div style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px dashed var(--border)' }}>
              {draft.front.trim() ? <MarkdownRenderer source={draft.front}/> : <span style={{ color: 'var(--ink-mute)', fontStyle: 'italic' }}>(vide)</span>}
            </div>
            <div>
              {draft.back.trim() ? <MarkdownRenderer source={draft.back}/> : <span style={{ color: 'var(--ink-mute)', fontStyle: 'italic' }}>(vide)</span>}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            {draft.tags.map((t) => (
              <span key={t} className="chip" style={{ margin: 0 }}>#{t}</span>
            ))}
            {draft.interpreter !== 'none' && (
              <span className="pill" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Icon name="code" size={14} />
                {draft.interpreter === 'auto'
                  ? (detectedAuto ? languageLabel(detectedAuto) : 'Auto')
                  : languageLabel(draft.interpreter as RunLanguage)}
              </span>
            )}
          </div>
        </div>
      )}

      {view === 'edit' && (
        <>
          <div className="field">
            <h4>Tags</h4>
            <div className="bk-tags-input">
              {draft.tags.map((t) => (
                <span key={t} className="chip">
                  #{t}
                  <button className="x" onClick={() => removeTag(t)} aria-label={`retirer ${t}`}>×</button>
                </span>
              ))}
              <input
                list="bk-tag-suggest"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); }
                  if (e.key === 'Backspace' && !tagInput && draft.tags.length) {
                    setDraft({ ...draft, tags: draft.tags.slice(0, -1) });
                    setDirty(true);
                  }
                }}
                onBlur={addTag}
                placeholder={draft.tags.length ? '+ tag' : 'Ajoute un tag puis Entrée'}
              />
              <datalist id="bk-tag-suggest">
                {allTagsList.map((t) => <option key={t} value={t}/>)}
              </datalist>
            </div>
            <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 6 }}>
              Au moins un tag est requis.
            </div>
          </div>

          <div className="bk-interp-row">
            <span className="lbl">INTERPRÉTEUR</span>
            <select
              value={draft.interpreter ?? 'auto'}
              onChange={(e) => setInterp(e.target.value as Interpreter)}
            >
              <option value="auto">Auto (depuis les tags)</option>
              <option value="none">Aucun</option>
              {INTERPRETERS.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
            {detectedAuto && <span className="pill">{languageLabel(detectedAuto)}</span>}
          </div>
        </>
      )}

      <div className="bk-row-actions">
        <button className="bk-btn-secondary" onClick={exportThis}>
          <Icon name="download" size={14}/> Exporter
        </button>
        <button className="bk-btn-secondary" onClick={onBack}>
          <Icon name="back" size={14}/> Retour
        </button>
      </div>

      <div className="bk-danger">
        <h4>Supprimer cette carte</h4>
        <p>Action définitive. L'historique de révisions sera également effacé.</p>
        <button className="bk-btn-danger" onClick={remove}>
          <Icon name="trash" size={14}/> Supprimer
        </button>
      </div>
    </div>
  );
}

/* ---------- Stats ---------- */
function StatsScreen({ onPlayDeck }: { onPlayDeck: (d: Deck) => void }) {
  const { refreshToken } = useStore();
  const [cards, setCards] = useState<Card[]>([]);
  const [reviews, setReviews] = useState<{ ts: number; quality: number; cardId: string; id: string; intervalAfter: number }[]>([]);
  const [upcoming, setUpcoming] = useState<number[]>(Array(7).fill(0));
  const [topTags, setTopTags] = useState<{ name: string; count: number }[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);

  useEffect(() => {
    (async () => {
      const [all, r, allDecks] = await Promise.all([
        allCards(),
        db.reviews.toArray(),
        listAllDecks(),
      ]);
      setCards(all);
      setReviews(r);
      setDecks(allDecks);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const bucketsUp = Array(7).fill(0);
      for (const c of all) {
        const days = Math.floor((c.dueDate - today.getTime()) / DAY_MS);
        if (days >= 0 && days < 7) bucketsUp[days]++;
      }
      setUpcoming(bucketsUp);
      const counts = new Map<string, number>();
      for (const c of all) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      setTopTags([...counts.entries()].map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count).slice(0, 8));
    })();
  }, [refreshToken]);

  const total = cards.length;
  const totalReviews = reviews.length;
  const ok = reviews.filter((r) => r.quality >= 3).length;
  const successRate = totalReviews === 0 ? 0 : Math.round((ok / totalReviews) * 100);
  const overdue = cards.filter((c) => c.dueDate < Date.now() && c.repetitions > 0).length;

  const buckets = useMemo(() => {
    const b = { nouvelle: 0, appren: 0, consol: 0, maitrise: 0, fragile: 0 };
    for (const c of cards) b[statusOf(c)]++;
    return b;
  }, [cards]);

  const reviewsByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of reviews) {
      const k = gamifDayKey(r.ts);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [reviews]);

  const heatmap = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const weeks = 12;
    const cells: { date: Date; count: number }[] = [];
    for (let i = weeks * 7 - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * DAY_MS);
      cells.push({ date: d, count: reviewsByDay.get(gamifDayKey(d.getTime())) ?? 0 });
    }
    return cells;
  }, [reviewsByDay]);
  const heatMax = Math.max(1, ...heatmap.map((c) => c.count));

  const lvl = computeLevel(totalReviews);
  const streak = computeGlobalStreak(reviews as any);
  const mastered = masteredCount(cards);
  const achievements = computeAchievements({
    totalReviews,
    totalCards: total,
    mastered,
    streakCurrent: streak.current,
    streakLongest: streak.longest,
    successPct: successRate,
  });
  const unlocked = achievements.filter((a) => a.unlocked).length;
  const topStreakDecks = useMemo(
    () => [...decks].sort((a, b) => b.streak - a.streak).filter((d) => d.streak > 0).slice(0, 3),
    [decks],
  );

  const maxBucket = Math.max(1, ...Object.values(buckets));
  const maxUpcoming = Math.max(1, ...upcoming);
  const maxTopTag = Math.max(1, ...topTags.map((t) => t.count));
  const today = new Date();
  const dayLabel = (offset: number) =>
    offset === 0 ? 'Auj' : ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][(today.getDay() + offset) % 7];

  return (
    <div className="bk-page bk-stats-gamif">
      <h1 className="bk-h1">Statistiques</h1>
      <p style={{ color: 'var(--ink-2)', fontSize: 14, margin: '0 0 16px' }}>
        Niveau, séries, succès — ta progression
      </p>

      <div className="bk-hero-card">
        <div className="bk-hero-top">
          <div className="bk-hex"><span>{lvl.level}</span></div>
          <div className="bk-hero-info">
            <div className="bk-hero-eyebrow">Niveau actuel</div>
            <div className="bk-hero-title">Niveau {lvl.level}</div>
            <div className="bk-hero-xp">XP {lvl.xpTotal} <span className="muted">/ {lvl.level * lvl.xpForLevel}</span></div>
          </div>
        </div>
        <div className="bk-hero-bar"><i style={{ width: `${lvl.pct * 100}%` }} /></div>
        <div className="bk-hero-next">{lvl.xpToNext} XP avant niveau {lvl.level + 1}</div>
      </div>

      <div className="bk-kpi-row">
        <div className="bk-kpi"><span className="ic ic-flame"><Icon name="flame" size={14}/></span>
          <div><div className="num">{streak.current}<span className="u">j</span></div><div className="lbl">en cours</div></div>
        </div>
        <div className="bk-kpi"><span className="ic ic-trophy">🏆</span>
          <div><div className="num">{streak.longest}<span className="u">j</span></div><div className="lbl">record</div></div>
        </div>
        <div className="bk-kpi"><span className="ic ic-gem">💎</span>
          <div><div className="num">{mastered}</div><div className="lbl">maîtrisées</div></div>
        </div>
        <div className="bk-kpi"><span className="ic ic-sparkle"><Icon name="sparkle" size={14}/></span>
          <div><div className="num">{totalReviews === 0 ? '—' : `${successRate}%`}</div><div className="lbl">succès</div></div>
        </div>
      </div>

      <div className="bk-section-h"><h3>Succès <span style={{ color: 'var(--ink-mute)', fontWeight: 600 }}>({unlocked}/{achievements.length})</span></h3></div>
      <div className="bk-ach-grid">
        {achievements.map((a) => {
          const pct = Math.min(100, Math.round((a.progress / a.threshold) * 100));
          return (
            <div
              key={a.id}
              className={'bk-ach' + (a.unlocked ? ' on' : '')}
              style={{ ['--c' as any]: a.color }}
            >
              <div className="ach-emoji">{a.icon}</div>
              <div className="ach-body">
                <div className="ach-label">{a.label}</div>
                <div className="ach-desc">{a.description}</div>
                {!a.unlocked && (
                  <div className="ach-progress">
                    <div className="ach-bar"><i style={{ width: `${pct}%` }}/></div>
                    <span className="ach-pct">{a.progress}/{a.threshold}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bk-section-h"><h3>Activité — 12 semaines</h3></div>
      <div className="bk-card">
        {totalReviews === 0 ? (
          <p style={{ color: 'var(--ink-mute)', textAlign: 'center', margin: 0 }}>Aucune révision pour l'instant.</p>
        ) : (
          <div className="bk-heatmap">
            {Array.from({ length: 12 }).map((_, w) => (
              <div key={w} className="hm-col">
                {Array.from({ length: 7 }).map((_, d) => {
                  const cell = heatmap[w * 7 + d];
                  const intensity = cell.count === 0 ? 0 : Math.max(0.18, cell.count / heatMax);
                  return (
                    <span
                      key={d}
                      className="hm-cell"
                      style={{
                        background: cell.count === 0
                          ? 'rgba(140, 90, 200, 0.10)'
                          : `color-mix(in srgb, var(--magenta) ${intensity * 100}%, rgba(140,90,200,0.10))`,
                      }}
                      title={`${gamifDayKey(cell.date.getTime())} — ${cell.count} rev.`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="bk-stat">
          <p className="lbl">Cartes au total</p>
          <div className="val">{total}</div>
          <div className="sub">{mastered} maîtrisées · {buckets.nouvelle} nouvelles</div>
        </div>
        <div className="bk-stat">
          <p className="lbl">En retard</p>
          <div className="val" style={{ color: overdue > 0 ? '#c1185b' : 'var(--magenta)' }}>{overdue}</div>
          <div className="sub">échéance passée</div>
        </div>
      </div>

      <div className="bk-section-h"><h3>Répartition par maturité</h3></div>
      <div className="bk-card">
        <div className="bk-maturity-bar">
          <div style={{ flex: buckets.nouvelle / maxBucket, background: '#ffd9b3' }}/>
          <div style={{ flex: buckets.appren / maxBucket, background: 'var(--amber)' }}/>
          <div style={{ flex: buckets.consol / maxBucket, background: 'var(--mint)' }}/>
          <div style={{ flex: buckets.maitrise / maxBucket, background: '#7be0bf' }}/>
          <div style={{ flex: buckets.fragile / maxBucket, background: 'var(--magenta)' }}/>
        </div>
        <div className="bk-mat-key">
          <div className="item"><span className="swatch" style={{ background: '#ffd9b3' }}/>nouvelles · {buckets.nouvelle}</div>
          <div className="item"><span className="swatch" style={{ background: 'var(--amber)' }}/>en apprent. · {buckets.appren}</div>
          <div className="item"><span className="swatch" style={{ background: 'var(--mint)' }}/>consolidées · {buckets.consol}</div>
          <div className="item"><span className="swatch" style={{ background: '#7be0bf' }}/>maîtrisées · {buckets.maitrise}</div>
          <div className="item"><span className="swatch" style={{ background: 'var(--magenta)' }}/>fragiles · {buckets.fragile}</div>
        </div>
      </div>

      <div className="bk-section-h"><h3>Charge des 7 prochains jours</h3></div>
      <div className="bk-card">
        <div className="bk-load">
          {upcoming.map((c, i) => (
            <div key={i} className="bk-load-col">
              <div className={'bar' + (c === 0 ? ' zero' : '')} style={{ height: `${(c / maxUpcoming) * 100}%` }}/>
              <div className="lbl">{dayLabel(i)}</div>
            </div>
          ))}
        </div>
      </div>

      {topStreakDecks.length > 0 && (
        <>
          <div className="bk-section-h"><h3>Decks champions</h3></div>
          <ul className="bk-champ-list">
            {topStreakDecks.map((d, i) => (
              <li
                key={d.id}
                className="bk-champ-row"
                onClick={() => onPlayDeck(d)}
                role="button"
                tabIndex={0}
              >
                <span className="champ-rank" style={{ color: d.color }}>#{i + 1}</span>
                <span
                  className="champ-glyph"
                  style={{
                    background: `color-mix(in srgb, ${d.color} 18%, var(--card))`,
                    color: d.color,
                  }}
                >
                  {d.icon || (d.kind === 'auto' ? '#' : d.name.charAt(0).toUpperCase())}
                </span>
                <div className="champ-body">
                  <div className="champ-name">{d.kind === 'auto' ? `#${d.name}` : d.name}</div>
                  <div className="champ-meta">{d.cards.length} cartes · {d.masteryPct}% maîtrisé</div>
                </div>
                <span className="champ-streak"><Icon name="flame" size={11}/> {d.streak}j</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {topTags.length > 0 && (
        <>
          <div className="bk-section-h"><h3>Top tags</h3></div>
          <div className="bk-card">
            {topTags.map((t) => (
              <div key={t.name} className="bk-toptag">
                <span className="name">#{t.name}</span>
                <div className="barwrap"><i style={{ width: `${(t.count / maxTopTag) * 100}%` }}/></div>
                <span className="count">{t.count}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Settings ---------- */
function SettingsScreen({ onRestartOnboarding }: { onRestartOnboarding: () => void }) {
  const { theme, setTheme, bumpRefresh } = useStore();
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => { getSettings().then(setSettings); }, []);
  if (!settings) return null;

  const apply = async (patch: Partial<Settings>) => {
    const next = await updateSettings(patch);
    setSettings(next);
    if (next.reducedMotion) document.documentElement.dataset.motion = 'reduced';
    else delete document.documentElement.dataset.motion;
  };

  const wipe = async () => {
    if (!confirm("Effacer TOUTES les cartes, médias et l'historique ? Action irréversible.")) return;
    await db.cards.clear();
    await db.media.clear();
    await db.reviews.clear();
    bumpRefresh();
    alert('Base effacée.');
  };

  return (
    <div className="bk-page">
      <h1 className="bk-h1">Réglages</h1>
      <p style={{ color: 'var(--ink-2)', fontSize: 14, margin: '0 0 18px' }}>Personnalise ton expérience</p>

      <p className="bk-eyebrow">Apparence</p>
      <div className="bk-list">
        <div className="bk-list-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="titl">Thème</p>
            <p className="desc">Bascule entre les ambiances claire et sombre.</p>
          </div>
          <div className="bk-segment">
            <button className={theme === 'light' ? 'active' : ''}
              onClick={() => { setTheme('light'); apply({ theme: 'light' }); }}>Clair</button>
            <button className={theme === 'dark' ? 'active' : ''}
              onClick={() => { setTheme('dark'); apply({ theme: 'dark' }); }}>Sombre</button>
          </div>
        </div>
        <div className="bk-list-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="titl">Animations réduites</p>
            <p className="desc">Désactive le flip 3D et les transitions longues.</p>
          </div>
          <div className="bk-segment">
            <button className={!settings.reducedMotion ? 'active' : ''}
              onClick={() => apply({ reducedMotion: false })}>Standard</button>
            <button className={settings.reducedMotion ? 'active' : ''}
              onClick={() => apply({ reducedMotion: true })}>Réduites</button>
          </div>
        </div>
      </div>

      <p className="bk-eyebrow" style={{ marginTop: 18 }}>Apprentissage</p>
      <div className="bk-list">
        <div className="bk-list-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="titl">Nouvelles cartes par jour</p>
            <p className="desc">Maximum de cartes jamais révisées par session.</p>
          </div>
          <div className="bk-stepper">
            <button onClick={() => apply({ newPerDay: Math.max(0, settings.newPerDay - 5) })}>−</button>
            <div className="num">{settings.newPerDay}</div>
            <button onClick={() => apply({ newPerDay: Math.min(500, settings.newPerDay + 5) })}>+</button>
          </div>
        </div>
      </div>

      <p className="bk-eyebrow" style={{ marginTop: 18 }}>Raccourcis (en session)</p>
      <div className="bk-list">
        <div className="bk-list-row">
          <p className="titl" style={{ margin: 0 }}>Afficher la réponse</p>
          <span className="bk-kbd">Espace</span>
        </div>
        <div className="bk-list-row">
          <p className="titl" style={{ margin: 0 }}>Encore</p>
          <span className="bk-kbd">1</span>
        </div>
        <div className="bk-list-row">
          <p className="titl" style={{ margin: 0 }}>Difficile · Bien · Facile</p>
          <span className="bk-kbd">2 · 3 · 4</span>
        </div>
      </div>

      <p className="bk-eyebrow" style={{ marginTop: 18 }}>Prise en main</p>
      <div className="bk-list">
        <div className="bk-list-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="titl">Rejouer l'onboarding</p>
            <p className="desc">Le mini-tutoriel en 3 étapes s'affichera maintenant.</p>
          </div>
          <button className="bk-btn-secondary" style={{ padding: '8px 14px', minHeight: 36, fontSize: 12.5 }}
            onClick={onRestartOnboarding}>Relancer</button>
        </div>
      </div>

      <div className="bk-danger">
        <h4>Zone dangereuse</h4>
        <p>Actions irréversibles — pense à exporter d'abord depuis l'Atelier.</p>
        <button className="bk-btn-danger" onClick={wipe}>
          <Icon name="trash" size={14}/> Effacer toute la base locale
        </button>
      </div>
    </div>
  );
}

/* ---------- Review session ---------- */
function ReviewSession({
  onClose, onEdit,
}: { onClose: () => void; onEdit: (c: Card) => void }) {
  const { tagExpr, tagExprText, bumpRefresh, studyMode, setStudyMode, studyDeckCardIds, studyDeckId, setStudyDeck } = useStore();
  const [queue, setQueue] = useState<Card[]>([]);
  const [initialSize, setInitialSize] = useState(0);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [phase, setPhase] = useState<'recall' | 'reveal'>('recall');
  const [flipped, setFlipped] = useState(false);
  const [interpOpen, setInterpOpen] = useState(false);
  const [interpLang, setInterpLang] = useState<RunLanguage>('python');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessionStart] = useState(Date.now());
  const [okCount, setOkCount] = useState(0);
  const [seenCount, setSeenCount] = useState(0);

  const loadQueue = useCallback(async () => {
    const allFiltered = await filterByExpr(tagExpr);
    const restrictSet = studyDeckCardIds ? new Set(studyDeckCardIds) : null;
    const all = restrictSet ? allFiltered.filter((c) => restrictSet.has(c.id)) : allFiltered;
    setTotalFiltered(all.length);
    let combined: Card[];
    if (studyMode === 'free') {
      combined = [...all].sort(() => Math.random() - 0.5);
    } else {
      const settings = await getSettings();
      const now = Date.now();
      if (restrictSet) {
        const due = all.filter((c) => c.repetitions > 0 && c.dueDate <= now)
          .sort((a, b) => a.dueDate - b.dueDate);
        const fresh = all.filter((c) => c.repetitions === 0).slice(0, settings.newPerDay);
        combined = [...due, ...fresh];
      } else {
        const due = await getDueCards(tagExpr);
        const fresh = await getNewCards(tagExpr, settings.newPerDay);
        combined = [...due, ...fresh];
      }
    }
    setQueue(combined);
    setInitialSize(combined.length);
    setPhase('recall');
    setFlipped(false);
  }, [tagExpr, studyMode, studyDeckCardIds]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  const current = queue[0] ?? null;

  useEffect(() => {
    if (!current) { setInterpOpen(false); return; }
    const detected = resolveInterpreter(current);
    if (detected) {
      setInterpLang(detected);
    } else {
      setInterpOpen(false);
    }
  }, [current?.id]);

  const advance = useCallback((updated: Card | null, ok: boolean) => {
    setQueue((q) => q.slice(1));
    setPhase('recall');
    setFlipped(false);
    setInterpOpen(false);
    setSeenCount((n) => n + 1);
    if (ok) setOkCount((n) => n + 1);
    if (updated) bumpRefresh();
  }, [bumpRefresh]);

  const rate = useCallback(async (q: Quality) => {
    if (!current) return;
    const updated = applySm2(current, q);
    await upsertCard(updated);
    await logReview({
      cardId: current.id, ts: Date.now(),
      quality: q, intervalAfter: updated.interval,
    });
    advance(updated, q >= 3);
  }, [current, advance]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!current) return;
      if (phase === 'recall') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault(); setPhase('reveal'); setFlipped(true);
        }
      } else {
        const map: Record<string, Quality> = { '1': 1, '2': 3, '3': 4, '4': 5 };
        if (map[e.key] !== undefined) { e.preventDefault(); rate(map[e.key]); }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [phase, current, rate]);

  if (!current) {
    return (
      <div className="bk-review">
        <div className="bk-review-top">
          <button className="bk-icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" size={18}/></button>
          <div className="bk-review-progress"><i style={{ width: '100%' }}/></div>
        </div>
        <div className="bk-rainbow"></div>
        <div className="bk-rev-empty">
          <h2>{initialSize === 0 && studyMode === 'due'
            ? (studyDeckId ? 'Deck à jour.' : 'Rien à réviser.')
            : 'Session terminée.'}</h2>
          <p>
            {initialSize === 0
              ? (studyDeckId
                ? 'Aucune carte due dans ce deck pour l\'instant.'
                : `Aucune carte due${tagExprText ? ` avec le filtre ${tagExprText}` : ''}.`)
              : `${seenCount} carte${seenCount > 1 ? 's' : ''} vue${seenCount > 1 ? 's' : ''} en ${Math.round((Date.now() - sessionStart) / 1000)} s.`}
          </p>
          <div className="bk-row-actions" style={{ width: '100%', maxWidth: 320 }}>
            {studyMode === 'due' && (
              <button
                className="bk-btn-secondary"
                onClick={() => { setStudyDeck(null, null); setStudyMode('free'); }}
              >S'entraîner librement</button>
            )}
            <button
              className="bk-btn-primary"
              style={{ width: 'auto' }}
              onClick={() => { setStudyDeck(null, null); onClose(); }}
            >Retour</button>
          </div>
        </div>
      </div>
    );
  }

  const done = initialSize - queue.length;
  const progress = initialSize === 0 ? 0 : (done + (phase === 'reveal' ? 0.5 : 0)) / initialSize;
  const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
  const sessionTime = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const successPct = seenCount === 0 ? 0 : Math.round((okCount / seenCount) * 100);
  const detected = resolveInterpreter(current);

  return (
    <div className="bk-review">
      <div className="bk-review-top">
        <button className="bk-icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" size={18}/></button>
        <div className="bk-review-progress"><i style={{ width: `${progress * 100}%` }}/></div>
        <button className="bk-icon-btn" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu"><Icon name="menu" size={18}/></button>
      </div>
      <div className="bk-rainbow"></div>

      {menuOpen && (
        <div className="bk-rev-menu">
          <button onClick={() => { setMenuOpen(false); loadQueue(); }}>
            <Icon name="refresh" size={14}/> Recharger la file
          </button>
          <button onClick={() => { setMenuOpen(false); onEdit(current); }}>
            <Icon name="edit-pen" size={14}/> Modifier la carte
          </button>
          <button onClick={() => { setMenuOpen(false); advance(null, false); }}>
            <Icon name="skip" size={14}/> Passer sans évaluer
          </button>
          <button onClick={() => { setMenuOpen(false); setInterpOpen(true); }}>
            <Icon name="code" size={14}/> Ouvrir l'interpréteur
          </button>
          <div className="sep"></div>
          <button onClick={() => setMenuOpen(false)}>Fermer</button>
        </div>
      )}

      <div style={{ padding: '6px 18px 0' }}>
        <div className="bk-mode-bar" role="tablist">
          <button
            className={studyMode === 'due' ? 'active' : ''}
            onClick={() => setStudyMode('due')}
          >Entrainement quotidien</button>
          <button
            className={studyMode === 'free' ? 'active' : ''}
            onClick={() => setStudyMode('free')}
          >
            Entraînement libre
            {studyMode === 'free' && <span className="bk-mode-chip">libre</span>}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 12, fontSize: 11.5, color: 'var(--ink-mute)', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>
          <span><b style={{ color: 'var(--ink)' }}>{done + 1}</b> / {initialSize}</span>
          {seenCount > 0 && <span>· <b style={{ color: 'var(--ink)' }}>{successPct}%</b> réussite</span>}
          <span style={{ marginLeft: 'auto' }}>{sessionTime}</span>
        </div>
        <MasteryTimeline card={current}/>
      </div>

      <div className="bk-review-stage">
        <div
          className={'bk-flashcard' + (flipped ? ' flipped' : '')}
          onClick={() => {
            if (phase === 'recall') { setPhase('reveal'); setFlipped(true); }
            else setFlipped((f) => !f);
          }}
        >
          <div className="bk-face">
            <div className="corner"></div>
            <div className="face-tag">
              <span>Recto · {current.tags.map((t) => `#${t}`).slice(0, 2).join(' ')}</span>
            </div>
            <div className="face-body">
              <MarkdownRenderer source={current.front}/>
            </div>
            {detected && (
              <div className="interp-cta">
                <button onClick={(e) => { e.stopPropagation(); setInterpOpen(true); }}>
                  <Icon name="code" size={13}/> Ouvrir {languageLabel(detected)}
                </button>
              </div>
            )}
            <div className="face-tags">{current.tags.map((t) => `#${t}`).join(' ')}</div>
          </div>
          <div className="bk-face back">
            <div className="corner"></div>
            <div className="face-tag">
              <span>Verso · {current.tags.map((t) => `#${t}`).slice(0, 2).join(' ')}</span>
            </div>
            <div className="face-body">
              <MarkdownRenderer source={current.back}/>
            </div>
            <div className="face-foot">
              <span>EF {current.easeFactor.toFixed(2)} · int. {current.interval} j</span>
              <span>{current.repetitions} rév · {current.lapses} oubli{current.lapses > 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bk-review-actions">
        {phase === 'recall' ? (
          <>
            <button className="bk-show-answer" onClick={() => { setPhase('reveal'); setFlipped(true); }}>
              Afficher la réponse <span style={{ opacity: .5, fontSize: 12, marginLeft: 6 }}>↵ Espace</span>
            </button>
            <div className="bk-action-strip">
              <button onClick={() => onEdit(current)} title="Modifier">
                <Icon name="edit-pen" size={14}/> Modifier
              </button>
              <button onClick={() => advance(null, false)} title="Passer">
                <Icon name="skip" size={14}/> Passer
              </button>
              {detected && (
                <button
                  className={interpOpen ? 'is-on' : ''}
                  onClick={() => setInterpOpen(true)}
                  title="Interpréteur"
                ><Icon name="code" size={14}/> Code</button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="bk-difficulty">
              {RATING_BUTTONS.map((b) => (
                <button
                  key={b.key}
                  className="bk-diff"
                  data-d={b.key}
                  onClick={() => rate(b.quality)}
                  title={b.helper}
                >
                  <span className="kbd">{b.shortcut}</span>
                  <span>{b.label}</span>
                  <span className="interval">{predictedInterval(current, b.quality)}</span>
                </button>
              ))}
            </div>
            <div className="bk-action-strip">
              <button onClick={() => onEdit(current)} title="Modifier">
                <Icon name="edit-pen" size={14}/> Modifier
              </button>
              <button onClick={() => setFlipped((f) => !f)} title="Retourner">
                <Icon name="refresh" size={14}/> Retourner
              </button>
              <button onClick={() => advance(null, false)} title="Passer sans évaluer">
                <Icon name="arrow-right" size={14}/> Suivante
              </button>
              {detected && (
                <button
                  className={interpOpen ? 'is-on' : ''}
                  onClick={() => setInterpOpen(true)}
                  title="Interpréteur"
                ><Icon name="code" size={14}/> Code</button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="bk-session-strip">
        <div className="lbl">Session</div>
        <div className="dots">
          {Array.from({ length: initialSize }).map((_, i) => (
            <span key={i} className={i < done ? 'done' : i === done ? 'now' : ''}/>
          ))}
        </div>
        <div className="muted">{queue.length} restante{queue.length > 1 ? 's' : ''}{tagExprText ? ` · ${tagExprText}` : ''} · {totalFiltered} total</div>
      </div>

      {interpOpen && (
        <div className="bk-interp-sheet" onClick={() => setInterpOpen(false)}>
          <div className="panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ position: 'relative' }}>
              <div className="handle"></div>
              <div className="handle-row" style={{ visibility: 'hidden' }}>placeholder</div>
            </div>
            <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
              <InterpreterPanel
                card={current}
                initialLanguage={interpLang}
                onClose={() => setInterpOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- MobileApp shell ---------- */
/* ---------- IceDecks (mobile) ---------- */
function DeckGlyph({ deck, size = 44 }: { deck: Deck; size?: number }) {
  const accent = deck.color ?? '#e6178b';
  const initial = deck.icon || (deck.kind === 'auto' ? '#' : deck.name.charAt(0).toUpperCase());
  return (
    <span
      className="bk-deck-glyph"
      style={{
        width: size,
        height: size,
        background: `color-mix(in srgb, ${accent} 20%, var(--card))`,
        color: accent,
        ['--c' as any]: accent,
      }}
    >
      {initial}
    </span>
  );
}

function IceDecksMobile({ onGoToday }: { onGoToday: () => void }) {
  const {
    setStudyDeck, setStudyMode, triggerMobileReview,
    refreshToken, bumpRefresh,
  } = useStore();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [recents, setRecents] = useState<Deck[]>([]);
  const [openDeckId, setOpenDeckId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [tagsAvail, setTagsAvail] = useState<string[]>([]);
  const [stats, setStats] = useState({
    totalCards: 0, totalReviews: 0, mastered: 0,
    dueSession: 0, doneToday: 0,
  });
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [showAllDecks, setShowAllDecks] = useState(false);

  const reload = async () => {
    const [all, rec, t, cards, reviews, settings] = await Promise.all([
      listAllDecks(),
      getRecentDecks(20),
      allTags(),
      allCards(),
      db.reviews.toArray(),
      getSettings(),
    ]);
    setDecks(all);
    setRecents(rec);
    setTagsAvail(t);

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();
    const doneToday = reviews.filter((r) => r.ts >= todayMs).length;
    const mastered = cards.filter((c) => c.repetitions >= 8).length;
    const now = Date.now();
    const due = cards.filter((c) => c.repetitions > 0 && c.dueDate <= now).length;
    const newAvail = Math.min(
      cards.filter((c) => c.repetitions === 0).length,
      settings.newPerDay,
    );
    setStats({
      totalCards: cards.length,
      totalReviews: reviews.length,
      mastered,
      dueSession: due + newAvail,
      doneToday,
    });
  };

  useEffect(() => { reload(); }, [refreshToken]);

  const playDeck = (deck: Deck) => {
    const hasDue = deck.dueCount > 0 || deck.newCount > 0;
    setStudyDeck(deck.id, deck.cards.map((c) => c.id));
    setStudyMode(hasDue ? 'due' : 'free');
    useStore.getState().setTagExpr('', null);
    triggerMobileReview();
  };

  const openCreate = () => {
    setDraftName(''); setDraftTags([]); setCreating(true);
  };

  const createDeck = async () => {
    const id = await createCustomDeck({
      name: draftName.trim() || 'Nouveau deck',
      tagFilters: draftTags,
    });
    setCreating(false);
    await reload();
    setOpenDeckId(`custom:${id}`);
  };

  const onFork = async (deck: Deck) => {
    if (deck.kind !== 'auto') return;
    const id = await forkAutoDeck(deck.name);
    await reload();
    setOpenDeckId(`custom:${id}`);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decks
      .filter((d) =>
        !q
          || d.name.toLowerCase().includes(q)
          || d.tags.some((t) => t.toLowerCase().includes(q)),
      );
  }, [decks, search]);

  const opened = openDeckId ? decks.find((d) => d.id === openDeckId) ?? null : null;

  const level = Math.max(1, Math.floor(stats.totalReviews / 100) + 1);
  const xpInLevel = stats.totalReviews % 100;
  const xpNext = level * 100;
  const totalSession = stats.dueSession + stats.doneToday;
  const sessionDots = 4;
  const filledDots = totalSession === 0
    ? 0
    : Math.min(sessionDots, Math.round((stats.doneToday / totalSession) * sessionDots));

  const recentVisible = showAllRecent ? recents : recents.slice(0, 3);
  const decksVisible = showAllDecks ? filtered : filtered.slice(0, 4);

  return (
    <div className="bk-page bk-decks-page">
      <h1 className="bk-decks-h1">Decks</h1>
      <p className="bk-decks-sub">Générés automatiquement par<br />tags + decks personnalisés</p>

      <div className="bk-decks-stats">
        <div className="bk-decks-stat-card">
          <div className="lvl-hex"><span>{level}</span></div>
          <div className="lvl-info">
            <div className="lvl-name">Niveau {level}</div>
            <div className="lvl-xp">XP {stats.totalReviews}/{xpNext}</div>
            <div className="lvl-bar"><i style={{ width: `${(xpInLevel / 100) * 100}%` }} /></div>
          </div>
          <div className="lvl-chips">
            <span className="lvl-chip"><span className="cdot star"></span>{stats.totalCards}</span>
            <span className="lvl-chip"><span className="cdot gem"></span>{stats.mastered}</span>
          </div>
        </div>

        <button className="bk-decks-stat-card challenge" onClick={onGoToday}>
          <div className="ch-icon">🎯</div>
          <div className="ch-info">
            <div className="ch-name">Défi du jour</div>
            <div className="ch-count">{stats.dueSession} cartes</div>
            <div className="ch-dots">
              {Array.from({ length: sessionDots }).map((_, i) => (
                <span key={i} className={'cdot' + (i < filledDots ? ' on' : '')}></span>
              ))}
            </div>
          </div>
          <span className="ch-chev"><Icon name="chevron" size={14} /></span>
        </button>
      </div>

      <div className="bk-decks-bar">
        <div className="bk-decks-search">
          <Icon name="search" size={14} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un deck…"
          />
        </div>
      </div>

      {recents.length > 0 && (
        <div className="bk-decks-block recent">
          <div className="bk-decks-section-h">
            <h3><span className="dot-ic"><Icon name="home" size={14} /></span> Decks à réviser</h3>
            {recents.length > 3 && (
              <button className="see-all" onClick={() => setShowAllRecent((v) => !v)}>
                {showAllRecent ? 'Réduire' : 'Voir tout'} <Icon name="chevron" size={12} />
              </button>
            )}
          </div>
          <ul className="bk-decks-rev-list">
            {recentVisible.map((d) => {
              const xp = d.cards.length * 10;
              const tag = d.tags[0];
              return (
                <li
                  key={d.id}
                  className="bk-deck-row"
                  onClick={() => setOpenDeckId(d.id)}
                  role="button"
                  tabIndex={0}
                >
                  <DeckGlyph deck={d} size={42} />
                  <div className="row-body">
                    <div className="row-title">
                      <span className="ttl">{d.kind === 'auto' ? `#${d.name}` : d.name}</span>
                      {tag && tag !== d.name && <span className="row-tag">{tag}</span>}
                    </div>
                    <div className="row-meta">
                      <span className="xp">{xp} XP</span>
                      <div className="row-bar">
                        <i style={{ width: `${d.masteryPct}%`, background: d.color }} />
                      </div>
                      {d.streak > 0 && (
                        <span className="row-streak"><Icon name="flame" size={11} />{d.streak}j</span>
                      )}
                    </div>
                  </div>
                  <span className="row-count"><Icon name="deck" size={13} />{d.cards.length}</span>
                  <Icon name="chevron" size={14} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="bk-decks-block">
        <div className="bk-decks-section-h">
          <h3><span className="dot-ic"><Icon name="sparkle" size={14} /></span> Decks</h3>
          {filtered.length > 4 && (
            <button className="see-all" onClick={() => setShowAllDecks((v) => !v)}>
              {showAllDecks ? 'Réduire' : 'Voir tout'} <Icon name="chevron" size={12} />
            </button>
          )}
        </div>
        {decksVisible.length === 0 ? (
          <div className="bk-card" style={{ textAlign: 'center', color: 'var(--ink-mute)', padding: 22 }}>
            Aucun deck trouvé.
          </div>
        ) : (
          <div className="bk-decks-list">
            {decksVisible.map((d) => {
              const xp = d.cards.length * 10;
              const tag = d.tags[0];
              return (
                <div
                  key={d.id}
                  className="bk-deck-card"
                  onClick={() => setOpenDeckId(d.id)}
                  role="button"
                  tabIndex={0}
                  style={{ ['--c' as any]: d.color }}
                >
                  <DeckGlyph deck={d} size={48} />
                  <div className="dc-body">
                    <div className="dc-title">
                      {d.kind === 'auto' ? `#${d.name}` : d.name}
                    </div>
                    {tag && tag !== d.name && (
                      <span className="dc-tag" style={{ background: `color-mix(in srgb, ${d.color} 18%, transparent)`, color: d.color }}>
                        {tag}
                      </span>
                    )}
                    <div className="dc-meta">
                      <span className="xp" style={{ color: d.color }}>{xp} XP</span>
                      <div className="dc-bar">
                        <i style={{ width: `${d.masteryPct}%`, background: d.color }} />
                      </div>
                    </div>
                    {d.streak > 0 && (
                      <div className="dc-streak">
                        <Icon name="flame" size={12} /> Série : {d.streak}j
                      </div>
                    )}
                  </div>
                  <div className="dc-side">
                    <div className="dc-count"><Icon name="deck" size={13} />{d.cards.length}</div>
                    <button
                      className="dc-play"
                      onClick={(e) => { e.stopPropagation(); playDeck(d); }}
                      style={{ background: d.color }}
                      disabled={d.cards.length === 0}
                    >
                      Jouer <Icon name="play" size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button className="bk-decks-create" onClick={openCreate}>
        <span className="plus-circle"><Icon name="plus" size={16} /></span>
        + Créer un deck
      </button>

      {opened && (
        <DeckModal
          deck={opened}
          onClose={() => setOpenDeckId(null)}
          onPlay={(d) => { setOpenDeckId(null); playDeck(d); }}
          onFork={onFork}
          onChanged={async () => { await reload(); bumpRefresh(); }}
        />
      )}

      {creating && (
        <div className="deck-modal-scrim" role="dialog" aria-modal="true" onClick={() => setCreating(false)}>
          <div className="deck-modal create" onClick={(e) => e.stopPropagation()}>
            <header className="dm-head">
              <h2 className="dm-title">Nouveau deck</h2>
              <button className="icon" onClick={() => setCreating(false)} aria-label="Fermer">
                <Icon name="close" size={16} />
              </button>
            </header>
            <label className="dm-field">
              <span>Nom</span>
              <input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Mon deck d'algorithmes"
                autoFocus
              />
            </label>
            <div className="dm-field">
              <span>Tags inclus (optionnel)</span>
              <div className="tag-builder-row picker">
                {tagsAvail.map((t) => (
                  <span
                    key={t}
                    className={'chip clickable' + (draftTags.includes(t) ? ' on' : '')}
                    onClick={() => setDraftTags((d) => d.includes(t) ? d.filter((x) => x !== t) : [...d, t])}
                  >
                    #{t}
                  </span>
                ))}
                {tagsAvail.length === 0 && <span style={{ color: 'var(--ink-mute)', fontSize: 13 }}>Aucun tag pour l'instant.</span>}
              </div>
            </div>
            <div className="dm-actions">
              <button className="primary" onClick={createDeck}>
                <Icon name="arrow-right" size={13} /> Créer
              </button>
              <button onClick={() => setCreating(false)}>Annuler</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function MobileApp() {
  const { setStudyMode, refreshToken, mobileReviewTrigger, setStudyDeck } = useStore();
  const [tab, setTab] = useState<Tab>('home');
  const [reviewing, setReviewing] = useState(false);
  const [editing, setEditing] = useState<Card | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    if (mobileReviewTrigger > 0) setReviewing(true);
  }, [mobileReviewTrigger]);

  // Onboarding gate (first-launch)
  useEffect(() => {
    if (showOnboarding !== null) return;
    getSettings().then((s) => setShowOnboarding(!s.onboardingComplete));
  }, [showOnboarding, refreshToken]);

  const closeOnboarding = async () => {
    await updateSettings({ onboardingComplete: true });
    setShowOnboarding(false);
  };

  const startStudy = (mode: 'due' | 'free') => {
    useStore.getState().setTagExpr('', null);
    setStudyDeck(null, null);
    setStudyMode(mode);
    setReviewing(true);
  };

  const openCardForEdit = async (id: string) => {
    const all = await allCards();
    const c = all.find((x) => x.id === id);
    if (c) setEditing(c);
  };

  const handleNew = () => {
    const c = newCard({ tags: ['Bankiz'] });
    upsertCard(c).then(() => setEditing(c));
  };

  let body: JSX.Element;
  if (editing) {
    body = (
      <AtelierEditor
        card={editing}
        onBack={() => setEditing(null)}
        onDeleted={() => setEditing(null)}
      />
    );
  } else if (tab === 'home') {
    body = (
      <HomeScreen
        onStart={() => startStudy('due')}
        onFreeStart={() => startStudy('free')}
        onOpenTag={(t) => {
          useStore.getState().setTagExpr(`#${t}`, parseTagExpr(`#${t}`));
          setTab('atelier');
        }}
        onGoAtelier={() => setTab('atelier')}
      />
    );
  } else if (tab === 'atelier') {
    body = <AtelierScreen onOpenCard={(c) => setEditing(c)} onNew={handleNew}/>;
  } else if (tab === 'icedecks') {
    body = <IceDecksMobile onGoToday={() => setTab('home')} />;
  } else if (tab === 'stats') {
    body = <StatsScreen onPlayDeck={(d) => {
      const hasDue = d.dueCount > 0 || d.newCount > 0;
      setStudyDeck(d.id, d.cards.map((c) => c.id));
      setStudyMode(hasDue ? 'due' : 'free');
      useStore.getState().setTagExpr('', null);
      setReviewing(true);
    }}/>;
  } else {
    body = <SettingsScreen onRestartOnboarding={() => setShowOnboarding(true)}/>;
  }

  return (
    <div className="bk-app">
      <TopBar
        showBack={!!editing}
        onBack={() => setEditing(null)}
        title={editing ? 'Modifier' : undefined}
      />
      <div className="bk-body" key={tab + (editing ? '-edit' : '')}>{body}</div>
      <BottomNav active={tab} onChange={(t) => { setEditing(null); setTab(t); }}/>
      {reviewing && (
        <ReviewSession
          onClose={() => setReviewing(false)}
          onEdit={(c) => { setReviewing(false); setEditing(c); setTab('atelier'); }}
        />
      )}
      {showOnboarding && <Onboarding onClose={closeOnboarding}/>}
    </div>
  );
}
