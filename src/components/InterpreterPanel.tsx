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
    <aside className="interpreter-panel" aria-label="Interpréteur de code">
      <header className="ip-head">
        <div className="ip-langs" role="tablist">
          {INTERPRETERS.map((opt) => (
            <button
              key={opt.value}
              role="tab"
              aria-selected={language === opt.value}
              className={language === opt.value ? 'active' : ''}
              onClick={() => setLanguage(opt.value)}
              title={opt.label}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="ip-head-spacer" />
        <button className="ghost icon" onClick={onClose} title="Fermer le panneau" aria-label="Fermer">
          ×
        </button>
      </header>

      <div className="ip-toolbar">
        <button onClick={reloadFromCard} title="Recharger le premier bloc de code de la carte">
          ↻ Depuis la carte
        </button>
        <button
          onClick={() => { setSource(''); setStdin(''); setOutput(null); setError(null); }}
          title="Vider l'éditeur"
        >
          ✕ Vider
        </button>
        <span className="ip-spacer" />
        <button
          className="primary"
          onClick={run}
          disabled={running}
          title="Exécuter (Ctrl+Entrée)"
        >
          {running ? 'Exécution…' : language === 'html' ? '↻ Rendre' : '▶ Exécuter'}
        </button>
      </div>

      <div className="ip-editor">
        <label className="ip-label">Code {languageLabel(language)}</label>
        <div
          className={`ip-codearea language-${PRISM_LANG[language]}`}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              run();
            }
          }}
        >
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
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              lineHeight: 1.5,
              minHeight: '100%',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {language !== 'html' && (
        <div className="ip-stdin">
          <label className="ip-label">Entrée standard (stdin) — optionnel</label>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            spellCheck={false}
            placeholder="Données passées via stdin…"
            rows={2}
          />
        </div>
      )}

      <div className="ip-output">
        <label className="ip-label">Sortie</label>
        {note && !output && !error && (
          <div className="ip-note">{note}</div>
        )}
        {error && <div className="ip-error">{error}</div>}
        {language === 'html' && output ? (
          <iframe
            className="ip-iframe"
            title="Aperçu HTML"
            sandbox="allow-same-origin"
            srcDoc={output.stdout}
          />
        ) : output ? (
          <div className="ip-result">
            <div className="ip-meta">
              code de sortie <b>{output.exitCode}</b>
              {output.timedOut && <span className="ip-pill warn">timeout</span>}
              {output.exitCode === 0 && !output.timedOut && <span className="ip-pill ok">ok</span>}
              {output.exitCode !== 0 && !output.timedOut && <span className="ip-pill err">erreur</span>}
            </div>
            {output.stdout && (
              <>
                <div className="ip-sublabel">stdout</div>
                <pre className="ip-stdout">{output.stdout}</pre>
              </>
            )}
            {output.stderr && (
              <>
                <div className="ip-sublabel">stderr</div>
                <pre className="ip-stderr">{output.stderr}</pre>
              </>
            )}
            {!output.stdout && !output.stderr && (
              <div className="ip-empty">(aucune sortie)</div>
            )}
          </div>
        ) : (
          !note && <div className="ip-empty">Lance le code pour voir la sortie.</div>
        )}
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
