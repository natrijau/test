import { useRef, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from 'react';
import { MarkdownRenderer } from './Renderer';
import { putMedia } from '../db/queries';

interface Props {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function MarkdownEditor({ label, value, onChange, placeholder }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) { onChange(value + snippet); return; }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = value.slice(0, start) + snippet + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + snippet.length;
    });
  };

  /** Capture Tab / Shift+Tab pour insérer / retirer 2 espaces — utile dans
   *  les blocs de code à l'intérieur du Markdown. Échap rend le focus. */
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = textareaRef.current;
    if (!el) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const indent = '  ';

      // Sélection multi-lignes : (dé)indenter chaque ligne
      if (start !== end && value.slice(start, end).includes('\n')) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const before = value.slice(0, lineStart);
        const block = value.slice(lineStart, end);
        const after = value.slice(end);
        let nextBlock: string;
        if (e.shiftKey) {
          nextBlock = block.replace(/^( {1,2}|\t)/gm, '');
        } else {
          nextBlock = block.replace(/^/gm, indent);
        }
        const next = before + nextBlock + after;
        onChange(next);
        requestAnimationFrame(() => {
          el.selectionStart = lineStart;
          el.selectionEnd = lineStart + nextBlock.length;
        });
        return;
      }

      // Curseur simple
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const head = value.slice(lineStart, start);
        const trim = head.match(/^( {1,2}|\t)/);
        if (trim) {
          const cut = trim[0].length;
          const next = value.slice(0, lineStart) + head.slice(cut) + value.slice(start);
          onChange(next);
          requestAnimationFrame(() => {
            el.selectionStart = el.selectionEnd = Math.max(lineStart, start - cut);
          });
        }
        return;
      }
      const next = value.slice(0, start) + indent + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + indent.length;
      });
      return;
    }
    if (e.key === 'Escape') {
      el.blur();
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (!file) continue;
        e.preventDefault();
        const id = await putMedia(file.type, file);
        const snippet = file.type.startsWith('image/')
          ? `\n![](media/${id})\n`
          : file.type.startsWith('audio/')
          ? `\n<audio src="media/${id}"></audio>\n`
          : `\n<video src="media/${id}"></video>\n`;
        insertAtCursor(snippet);
        return;
      }
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = await putMedia(file.type, file);
    const snippet = file.type.startsWith('image/')
      ? `\n![](media/${id})\n`
      : file.type.startsWith('audio/')
      ? `\n<audio src="media/${id}"></audio>\n`
      : `\n<video src="media/${id}"></video>\n`;
    insertAtCursor(snippet);
    e.target.value = '';
  };

  return (
    <div className="edit-face">
      <div className="left">
        <div className="label" style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '4px 12px' }}>
          <span style={{ flex: 1 }}>{label ? `${label} - Markdown` : 'Markdown'}</span>
          <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0 6px', height: 24, fontSize: 11, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4 }}>
            📎 Média
            <input type="file" accept="image/*,audio/*,video/*" onChange={handleFileUpload} style={{ display: 'none' }} />
          </label>
          <button type="button" style={{ padding: '0 6px', height: 24, fontSize: 12, display: 'flex', alignItems: 'center' }} onClick={() => insertAtCursor('$$\n\n$$')} title="Formule bloc">∑</button>
          <button type="button" style={{ padding: '0 6px', height: 24, fontSize: 12, display: 'flex', alignItems: 'center' }} onClick={() => insertAtCursor('$x$')} title="Formule en ligne">x</button>
        </div>
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? 'Saisir en Markdown… (collez image/son, $…$ maths, Tab pour indenter, Échap pour sortir du champ)'}
        />
      </div>
      <div className="right">
        <div className="label">Aperçu</div>
        <div className="preview">
          <MarkdownRenderer source={value} />
        </div>
      </div>
    </div>
  );
}
