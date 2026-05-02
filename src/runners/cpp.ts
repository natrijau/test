import type { RunOutput } from './types';

interface JSCPPDefault {
  run: (
    code: string,
    input: string,
    config?: {
      stdio?: { write?: (s: string) => void; drain?: () => string };
      maxTimeout?: number;
      unsigned_overflow?: 'error' | 'warn' | 'ignore';
    },
  ) => number;
}

let jscppPromise: Promise<JSCPPDefault> | null = null;

async function loadJSCPP(): Promise<JSCPPDefault> {
  if (!jscppPromise) {
    jscppPromise = import('JSCPP').then((mod) => {
      const m = mod as unknown as { default: JSCPPDefault } | JSCPPDefault;
      return ('run' in m ? m : m.default) as JSCPPDefault;
    });
  }
  return jscppPromise;
}

export async function runCpp(source: string, stdin: string): Promise<RunOutput> {
  const JSCPP = await loadJSCPP();

  let stdout = '';
  try {
    const exit = JSCPP.run(source, stdin, {
      stdio: { write: (s: string) => { stdout += s; } },
      maxTimeout: 5000,
      unsigned_overflow: 'warn',
    });
    return {
      stdout,
      stderr: '',
      exitCode: typeof exit === 'number' ? exit : 0,
      timedOut: false,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      stdout,
      stderr: msg,
      exitCode: 1,
      timedOut: /time limit|timeout/i.test(msg),
    };
  }
}
