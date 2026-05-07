import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { applySm2, type Quality } from '../srs/sm2';
import type { Card } from '../db/schema';
import { upsertCard, getDueCards, getNewCards, filterByExpr } from '../db/queries';
import { getSettings, logReview } from '../db/schema';
import { MarkdownRenderer } from '../markdown/Renderer';
import { RatingButtons } from '../components/RatingButtons';
import { MasteryTimeline } from '../components/MasteryTimeline';
import { ProgressRing } from '../components/ProgressRing';
import { IconEdit, IconRefresh, IconSkip, IconArrowRight } from '../components/Icons';
import { InterpreterPanel } from '../components/InterpreterPanel';
import { PeaceSticker, SpiralSticker } from '../components/Decorations';
import {
  INTERPRETERS,
  resolveInterpreter,
  type RunLanguage,
} from '../components/interpreter';

type Phase = 'recall' | 'reveal';
type Mode = 'due' | 'free';

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function StudyView() {
  const { tagExpr, tagExprText, bumpRefresh, setView, selectCard, studyMode: mode, setStudyMode: setMode, studyDeckCardIds, studyDeckId, setStudyDeck } = useStore();
  const [queue, setQueue] = useState<Card[]>([]);
  const [phase, setPhase] = useState<Phase>('recall');
  const [current, setCurrent] = useState<Card | null>(null);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [initialQueueSize, setInitialQueueSize] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelLang, setPanelLang] = useState<RunLanguage>('python');
  const [flippedToFront, setFlippedToFront] = useState(false);

  const loadQueue = useCallback(async () => {
    const allFiltered = await filterByExpr(tagExpr);
    const restrictSet = studyDeckCardIds ? new Set(studyDeckCardIds) : null;
    const all = restrictSet
      ? allFiltered.filter((c) => restrictSet.has(c.id))
      : allFiltered;
    setTotalFiltered(all.length);
    let combined: Card[];
    if (mode === 'free') {
      combined = shuffle(all);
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
    setInitialQueueSize(combined.length);
    setCurrent(combined[0] ?? null);
    setPhase('recall');
  }, [tagExpr, mode, studyDeckCardIds]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  useEffect(() => {
    if (!current) return;
    const detected = resolveInterpreter(current);
    if (detected) {
      setPanelLang(detected);
      setPanelOpen(true);
    } else {
      setPanelOpen(false);
    }
  }, [current?.id]);

  const togglePanel = () => setPanelOpen((p) => !p);

  const advance = useCallback((updated: Card | null) => {
    setQueue((q) => {
      const rest = q.slice(1);
      setCurrent(rest[0] ?? null);
      return rest;
    });
    setPhase('recall');
    setFlippedToFront(false);
    if (updated) bumpRefresh();
  }, [bumpRefresh]);

  const rate = useCallback(async (q: Quality) => {
    if (!current) return;
    const updated = applySm2(current, q);
    await upsertCard(updated);
    await logReview({
      cardId: current.id,
      ts: Date.now(),
      quality: q,
      intervalAfter: updated.interval,
    });
    advance(updated);
  }, [current, advance]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (phase !== 'recall') return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setPhase('reveal');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [phase]);

  const startEdit = () => {
    if (!current) return;
    selectCard(current.id);
    setView('browse');
  };

  const switchToFree = () => {
    setStudyDeck(null, null);
    setMode('free');
  };
  const switchToDue = () => setMode('due');
  const exitDeck = () => {
    setStudyDeck(null, null);
    setView('today');
  };

  const done = initialQueueSize - queue.length;
  const stats = useMemo(
    () => mode === 'due'
      ? `${queue.length} restante${queue.length > 1 ? 's' : ''}${tagExprText ? ` · filtre ${tagExprText}` : ''}`
      : `Entraînement libre — ${queue.length} / ${totalFiltered}`,
    [queue, totalFiltered, mode, tagExprText],
  );

  const ModeBar = () => (
    <div className="mode-bar">
      <button
        className={mode === 'due' ? 'active' : ''}
        onClick={switchToDue}
        title="Ne montre que les cartes dont l'échéance est atteinte"
      >
        Entrainement quotidien
      </button>
      <button
        className={mode === 'free' ? 'active' : ''}
        onClick={switchToFree}
        title="Parcourt toutes les cartes filtrées, sans tenir compte de l'échéance"
      >
        Entraînement libre
      </button>
      <button className="ghost icon" onClick={loadQueue} title="Recharger la file" aria-label="Recharger">
        <IconRefresh size={14} />
      </button>
    </div>
  );

  // --- empty state ---
  if (!current) {
    return (
      <div className="study">
        <div style={{ width: 'min(640px, 100%)' }}><ModeBar /></div>
        <div className="empty">
          <SpiralSticker className="empty-spiral" size={140} />
          {mode === 'due' ? (
            <>
              <PeaceSticker size={68} style={{ marginBottom: 12 }} />
              <h2>{studyDeckId ? 'Deck à jour.' : 'Rien à réviser.'}</h2>
              <p>
                {studyDeckId
                  ? 'Aucune carte due dans ce deck pour l\'instant. Reviens plus tard ou entraîne-toi librement sur toutes tes cartes.'
                  : `Aucune carte due pour l'instant${tagExprText ? ` avec le filtre ${tagExprText}` : ''}. La prochaine échéance viendra en son temps.`}
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
                <button className="primary" onClick={switchToFree}>S'entraîner librement</button>
                <button onClick={exitDeck}>{studyDeckId ? 'Quitter le deck' : "Retour à l'accueil"}</button>
              </div>
            </>
          ) : (
            <>
              <h2>Aucune carte</h2>
              <p>Aucune carte ne correspond au filtre actuel.</p>
              <p style={{ fontSize: 13 }}>
                Crée des cartes dans la <b>Bibliothèque</b> ou ajuste le filtre de tags.
              </p>
              <button onClick={loadQueue} style={{ marginTop: 10 }}>Actualiser</button>
            </>
          )}
        </div>
      </div>
    );
  }

  // --- study session ---
  const revealedPhase = phase === 'reveal';
  const showBack = revealedPhase && !flippedToFront;
  return (
    <div className={`study-shell${panelOpen ? ' with-panel' : ''}`}>
    <div className={`study${panelOpen ? ' with-panel' : ''}`}>
      <div style={{ width: 'min(640px, 100%)' }}>
        <ModeBar />
        <div className="session-head">
          <ProgressRing done={done} total={initialQueueSize || 1} />
          <div className="session-stats">
            <div className="count">{stats}</div>
            <div className="sub">
              {mode === 'due'
                ? 'Cartes dont l\'échéance est atteinte'
                : 'Parcours libre, l\'échéance n\'est pas affectée'}
            </div>
          </div>
        </div>
      </div>

      <MasteryTimeline card={current} />

      <div className="flip-scene">
        <div className={`flip-card ${showBack ? 'revealed' : ''}`}>
          <div className="flip-face front">
            <div className="face-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>
                Recto — essaie de te souvenir
                {mode === 'free' && <span className="mode-chip">mode libre</span>}
              </span>
              {phase === 'reveal' && flippedToFront && (
                <button
                  className="ghost icon-only"
                  style={{ margin: '-4px', padding: '4px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlippedToFront(false);
                  }}
                  title="Faire pivoter au verso"
                >
                  <IconRefresh size={14} />
                </button>
              )}
            </div>
            <div className="card-body">
              <MarkdownRenderer source={current.front} />
            </div>
            <div className="tags">
              {current.tags.map((t) => `#${t}`).join(' ')}
            </div>
          </div>
          <div className="flip-face back">
            <div className="face-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Verso — la réponse</span>
              {phase === 'reveal' && (
                <button
                  className="ghost icon-only"
                  style={{ margin: '-4px', padding: '4px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setFlippedToFront(true);
                  }}
                  title="Faire pivoter au recto"
                >
                  <IconRefresh size={14} />
                </button>
              )}
            </div>
            <div className="card-body">
              <MarkdownRenderer source={current.back} />
            </div>
            <div className="tags">
              {current.tags.map((t) => `#${t}`).join(' ')}
            </div>
          </div>
        </div>
      </div>

      <div className="actions">
        {!revealedPhase ? (
          <>
            <button className="primary" onClick={() => setPhase('reveal')}>
              Afficher la réponse <span className="kbd-inline">↵</span>
            </button>
            <button onClick={startEdit}>
              <IconEdit size={14} /> Modifier
            </button>
            <button className="ghost" onClick={() => advance(null)} title="Passer cette carte sans l'évaluer">
              <IconSkip size={14} /> Passer
            </button>
          </>
        ) : (
          <RatingButtons card={current} onRate={rate} />
        )}
      </div>

      {revealedPhase && (
        <div className="actions" style={{ marginTop: 4 }}>
          <button className="ghost" onClick={startEdit}>
            <IconEdit size={14} /> Modifier la carte
          </button>
          <button className="ghost" onClick={() => advance(null)} title="Ne pas évaluer, passer à la suivante">
            Suivante sans évaluer <IconArrowRight size={14} />
          </button>
        </div>
      )}

      <div className="actions" style={{ marginTop: 4 }}>
        <button
          className={`ghost${panelOpen ? ' active' : ''}`}
          onClick={togglePanel}
          title="Afficher / masquer l'interpréteur de code"
        >
          {panelOpen ? '⟨ Fermer interpréteur' : '⟩ Interpréteur de code'}
        </button>
      </div>

    </div>
    {panelOpen && (
      <InterpreterPanel
        card={current}
        initialLanguage={panelLang}
        onClose={() => setPanelOpen(false)}
      />
    )}
    </div>
  );
}
