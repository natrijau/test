import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { allCards, allTags } from '../db/queries';
import { db, getSettings, type Card } from '../db/schema';
import {
  createCustomDeck,
  deleteCustomDeck,
  forkAutoDeck,
  getRecentDecks,
  listAllDecks,
  rawCustomId,
  updateCustomDeck,
  type Deck,
} from '../decks/queries';
import { computeLevel, dailyChallenge } from '../gamification';
import {
  IconPlay,
  IconPlus,
  IconEdit,
  IconClose,
  IconSparkle,
  IconTrash,
  IconSearch,
  IconArrowRight,
  IconFlame,
} from '../components/Icons';

function cardTitle(c: Card): string {
  const firstLine = c.front.split('\n').find((l) => l.trim().length > 0) ?? '(carte vide)';
  return firstLine.replace(/[#*_`~$]/g, '').slice(0, 80) || '(carte vide)';
}

function DeckGlyph({ deck, size = 60 }: { deck: Deck; size?: number }) {
  const accent = deck.color ?? '#E84A8E';
  const initial = deck.icon || (deck.kind === 'auto' ? '#' : deck.name.charAt(0).toUpperCase());
  return (
    <span
      className="dt-glyph"
      style={{
        width: size,
        height: size,
        background: `color-mix(in srgb, ${accent} 18%, var(--panel))`,
        color: accent,
        borderColor: `color-mix(in srgb, ${accent} 28%, transparent)`,
      }}
    >
      {initial}
    </span>
  );
}

function DeckTile({ deck, onOpen, onPlay }: { deck: Deck; onOpen: () => void; onPlay: () => void }) {
  const total = deck.cards.length;
  const xp = total * 10;
  const tag = deck.tags[0];
  return (
    <div
      className="deck-tile"
      style={{ ['--c' as any]: deck.color }}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
    >
      <DeckGlyph deck={deck} />
      <div className="dt-body">
        <div className="dt-title">{deck.kind === 'auto' ? `#${deck.name}` : deck.name}</div>
        {tag && tag !== deck.name && (
          <span
            className="dt-tag"
            style={{
              background: `color-mix(in srgb, ${deck.color} 16%, transparent)`,
              color: deck.color,
            }}
          >
            {tag}
          </span>
        )}
        <div className="dt-meta">
          <span className="dt-xp" style={{ color: deck.color }}>{xp} XP</span>
          <div className="dt-bar"><i style={{ width: `${deck.masteryPct}%`, background: deck.color }} /></div>
        </div>
        <div className="dt-foot">
          {deck.streak > 0 ? (
            <span className="dt-streak"><IconFlame size={12} /> Série : {deck.streak}j</span>
          ) : (
            <span className="dt-streak quiet">{deck.masteryPct}% maîtrisé</span>
          )}
          <span className="dt-count">📋 {total}</span>
        </div>
      </div>
      <button
        className="dt-play"
        onClick={(e) => { e.stopPropagation(); onPlay(); }}
        disabled={total === 0}
        aria-label={`Jouer ${deck.name}`}
      >
        Jouer <IconPlay size={11} />
      </button>
    </div>
  );
}

export function DeckModal({
  deck,
  onClose,
  onPlay,
  onChanged,
  onFork,
}: {
  deck: Deck;
  onClose: () => void;
  onPlay: (deck: Deck) => void;
  onChanged: () => void;
  onFork: (deck: Deck) => void;
}) {
  const isCustom = deck.kind === 'custom';
  const [name, setName] = useState(deck.name);
  const [icon, setIcon] = useState(deck.icon ?? '');
  const [color, setColor] = useState(deck.color ?? '');
  const [tagDraft, setTagDraft] = useState('');
  const [tagFilters, setTagFilters] = useState<string[]>(deck.tags);
  const [includedIds, setIncludedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [allCardsList, setAllCardsList] = useState<Card[]>([]);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    (async () => setAllCardsList(await allCards()))();
    if (isCustom) {
      import('../db/schema').then(async ({ db }) => {
        const stored = await db.customDecks.get(rawCustomId(deck.id));
        if (stored) {
          setIncludedIds(stored.includedCardIds);
          setExcludedIds(stored.excludedCardIds);
          setTagFilters(stored.tagFilters);
        }
      });
    }
  }, [deck.id, isCustom]);

  // Live preview of the deck content based on local edits.
  const previewCards = useMemo(() => {
    if (!isCustom) return deck.cards;
    if (allCardsList.length === 0) return deck.cards;
    const excl = new Set(excludedIds);
    const result = new Map<string, Card>();
    if (tagFilters.length > 0) {
      const tagSet = new Set(tagFilters);
      for (const c of allCardsList) {
        if (excl.has(c.id)) continue;
        if (c.tags.some((t) => tagSet.has(t))) result.set(c.id, c);
      }
    }
    for (const id of includedIds) {
      if (excl.has(id)) continue;
      const c = allCardsList.find((x) => x.id === id);
      if (c) result.set(id, c);
    }
    return [...result.values()];
  }, [allCardsList, tagFilters, includedIds, excludedIds, isCustom, deck.cards]);

  const deckCardIds = useMemo(() => new Set(previewCards.map((c) => c.id)), [previewCards]);

  const save = async () => {
    if (!isCustom) return;
    await updateCustomDeck(rawCustomId(deck.id), {
      name: name.trim() || deck.name,
      icon: icon || undefined,
      color: color || undefined,
      tagFilters,
      includedCardIds: includedIds,
      excludedCardIds: excludedIds,
    });
    onChanged();
  };

  const addTag = () => {
    const t = tagDraft.replace(/^#/, '').trim();
    if (!t) return;
    if (!tagFilters.includes(t)) setTagFilters([...tagFilters, t]);
    setTagDraft('');
  };

  const removeTag = (t: string) => setTagFilters(tagFilters.filter((x) => x !== t));

  const removeCard = (id: string) => {
    if (!isCustom) return;
    if (includedIds.includes(id)) {
      setIncludedIds(includedIds.filter((x) => x !== id));
    } else {
      setExcludedIds([...excludedIds, id]);
    }
  };

  const addCard = (id: string) => {
    if (!isCustom) return;
    if (excludedIds.includes(id)) {
      setExcludedIds(excludedIds.filter((x) => x !== id));
    } else if (!includedIds.includes(id)) {
      setIncludedIds([...includedIds, id]);
    }
  };

  const onDelete = async () => {
    if (!isCustom) return;
    if (!confirm(`Supprimer le deck "${deck.name}" ?`)) return;
    await deleteCustomDeck(rawCustomId(deck.id));
    onChanged();
    onClose();
  };

  const candidateCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCardsList
      .filter((c) => !deckCardIds.has(c.id))
      .filter((c) =>
        !q
          || cardTitle(c).toLowerCase().includes(q)
          || c.tags.some((t) => t.toLowerCase().includes(q)),
      )
      .slice(0, 30);
  }, [allCardsList, deckCardIds, search]);

  return (
    <div className="deck-modal-scrim" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="deck-modal" onClick={(e) => e.stopPropagation()} style={{ ['--deck-accent' as any]: color || deck.color }}>
        <header className="dm-head">
          <div className="dm-title-wrap">
            {isCustom ? (
              <input
                className="dm-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nom du deck"
              />
            ) : (
              <h2 className="dm-title">#{deck.name}</h2>
            )}
            <div className="dm-sub">
              <span>{previewCards.length} carte{previewCards.length > 1 ? 's' : ''}</span>
              <span>·</span>
              <span>{deck.masteryPct}% maîtrisé</span>
              {deck.dueCount > 0 && <><span>·</span><span className="due">{deck.dueCount} due</span></>}
              {deck.newCount > 0 && <><span>·</span><span className="new">{deck.newCount} nouv.</span></>}
              {deck.streak > 0 && <><span>·</span><span className="streak">🔥 {deck.streak}j</span></>}
            </div>
          </div>
          <button className="icon" onClick={onClose} aria-label="Fermer"><IconClose size={16} /></button>
        </header>

        {isCustom && (
          <div className="dm-meta-row">
            <label className="dm-field">
              <span>Icône</span>
              <input
                className="dm-icon-input"
                value={icon}
                onChange={(e) => setIcon(e.target.value.slice(0, 2))}
                placeholder="❄️"
              />
            </label>
            <label className="dm-field">
              <span>Couleur</span>
              <input
                type="color"
                value={color || '#E84A8E'}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <div className="dm-field tag-builder">
              <span>Tags inclus</span>
              <div className="tag-builder-row">
                {tagFilters.map((t) => (
                  <span key={t} className="chip removable" onClick={() => removeTag(t)}>
                    #{t} <IconClose size={10} />
                  </span>
                ))}
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  placeholder="ajouter un tag…"
                />
              </div>
            </div>
          </div>
        )}

        <div className="dm-actions">
          <button
            className="primary"
            onClick={() => onPlay({ ...deck, cards: previewCards })}
            disabled={previewCards.length === 0}
          >
            <IconPlay size={13} /> Jouer le deck
          </button>
          {!isCustom && (
            <button onClick={() => onFork(deck)}>
              <IconEdit size={13} /> Forker (perso)
            </button>
          )}
          {isCustom && (
            <>
              <button className="primary ghost" onClick={save}>
                <IconSparkle size={13} /> Enregistrer
              </button>
              <button className="danger" onClick={onDelete}>
                <IconTrash size={13} /> Supprimer
              </button>
            </>
          )}
        </div>

        <section className="dm-cards">
          <header className="dm-section-h">
            <h4>Cartes ({previewCards.length})</h4>
          </header>
          {previewCards.length === 0 && (
            <p className="muted">Aucune carte dans ce deck.</p>
          )}
          <ul className="dm-card-list">
            {previewCards.map((c) => (
              <li key={c.id} className="dm-card-item">
                <div className="ttl">{cardTitle(c)}</div>
                <div className="meta">
                  {c.tags.slice(0, 4).map((t) => <span key={t} className="chip">#{t}</span>)}
                  {c.tags.length > 4 && <span className="chip">+{c.tags.length - 4}</span>}
                </div>
                {isCustom && (
                  <button
                    className="icon"
                    onClick={() => removeCard(c.id)}
                    title="Retirer du deck"
                    aria-label="Retirer"
                  >
                    <IconClose size={13} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {isCustom && (
          <section className="dm-add">
            <button className="ghost wide" onClick={() => setAdding((v) => !v)}>
              <IconPlus size={13} /> {adding ? 'Fermer' : 'Ajouter des cartes'}
            </button>
            {adding && (
              <div className="dm-add-body">
                <div className="dm-search">
                  <IconSearch size={14} />
                  <input
                    placeholder="Chercher une carte…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <ul className="dm-card-list candidates">
                  {candidateCards.map((c) => (
                    <li key={c.id} className="dm-card-item">
                      <div className="ttl">{cardTitle(c)}</div>
                      <div className="meta">
                        {c.tags.slice(0, 3).map((t) => <span key={t} className="chip">#{t}</span>)}
                      </div>
                      <button className="icon" onClick={() => addCard(c.id)} aria-label="Ajouter">
                        <IconPlus size={13} />
                      </button>
                    </li>
                  ))}
                  {candidateCards.length === 0 && (
                    <li className="muted" style={{ padding: 12 }}>Aucune carte.</li>
                  )}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

export function IceDecksView() {
  const { setStudyDeck, setStudyMode, setView, refreshToken, bumpRefresh } = useStore();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [recents, setRecents] = useState<Deck[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tagsAvail, setTagsAvail] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [showAllDecks, setShowAllDecks] = useState(false);
  const [stats, setStats] = useState({
    totalCards: 0, totalReviews: 0, mastered: 0,
    dueSession: 0, doneToday: 0,
  });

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

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter((d) =>
      d.name.toLowerCase().includes(q) || d.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [decks, search]);

  const recentVisible = showAllRecent ? recents : recents.slice(0, 4);
  const decksVisible = showAllDecks ? filteredDecks : filteredDecks.slice(0, 8);

  const opened = openId ? decks.find((d) => d.id === openId) ?? null : null;

  const playDeck = (deck: Deck) => {
    const ids = deck.cards.map((c) => c.id);
    const hasDue = deck.dueCount > 0 || deck.newCount > 0;
    setStudyDeck(deck.id, ids);
    setStudyMode(hasDue ? 'due' : 'free');
    useStore.getState().setTagExpr('', null);
    useStore.getState().triggerMobileReview();
    setView('study');
  };

  const onFork = async (deck: Deck) => {
    if (deck.kind !== 'auto') return;
    const id = await forkAutoDeck(deck.name);
    await reload();
    setOpenId(`custom:${id}`);
  };

  const createDeck = async () => {
    const id = await createCustomDeck({
      name: draftName.trim() || 'Nouveau deck',
      tagFilters: draftTags,
    });
    setCreating(false);
    setDraftName('');
    setDraftTags([]);
    await reload();
    setOpenId(`custom:${id}`);
  };

  const toggleDraftTag = (t: string) => {
    setDraftTags((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]));
  };

  const lvl = computeLevel(stats.totalReviews);
  const challenge = dailyChallenge({
    dueCount: stats.dueSession,
    newAvail: 0,
    doneToday: stats.doneToday,
  });

  return (
    <div className="icedecks">
      <header className="ice-banner">
        <div className="ice-headline">
          <h1 className="ice-title-solid">Decks</h1>
          <p className="ice-sub">Générés automatiquement par tags + decks personnalisés</p>
        </div>
        <div className="ice-gamif">
          <div className="gamif-card lvl-card">
            <div className="lvl-hex"><span>{lvl.level}</span></div>
            <div className="lvl-info">
              <div className="lvl-name">Niveau {lvl.level}</div>
              <div className="lvl-xp">XP {lvl.xpTotal}/{lvl.level * lvl.xpForLevel}</div>
              <div className="lvl-bar"><i style={{ width: `${lvl.pct * 100}%` }} /></div>
            </div>
            <div className="lvl-chips">
              <span className="lvl-chip"><span className="cdot star" />{stats.totalCards}</span>
              <span className="lvl-chip"><span className="cdot gem" />{stats.mastered}</span>
            </div>
          </div>
          <button
            className="gamif-card challenge"
            onClick={() => setView('today')}
            aria-label="Voir le défi du jour"
          >
            <div className="ch-icon">🎯</div>
            <div className="ch-info">
              <div className="ch-name">Défi du jour</div>
              <div className="ch-count">{challenge.target} cartes</div>
              <div className="ch-dots">
                {Array.from({ length: challenge.dots }).map((_, i) => (
                  <span key={i} className={'cdot' + (i < challenge.filled ? ' on' : '')} />
                ))}
              </div>
            </div>
            <span className="ch-chev"><IconArrowRight size={14} /></span>
          </button>
        </div>
      </header>

      <div className="ice-search-row">
        <div className="dm-search wide">
          <IconSearch size={14} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un deck…"
          />
        </div>
      </div>

      {recents.length > 0 && (
        <section className="ice-panel">
          <header className="ice-panel-h">
            <h2><span className="ph-ic auto"><IconFlame size={14} /></span> À réviser</h2>
            {recents.length > 4 && (
              <button className="see-all" onClick={() => setShowAllRecent((v) => !v)}>
                {showAllRecent ? 'Réduire' : 'Voir tout'} <IconArrowRight size={12} />
              </button>
            )}
          </header>
          <div className="deck-tile-grid">
            {recentVisible.map((d) => (
              <DeckTile key={d.id} deck={d} onOpen={() => setOpenId(d.id)} onPlay={() => playDeck(d)} />
            ))}
          </div>
        </section>
      )}

      <section className="ice-panel">
        <header className="ice-panel-h">
          <h2><span className="ph-ic perso"><IconSparkle size={14} /></span> Decks</h2>
          {filteredDecks.length > 8 && (
            <button className="see-all" onClick={() => setShowAllDecks((v) => !v)}>
              {showAllDecks ? 'Réduire' : 'Voir tout'} <IconArrowRight size={12} />
            </button>
          )}
        </header>
        {filteredDecks.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center', padding: '12px 0 4px' }}>
            Aucun deck trouvé. Ajoute des tags à tes cartes ou crée un deck personnalisé.
          </p>
        ) : (
          <div className="deck-tile-grid">
            {decksVisible.map((d) => (
              <DeckTile key={d.id} deck={d} onOpen={() => setOpenId(d.id)} onPlay={() => playDeck(d)} />
            ))}
            <button className="deck-create-tile" onClick={() => setCreating(true)}>
              <span className="dct-circle"><IconPlus size={18} /></span>
              <span className="dct-label">+ Créer un deck</span>
            </button>
          </div>
        )}
      </section>

      {opened && (
        <DeckModal
          deck={opened}
          onClose={() => setOpenId(null)}
          onPlay={(d) => { setOpenId(null); playDeck(d); }}
          onFork={onFork}
          onChanged={async () => {
            await reload();
            bumpRefresh();
          }}
        />
      )}

      {creating && (
        <div className="deck-modal-scrim" role="dialog" aria-modal="true" onClick={() => setCreating(false)}>
          <div className="deck-modal create" onClick={(e) => e.stopPropagation()}>
            <header className="dm-head">
              <h2 className="dm-title">Nouveau deck personnalisé</h2>
              <button className="icon" onClick={() => setCreating(false)} aria-label="Fermer">
                <IconClose size={16} />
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
                    onClick={() => toggleDraftTag(t)}
                  >
                    #{t}
                  </span>
                ))}
                {tagsAvail.length === 0 && <span className="muted">Aucun tag pour l'instant.</span>}
              </div>
            </div>
            <div className="dm-actions">
              <button className="primary" onClick={createDeck}>
                <IconArrowRight size={13} /> Créer
              </button>
              <button onClick={() => setCreating(false)}>Annuler</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
