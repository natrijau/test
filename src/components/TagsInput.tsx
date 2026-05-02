import { useState, type KeyboardEvent } from 'react';

interface Props {
  tags: string[];
  onChange: (tags: string[]) => void;
  suggestions: string[];
}

export function TagsInput({ tags, onChange, suggestions }: Props) {
  const [draft, setDraft] = useState('');

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, '');
    if (!t) return;
    if (tags.includes(t)) { setDraft(''); return; }
    onChange([...tags, t]);
    setDraft('');
  };

  const removeTag = (t: string) => onChange(tags.filter((x) => x !== t));

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      addTag(draft);
    } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  const error = tags.length === 0;

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
        {tags.map((t) => (
          <span key={t} className="tag-pill">
            #{t}
            <button type="button" onClick={() => removeTag(t)} aria-label={`retirer ${t}`}>×</button>
          </span>
        ))}
        <input
          list="bankiz-all-tags"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => draft && addTag(draft)}
          placeholder={tags.length === 0 ? 'Au moins un tag requis…' : 'Ajouter un tag (Entrée)'}
          style={{ flex: 1, minWidth: 140 }}
        />
        <datalist id="bankiz-all-tags">
          {suggestions.map((s) => <option key={s} value={s} />)}
        </datalist>
      </div>
      {error && <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 4 }}>Au moins un tag est obligatoire.</div>}
    </div>
  );
}
