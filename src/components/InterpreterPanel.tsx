import { useEffect, useRef, useState } from 'react';
import Editor from 'react-simple-code-editor';
import Prism from 'prismjs';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-markup-templating';
import type { Card } from '../db/schema';
import {
  INTERPRETERS,
  type RunLanguage,
  extractFirstSnippet,
  languageLabel,
} from './interpreter';
import { runCode, type RunOutput } from '../runners';

const PRISM_LANG: Record<RunLanguage, string> = {
  bash: 'bash',
  python: 'python',
  c: 'c',
  cpp: 'cpp',
  html: 'markup',
};

function highlight(code: string, language: RunLanguage): string {
  const grammar = Prism.languages[PRISM_LANG[language]];
  if (!grammar) return code;
  return Prism.highlight(code, grammar, PRISM_LANG[language]);
}

interface Props {
  card: Card;
  initialLanguage: RunLanguage;
  onClose: () => void;
}

const NOTES: Partial<Record<RunLanguage, string>> = {
  python: 'Python tourne via Pyodide (WASM). Le premier lancement télécharge ~10 Mo.',
  c: 'C exécuté par JSCPP — sous-ensemble du standard, bibliothèque limitée.',
  cpp: 'C++ exécuté par JSCPP — sous-ensemble du standard, STL partielle.',
  bash: 'Mini-shell embarqué : echo, printf, read, affectations, expansion $VAR. Pas un vrai bash.',
};

export function InterpreterPanel({ card, initialLanguage, onClose }: Props) {
  const [language, setLanguage] = useState<RunLanguage>(initialLanguage);
  const [source, setSource] = useState('');
  const [stdin, setStdin] = useState('');
  const [output, setOutput] = useState<RunOutput | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastLoadedKey = useRef<string>('');

  useEffect(() => {
    setLanguage(initialLanguage);
  }, [card.id, initialLanguage]);

  useEffect(() => {
    const key = `${card.id}:${language}`;
    if (lastLoadedKey.current === key) return;
    lastLoadedKey.current = key;
    const snippet = extractFirstSnippet(card, language);
    setSource(snippet ?? defaultTemplate(language));
    setStdin('');
    setOutput(null);
    setError(null);
  }, [card, language]);

  const reloadFromCard = () => {
    const snippet = extractFirstSnippet(card, language);
    setSource(snippet ?? defaultTemplate(language));
    setOutput(null);
    setError(null);
  };

  const run = async () => {
    setError(null);
    setRunning(true);
    try {
      const out = await runCode(language, source, stdin);
      setOutput(out);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setRunning(false);
    }
  };

  const note = NOTES[language];

  return (
    <aside aria-label="Interpréteur de code" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '0 16px 16px', overflowY: 'auto', gap: 16 }}>
      
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="bk-view-toggle" style={{ display: 'flex', flex: 1, overflowX: 'auto', flexWrap: 'nowrap', padding: 2 }} role="tablist">
          {INTERPRETERS.map((opt) => (
            <button
              key={opt.value}
              role="tab"
              aria-selected={language === opt.value}
              className={language === opt.value ? 'active' : ''}
              onClick={() => setLanguage(opt.value)}
              title={opt.label}
              style={{ whiteSpace: 'nowrap', flex: '0 0 auto' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button className="bk-icon-btn" onClick={onClose} title="Fermer" aria-label="Fermer" style={{ flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12"/><path d="M18 6 6 18"/></svg>
        </button>
      </header>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          className="bk-btn-secondary"
          style={{ flex: 1, padding: '8px', fontSize: 13, minHeight: 36 }}
          onClick={reloadFromCard}
          title="Recharger le premier bloc de code"
        >
          Depuis la carte
        </button>
        <button
          className="bk-btn-secondary"
          style={{ flex: 1, padding: '8px', fontSize: 13, minHeight: 36 }}
          onClick={() => { setSource(''); setStdin(''); setOutput(null); setError(null); }}
          title="Vider l'éditeur"
        >
          Vider
        </button>
        <button
          className="bk-btn-primary"
          style={{ flex: 1.5, padding: '8px', fontSize: 13, minHeight: 36, width: 'auto' }}
          onClick={run}
          disabled={running}
          title="Exécuter (Ctrl+Entrée)"
        >
          {running ? 'Exécution…' : language === 'html' ? 'Rendre' : '▶ Exécuter'}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="field" style={{ display: 'flex', flexDirection: 'column', background: 'var(--card)', border: '1px solid var(--card-line)', borderRadius: 16, padding: '12px 14px' }}>
          <h4 style={{ flexShrink: 0, fontSize: 10.5, fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-mute)', margin: '0 0 8px' }}>
            Code {languageLabel(language)}
          </h4>
          <div
            style={{ background: 'var(--paper-2)', borderRadius: 12, border: '1px solid var(--card-line)' }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                run();
              }
            }}
          >
            <div style={{ position: 'relative' }}>
              <Editor
                value={source}
                onValueChange={setSource}
                highlight={(code) => highlight(code, language)}
                tabSize={language === 'python' ? 4 : 2}
                insertSpaces
                padding={12}
                textareaClassName="ip-textarea"
                preClassName={`ip-prism language-${PRISM_LANG[language]}`}
                style={{
                  fontFamily: 'var(--bk-mono)',
                  fontSize: 13,
                  lineHeight: 1.5,
                  minHeight: 100,
                  outline: 'none',
                }}
              />
            </div>
          </div>
        </div>

        {language !== 'html' && (
          <details className="field" style={{ background: 'var(--card)', border: '1px solid var(--card-line)', borderRadius: 16, padding: '12px 14px' }}>
            <summary style={{ outline: 'none', cursor: 'pointer', fontSize: 10.5, fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-mute)', margin: 0, userSelect: 'none' }}>
              Entrée (stdin)
            </summary>
            <div style={{ background: 'var(--paper-2)', borderRadius: 10, border: '1px solid var(--card-line)', padding: 8, marginTop: 8 }}>
              <textarea
                value={stdin}
                onChange={(e) => {
                  setStdin(e.target.value);
                  e.target.style.height = 'inherit';
                  e.target.style.height = `${Math.max(40, e.target.scrollHeight)}px`;
                }}
                spellCheck={false}
                placeholder="Optionnel : Données passées via stdin…"
                rows={1}
                style={{ width: '100%', border: 'none', background: 'transparent', font: '13px/1.55 var(--bk-mono)', color: 'var(--ink)', resize: 'none', outline: 'none', overflow: 'hidden' }}
              />
            </div>
          </details>
        )}

        <div className="field" style={{ display: 'flex', flexDirection: 'column', background: 'var(--card)', border: '1px solid var(--card-line)', borderRadius: 16, padding: '12px 14px' }}>
          <h4 style={{ flexShrink: 0, fontSize: 10.5, fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-mute)', margin: '0 0 8px' }}>
            Sortie
          </h4>
          <div style={{ background: 'var(--paper-2)', borderRadius: 12, padding: 12, border: '1px solid var(--card-line)' }}>
            {note && !output && !error && (
              <div style={{ fontSize: 13, color: 'var(--ink-mute)' }}>{note}</div>
            )}
            {error && <div style={{ color: 'var(--danger)', fontSize: 13, whiteSpace: 'pre-wrap', fontFamily: 'var(--bk-mono)' }}>{error}</div>}
            
            {language === 'html' && output ? (
              <iframe
                title="Aperçu HTML"
                sandbox="allow-same-origin"
                srcDoc={output.stdout}
                style={{ width: '100%', height: '100%', minHeight: 180, border: 'none', background: '#fff', borderRadius: 8 }}
              />
            ) : output ? (
              <div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 12, fontSize: 12, color: 'var(--ink-mute)' }}>
                  <span>Code de sortie : <b style={{ color: 'var(--ink)' }}>{output.exitCode}</b></span>
                  {output.timedOut && <span style={{ background: 'var(--q-hard-soft)', color: '#b04f10', padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>TIMEOUT</span>}
                  {output.exitCode === 0 && !output.timedOut && <span style={{ background: 'var(--glacier-soft)', color: '#108068', padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>OK</span>}
                  {output.exitCode !== 0 && !output.timedOut && <span style={{ background: 'var(--accent-soft)', color: 'var(--danger)', padding: '2px 8px', borderRadius: 99, fontWeight: 600 }}>ERREUR</span>}
                </div>
                
                {output.stdout && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '.1em', color: 'var(--ink-mute)', marginBottom: 4 }}>STDOUT</div>
                    <pre style={{ margin: 0, padding: 0, overflowX: 'auto', font: '13px/1.5 var(--bk-mono)', color: 'var(--ink)', whiteSpace: 'pre-wrap' }}>{output.stdout}</pre>
                  </div>
                )}
                
                {output.stderr && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '.1em', color: 'var(--ink-mute)', marginBottom: 4 }}>STDERR</div>
                    <pre style={{ margin: 0, padding: 0, overflowX: 'auto', font: '13px/1.5 var(--bk-mono)', color: 'var(--danger)', whiteSpace: 'pre-wrap' }}>{output.stderr}</pre>
                  </div>
                )}
                
                {!output.stdout && !output.stderr && (
                  <div style={{ color: 'var(--ink-mute)', fontStyle: 'italic', fontSize: 13 }}>(aucune sortie)</div>
                )}
              </div>
            ) : (
              !note && <div style={{ color: 'var(--ink-mute)', fontSize: 13 }}>Lance le code pour voir la sortie.</div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}

function defaultTemplate(lang: RunLanguage): string {
  switch (lang) {
    case 'bash':
      return '# Mini-shell Bankiz\nNAME="banquise"\necho "Bonjour, $NAME"\n';
    case 'python':
      return 'print("Bonjour, banquise")\n';
    case 'c':
      return '#include <stdio.h>\n\nint main() {\n    printf("Bonjour, banquise\\n");\n    return 0;\n}\n';
    case 'cpp':
      return '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Bonjour, banquise" << endl;\n    return 0;\n}\n';
    case 'html':
      return '<!doctype html>\n<html>\n  <head>\n    <style>body { font-family: system-ui; padding: 24px; }</style>\n  </head>\n  <body>\n    <h1>Bonjour, banquise</h1>\n  </body>\n</html>\n';
  }
}
