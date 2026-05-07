import { useMemo, useRef, useState } from 'react';
import type { Card } from '../db/schema';
import { useStore } from '../store/useStore';
import { TagFilterBar } from './TagFilterBar';
import { IconPlus, IconDownload, IconUpload } from './Icons';
import { FlowerSticker } from './Decorations';
import { upsertCard } from '../db/queries';
import { cardsToMarkdown, downloadMarkdown } from '../markdown/export';
import { parseMarkdown } from '../markdown/import';

interface Props {
  cards: Card[];
  allTags: string[];
  onNewCard: () => void;
  onCloseMenu?: () => void;
}

function cardTitle(c: Card): string {
  const firstLine = c.front.split('\n').find((l) => l.trim().length > 0) ?? '(carte vide)';
  return firstLine.replace(/[#*_`~$]/g, '').slice(0, 80);
}

function maturityClass(c: Card): string {
  if (c.repetitions === 0) return 'maturity-new';
  if (c.lapses > 2) return 'maturity-lapsed';
  if (c.repetitions >= 8) return 'maturity-mature';
  if (c.repetitions >= 4) return 'maturity-young';
  return 'maturity-learn';
}

function maturityLabel(c: Card): string {
  if (c.repetitions === 0) return 'nouvelle';
  if (c.lapses > 2) return 'fragile';
  if (c.repetitions >= 8) return 'maîtrisée';
  if (c.repetitions >= 4) return 'consolidée';
  return 'en apprentissage';
}

const FORMAT_EXAMPLE = `# Export Bankiz — 2026-05-02
<!-- bankiz:version=1 -->

## Card a1b2c3d4
<!-- bankiz:id=… ease=2.50 interval=3 reps=2 lapses=0 due=2026-05-05 -->
**Tags:** #algèbre #cours

### Recto
Quelle est la dérivée de sin(x) ?

### Verso
cos(x)

---

## Card …`;

export function Sidebar({ cards, allTags, onNewCard, onCloseMenu }: Props) {
  const { selectedCardId, selectCard, tagExprText, setTagExpr, bumpRefresh } = useStore();
  const pickCard = (id: string) => { selectCard(id); onCloseMenu?.(); };
  const newCardAndClose = () => { onNewCard(); onCloseMenu?.(); };
  const [importOpen, setImportOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showFormat, setShowFormat] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = cards;

  const exportOne = async (card: Card) => {
    const md = await cardsToMarkdown([card], 'Export carte');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadMarkdown(`bankiz-carte-${stamp}.md`, md);
  };

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards) for (const t of c.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  }, [cards]);

  const toggleTag = (tag: string) => {
    const token = `#${tag}`;
    const text = tagExprText.trim();
    if (!text) {
      setTagExpr(token, { t: 'tag', name: tag });
      return;
    }
    if (text.includes(token)) {
      const next = text.replace(new RegExp(`\\s*(AND|OR|ET|OU)?\\s*${token}`, 'g'), '').trim();
      setTagExpr(next, null);
    } else {
      const next = `${text} AND ${token}`;
      setTagExpr(next, null);
    }
  };

  const exportResults = async () => {
    if (filtered.length === 0) return;
    const md = await cardsToMarkdown(filtered, tagExprText ? `Export [${tagExprText}]` : 'Export complet');
    const stamp = new Date().toISOString().slice(0, 10);
    const slug = tagExprText ? 'recherche' : 'tout';
    downloadMarkdown(`bankiz-${slug}-${stamp}.md`, md);
  };

  const ingest = async (text: string, sourceLabel: string) => {
    setImportStatus('Analyse…');
    try {
      const parsed = await parseMarkdown(text);
      if (parsed.length === 0) {
        setImportStatus('Aucune carte détectée dans le fichier.');
        return;
      }
      for (const { card } of parsed) {
        if (card.tags.length === 0) card.tags = ['importé'];
        await upsertCard(card);
      }
      const creates = parsed.filter((x) => !x.isUpdate).length;
      const updates = parsed.filter((x) => x.isUpdate).length;
      setImportStatus(`${sourceLabel} : ${creates} créée(s), ${updates} mise(s) à jour.`);
      bumpRefresh();
    } catch (e) {
      setImportStatus(`Échec de l'import : ${(e as Error).message}`);
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    for (const file of list) {
      const text = await file.text();
      await ingest(text, file.name);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <aside className="sidebar">
      <FlowerSticker className="sidebar-flower" size={48} />
      <div className="sidebar-scroll">
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <button className="primary" onClick={newCardAndClose} style={{ flex: 1, justifyContent: 'center' }}>
            <IconPlus size={14} /> Nouvelle carte
          </button>
        </div>
        <TagFilterBar availableTags={allTags} />
        <h3>Tags ({allTags.length})</h3>
        <div>
          {allTags.map((t) => (
            <span
              key={t}
              className={`tag-chip ${tagExprText.includes(`#${t}`) ? 'selected' : ''}`}
              onClick={() => toggleTag(t)}
            >
              #{t} <span style={{ color: 'var(--muted)' }}>{tagCounts.get(t)}</span>
            </span>
          ))}
          {allTags.length === 0 && <div style={{ fontSize: 12, color: 'var(--muted)', padding: 4 }}>Aucun tag encore.</div>}
        </div>
        <h3 style={{ marginTop: 16 }}>Cartes ({filtered.length})</h3>
        <div>
          {filtered.map((c) => (
            <div
              key={c.id}
              className={`card-item ${selectedCardId === c.id ? 'selected' : ''}`}
              onClick={() => pickCard(c.id)}
              title={maturityLabel(c)}
            >
              <div className="card-item-body">
                <div className="title">
                  <span className={`maturity ${maturityClass(c)}`} aria-hidden="true" />
                  {cardTitle(c)}
                </div>
                <div className="tags">{c.tags.map((t) => `#${t}`).join(' ')}</div>
              </div>
              <button
                className="card-export"
                onClick={(e) => { e.stopPropagation(); exportOne(c); }}
                title="Exporter cette carte en Markdown"
                aria-label="Exporter la carte"
              >
                <IconDownload size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="sidebar-export">
        <button
          onClick={exportResults}
          disabled={filtered.length === 0}
          title={tagExprText ? 'Exporter les résultats de la recherche' : 'Exporter toutes les cartes'}
        >
          <IconDownload size={14} /> {tagExprText ? `Exporter résultats (${filtered.length})` : `Exporter tout (${filtered.length})`}
        </button>
      </div>

      <div className={`sidebar-import ${importOpen ? 'open' : ''}`}>
        <button
          className="sidebar-import-toggle"
          onClick={() => setImportOpen((v) => !v)}
          aria-expanded={importOpen}
        >
          <IconUpload size={14} />
          <span>Importer</span>
          <span className="chev" aria-hidden="true">{importOpen ? '▾' : '▴'}</span>
        </button>
        {importOpen && (
          <div className="sidebar-import-body">
            <div
              className={`dropzone ${dragOver ? 'drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
            >
              <IconUpload size={18} />
              <div className="dz-main">Glisse un fichier ici</div>
              <div className="dz-sub">ou clique pour parcourir</div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,text/markdown"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ''; }}
            />
            <button
              className="format-toggle"
              onClick={() => setShowFormat((v) => !v)}
              aria-expanded={showFormat}
            >
              {showFormat ? '▾' : '▸'} Format attendu
            </button>
            {showFormat && (
              <div className="format-guide">
                <p>
                  Markdown exporté par Bankiz. Cartes séparées par <code>---</code>.
                  Les cartes avec un <code>id</code> existant sont mises à jour, les autres créées.
                </p>
                <pre>{FORMAT_EXAMPLE}</pre>
              </div>
            )}
            {importStatus && <div className="import-status">{importStatus}</div>}
          </div>
        )}
      </div>
    </aside>
  );
}
