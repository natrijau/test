import type { RunOutput } from './types';
import type { RunLanguage } from '../components/interpreter';
import { runBash } from './bash';
import { runPython } from './python';
import { runCpp } from './cpp';

export type { RunOutput };

export async function runCode(
  language: RunLanguage,
  source: string,
  stdin: string,
): Promise<RunOutput> {
  switch (language) {
    case 'bash':
      return runBash(source, stdin);
    case 'python':
      return runPython(source, stdin);
    case 'c':
    case 'cpp':
      return runCpp(source, stdin);
    case 'html':
      return { stdout: source, stderr: '', exitCode: 0, timedOut: false };
  }
}
