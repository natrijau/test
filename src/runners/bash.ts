import type { RunOutput } from './types';

/**
 * Mini-shell pour le navigateur — couvre les extraits pédagogiques courants.
 * Supporte : commentaires `#`, séparateurs `;` et `\n`, affectations `VAR=val`,
 * expansion `$VAR` / `${VAR}`, guillemets simples (littéral) et doubles
 * (avec expansion + échappements `\$ \" \\ \n \t`), commandes intégrées
 * `echo` (avec `-n`), `printf` (basique), `read`, `exit`, `pwd`, `:`, `true`, `false`.
 * Tout autre mot de commande produit un avertissement sur stderr.
 */

interface ShellState {
  vars: Record<string, string>;
  stdoutChunks: string[];
  stderrChunks: string[];
  stdinLines: string[];
  stdinIdx: number;
  exitCode: number;
  exited: boolean;
}

function tokenize(line: string, vars: Record<string, string>): string[] | { error: string } {
  const tokens: string[] = [];
  let i = 0;
  let cur = '';
  let hasContent = false;

  const flush = () => {
    if (hasContent || cur.length > 0) tokens.push(cur);
    cur = '';
    hasContent = false;
  };

  while (i < line.length) {
    const ch = line[i];

    if (ch === ' ' || ch === '\t') {
      flush();
      i++;
      continue;
    }
    if (ch === '#' && cur.length === 0) {
      break;
    }
    if (ch === "'") {
      hasContent = true;
      i++;
      const close = line.indexOf("'", i);
      if (close === -1) return { error: "guillemet simple non fermé" };
      cur += line.slice(i, close);
      i = close + 1;
      continue;
    }
    if (ch === '"') {
      hasContent = true;
      i++;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && i + 1 < line.length) {
          const nxt = line[i + 1];
          if (nxt === '"' || nxt === '\\' || nxt === '$') {
            cur += nxt;
            i += 2;
            continue;
          }
          if (nxt === 'n') { cur += '\n'; i += 2; continue; }
          if (nxt === 't') { cur += '\t'; i += 2; continue; }
          cur += line[i];
          i++;
          continue;
        }
        if (line[i] === '$') {
          const expanded = expandVar(line, i, vars);
          cur += expanded.value;
          i = expanded.next;
          continue;
        }
        cur += line[i];
        i++;
      }
      if (i >= line.length) return { error: "guillemet double non fermé" };
      i++;
      continue;
    }
    if (ch === '\\' && i + 1 < line.length) {
      hasContent = true;
      cur += line[i + 1];
      i += 2;
      continue;
    }
    if (ch === '$') {
      hasContent = true;
      const expanded = expandVar(line, i, vars);
      cur += expanded.value;
      i = expanded.next;
      continue;
    }
    cur += ch;
    hasContent = true;
    i++;
  }
  flush();
  return tokens;
}

function expandVar(src: string, start: number, vars: Record<string, string>): { value: string; next: number } {
  let i = start + 1;
  if (i >= src.length) return { value: '$', next: i };
  if (src[i] === '{') {
    const close = src.indexOf('}', i + 1);
    if (close === -1) return { value: '$', next: i };
    const name = src.slice(i + 1, close);
    return { value: vars[name] ?? '', next: close + 1 };
  }
  let j = i;
  while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
  if (j === i) return { value: '$', next: i };
  const name = src.slice(i, j);
  return { value: vars[name] ?? '', next: j };
}

function isAssignment(token: string): boolean {
  const m = token.match(/^([A-Za-z_][A-Za-z0-9_]*)=/);
  return !!m;
}

function splitCommands(source: string): string[] {
  const out: string[] = [];
  let buf = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "'" && !inDouble) inSingle = !inSingle;
    else if (c === '"' && !inSingle) inDouble = !inDouble;
    if (!inSingle && !inDouble && (c === ';' || c === '\n')) {
      out.push(buf);
      buf = '';
      continue;
    }
    buf += c;
  }
  if (buf.length > 0) out.push(buf);
  return out;
}

function execLine(line: string, st: ShellState): void {
  const trimmed = line.trim();
  if (trimmed.length === 0 || trimmed.startsWith('#')) return;

  const result = tokenize(trimmed, st.vars);
  if (!Array.isArray(result)) {
    st.stderrChunks.push(`bankiz-bash: ${result.error}\n`);
    st.exitCode = 2;
    return;
  }
  const tokens = result;

  let idx = 0;
  while (idx < tokens.length && isAssignment(tokens[idx])) {
    const eq = tokens[idx].indexOf('=');
    const name = tokens[idx].slice(0, eq);
    const value = tokens[idx].slice(eq + 1);
    st.vars[name] = value;
    idx++;
  }
  if (idx >= tokens.length) {
    st.exitCode = 0;
    return;
  }

  const cmd = tokens[idx];
  const args = tokens.slice(idx + 1);

  switch (cmd) {
    case 'echo': {
      let newline = true;
      let start = 0;
      if (args[0] === '-n') { newline = false; start = 1; }
      st.stdoutChunks.push(args.slice(start).join(' ') + (newline ? '\n' : ''));
      st.exitCode = 0;
      return;
    }
    case 'printf': {
      if (args.length === 0) { st.exitCode = 0; return; }
      const fmt = args[0];
      let ai = 1;
      let out = '';
      for (let i = 0; i < fmt.length; i++) {
        const c = fmt[i];
        if (c === '\\' && i + 1 < fmt.length) {
          const nxt = fmt[i + 1];
          if (nxt === 'n') out += '\n';
          else if (nxt === 't') out += '\t';
          else if (nxt === '\\') out += '\\';
          else out += nxt;
          i++;
          continue;
        }
        if (c === '%' && i + 1 < fmt.length) {
          const nxt = fmt[i + 1];
          if (nxt === 's') { out += args[ai++] ?? ''; i++; continue; }
          if (nxt === 'd' || nxt === 'i') { out += String(parseInt(args[ai++] ?? '0', 10) | 0); i++; continue; }
          if (nxt === '%') { out += '%'; i++; continue; }
        }
        out += c;
      }
      st.stdoutChunks.push(out);
      st.exitCode = 0;
      return;
    }
    case 'read': {
      const name = args[0] ?? 'REPLY';
      const next = st.stdinIdx < st.stdinLines.length ? st.stdinLines[st.stdinIdx++] : '';
      st.vars[name] = next;
      st.exitCode = st.stdinIdx > st.stdinLines.length ? 1 : 0;
      return;
    }
    case 'pwd':
      st.stdoutChunks.push('/\n');
      st.exitCode = 0;
      return;
    case 'true':
    case ':':
      st.exitCode = 0;
      return;
    case 'false':
      st.exitCode = 1;
      return;
    case 'exit':
      st.exitCode = args[0] ? parseInt(args[0], 10) | 0 : 0;
      st.exited = true;
      return;
    case 'export': {
      for (const a of args) {
        if (isAssignment(a)) {
          const eq = a.indexOf('=');
          st.vars[a.slice(0, eq)] = a.slice(eq + 1);
        }
      }
      st.exitCode = 0;
      return;
    }
    default:
      st.stderrChunks.push(`bankiz-bash: commande non supportée : ${cmd}\n`);
      st.exitCode = 127;
      return;
  }
}

export async function runBash(source: string, stdin: string): Promise<RunOutput> {
  const state: ShellState = {
    vars: {},
    stdoutChunks: [],
    stderrChunks: [],
    stdinLines: stdin.length > 0 ? stdin.split('\n') : [],
    stdinIdx: 0,
    exitCode: 0,
    exited: false,
  };

  const lines = splitCommands(source);
  for (const line of lines) {
    execLine(line, state);
    if (state.exited) break;
  }

  return {
    stdout: state.stdoutChunks.join(''),
    stderr: state.stderrChunks.join(''),
    exitCode: state.exitCode,
    timedOut: false,
  };
}
