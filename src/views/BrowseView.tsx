import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/useStore';
import { Sidebar } from '../components/Sidebar';
import { TagsInput } from '../components/TagsInput';
import { MarkdownEditor } from '../markdown/Editor';
import { allCards, allTags, deleteCard, filterByExpr, upsertCard } from '../db/queries';
import { newCard, type Card, type Interpreter } from '../db/schema';
import { MasteryBadge } from '../components/MasteryBadge';
import { detectFromTags, languageLabel } from '../components/interpreter';
import { IconMenu, IconClose } from '../components/Icons';

export function BrowseView() {
  const { tagExpr, selectedCardId, selectCard, refreshToken, bumpRefresh } = useStore();
  const [cards, setCards] = useState<Card[]>([]);
  const [all, setAll] = useState<Card[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [draft, setDraft] = useState<Card | null>(null);
  const [dirty, setDirty] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    (async () => {
      setAll(await allCards());
      setCards(await filterByExpr(tagExpr));
      setTags(await allTags());
    })();
  }, [tagExpr, refreshToken]);

  const selected = useMemo(() => all.find((c) => c.id === selectedCardId) ?? null, [all, selectedCardId]);

  useEffect(() => {
    if (selected) {
      setDraft({ ...selected });
      setDirty(false);
    } else {
      setDraft(null);
    }
  }, [selected]);

  const handleNew = () => {
    const c = newCard({ tags: ["Bankiz"] });
    setDraft(c);
    selectCard(c.id);
    setAll((prev) => [c, ...prev]);
    setDirty(true);
  };

  const handleSave = async () => {
    if (!draft) return;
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

  const handleDelete = async () => {
    if (!draft) return;
    if (!confirm('Supprimer cette carte ?')) return;
    await deleteCard(draft.id);
    selectCard(null);
    bumpRefresh();
  };

  return (
    <div className={`browse${menuOpen ? ' menu-open' : ''}`}>
      <button
        className="sidebar-toggle"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <IconClose size={18} /> : <IconMenu size={18} />}
      </button>
      {menuOpen && <div className="sidebar-backdrop" onClick={closeMenu} aria-hidden="true" />}
      <Sidebar cards={cards} allTags={tags} onNewCard={handleNew} onCloseMenu={closeMenu} />

      <div className="editor-pane">
        {!draft ? (
          <div style={{ padding: 40, color: 'var(--muted)', textAlign: 'center' }}>
            <p>Sélectionne une carte dans la barre latérale,</p>
            <p>ou crée-en une nouvelle avec <b>+ Nouvelle carte</b>.</p>
          </div>
        ) : (
          <>
            <div className="tags-row">
              <TagsInput
                tags={draft.tags}
                onChange={(t) => { setDraft({ ...draft, tags: t }); setDirty(true); }}
                suggestions={tags.map((t) => `#${t}`)}
              />
              <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                <MasteryBadge card={draft} />
                <button className="primary" onClick={handleSave} disabled={!dirty}>
                  {dirty ? 'Enregistrer' : 'Enregistré'}
                </button>
                <button className="danger" onClick={handleDelete}>Supprimer</button>
              </div>
            </div>

            <div className="interp-row">
              <span className="interp-label">Interpréteur :</span>
              <select
                value={draft.interpreter ?? 'auto'}
                onChange={(e) => { setDraft({ ...draft, interpreter: e.target.value as Interpreter }); setDirty(true); }}
                title="Définit l'interpréteur ouvert automatiquement en révision"
              >
                <option value="auto">Auto (depuis les tags)</option>
                <option value="none">Aucun</option>
                <option value="bash">Bash</option>
                <option value="python">Python</option>
                <option value="c">C</option>
                <option value="cpp">C++</option>
                <option value="html">HTML / CSS</option>
              </select>
              <span className="interp-hint">
                {(() => {
                  const mode = draft.interpreter ?? 'auto';
                  if (mode === 'none') return 'Le panneau ne s\'ouvrira pas en révision.';
                  if (mode === 'auto') {
                    const detected = detectFromTags(draft.tags);
                    return detected
                      ? `Détecté via tags → ${languageLabel(detected)}`
                      : 'Aucun tag connu : panneau masqué par défaut.';
                  }
                  return `Ouverture automatique en ${languageLabel(mode)}.`;
                })()}
              </span>
            </div>

            <div className="edit-panels">
              <MarkdownEditor
                label="Recto (question)"
                value={draft.front}
                onChange={(v) => { setDraft({ ...draft, front: v }); setDirty(true); }}
                placeholder="Question…"
              />
              <MarkdownEditor
                label="Verso (réponse)"
                value={draft.back}
                onChange={(v) => { setDraft({ ...draft, back: v }); setDirty(true); }}
                placeholder="Réponse…"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
