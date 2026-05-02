import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { tryParseTagExpr } from '../tags/parser';

interface Props {
  availableTags: string[];
}

export function TagFilterBar({ availableTags }: Props) {
  const { tagExprText, setTagExpr } = useStore();
  const [draft, setDraft] = useState(tagExprText);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setDraft(tagExprText); }, [tagExprText]);

  const commit = (text: string) => {
    const { expr, error } = tryParseTagExpr(text);
    setError(error);
    if (!error) setTagExpr(text, expr);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
      <input
        list="bankiz-tags"
        placeholder="Filtre : ex. #math AND (facile OR NOT archivé)"
        value={draft}
        onChange={(e) => { setDraft(e.target.value); commit(e.target.value); }}
        style={{ width: '100%' }}
      />
      <datalist id="bankiz-tags">
        {availableTags.map((t) => <option key={t} value={`#${t}`} />)}
      </datalist>
      {error && <span style={{ color: 'var(--danger)', fontSize: 11 }}>{error}</span>}
    </div>
  );
}
