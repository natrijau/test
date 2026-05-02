import type { RunOutput } from './types';

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;

interface PyodideInstance {
  setStdout: (cfg: { batched: (s: string) => void }) => void;
  setStderr: (cfg: { batched: (s: string) => void }) => void;
  setStdin: (cfg: { stdin: () => string }) => void;
  runPythonAsync: (code: string) => Promise<unknown>;
}

interface PyodideLoader {
  (opts?: { indexURL?: string }): Promise<PyodideInstance>;
}

declare global {
  interface Window {
    loadPyodide?: PyodideLoader;
  }
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-bankiz-pyodide]`)) {
      resolve();
      return;
    }
    const tag = document.createElement('script');
    tag.src = src;
    tag.async = true;
    tag.dataset.bankizPyodide = '1';
    tag.onload = () => resolve();
    tag.onerror = () => reject(new Error('Échec du chargement de Pyodide depuis le CDN.'));
    document.head.appendChild(tag);
  });
}

async function getPyodide(): Promise<PyodideInstance> {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = (async () => {
    if (!window.loadPyodide) {
      await loadScriptOnce(PYODIDE_URL);
    }
    const loader = window.loadPyodide;
    if (!loader) throw new Error('Pyodide indisponible après chargement.');
    return loader({ indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/` });
  })();
  return pyodidePromise;
}

export async function runPython(source: string, stdin: string): Promise<RunOutput> {
  const py = await getPyodide();

  let stdout = '';
  let stderr = '';
  py.setStdout({ batched: (s) => { stdout += s + '\n'; } });
  py.setStderr({ batched: (s) => { stderr += s + '\n'; } });

  const stdinLines = stdin.length > 0 ? stdin.split('\n') : [];
  let stdinIdx = 0;
  py.setStdin({
    stdin: () => stdinIdx < stdinLines.length ? stdinLines[stdinIdx++] : '',
  });

  try {
    await py.runPythonAsync(source);
    return { stdout, stderr, exitCode: 0, timedOut: false };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { stdout, stderr: stderr + msg, exitCode: 1, timedOut: false };
  }
}
