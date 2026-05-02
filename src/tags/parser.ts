/**
 * Grammaire des expressions de tags:
 *   expr     := or_expr
 *   or_expr  := and_expr (OR and_expr)*
 *   and_expr := not_expr (AND not_expr)*
 *   not_expr := NOT not_expr | atom
 *   atom     := "(" expr ")" | TAG
 *
 * TAG = #?[A-Za-z0-9_\-/À-ÿ]+  (accents autorisés, # optionnel)
 * AND = "and" | "ET" (casse insensible). OR = "or" | "OU". NOT = "not" | "non" | "!".
 * Implicit AND: deux tags côte à côte sans opérateur se comportent comme AND.
 */

export type TagExpr =
  | { t: 'tag'; name: string }
  | { t: 'not'; expr: TagExpr }
  | { t: 'and'; left: TagExpr; right: TagExpr }
  | { t: 'or'; left: TagExpr; right: TagExpr };

type Token =
  | { k: 'tag'; v: string }
  | { k: 'and' }
  | { k: 'or' }
  | { k: 'not' }
  | { k: 'lp' }
  | { k: 'rp' };

const TAG_RE = /^#?[A-Za-z0-9_\-/À-ÿ]+/;

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '(') { tokens.push({ k: 'lp' }); i++; continue; }
    if (c === ')') { tokens.push({ k: 'rp' }); i++; continue; }
    if (c === '!') { tokens.push({ k: 'not' }); i++; continue; }
    const rest = input.slice(i);
    const m = rest.match(TAG_RE);
    if (m) {
      const raw = m[0];
      const lower = raw.toLowerCase();
      if (lower === 'and' || lower === 'et') tokens.push({ k: 'and' });
      else if (lower === 'or' || lower === 'ou') tokens.push({ k: 'or' });
      else if (lower === 'not' || lower === 'non') tokens.push({ k: 'not' });
      else tokens.push({ k: 'tag', v: raw.startsWith('#') ? raw.slice(1) : raw });
      i += raw.length;
      continue;
    }
    throw new Error(`Caractère inattendu: ${c}`);
  }
  return tokens;
}

class Parser {
  private pos = 0;
  constructor(private tokens: Token[]) {}
  private peek(): Token | undefined { return this.tokens[this.pos]; }
  private eat(k: Token['k']): Token | undefined {
    const t = this.peek();
    if (t && t.k === k) { this.pos++; return t; }
    return undefined;
  }
  parse(): TagExpr {
    const e = this.parseOr();
    if (this.pos < this.tokens.length) throw new Error('Jeton inattendu en fin');
    return e;
  }
  private parseOr(): TagExpr {
    let left = this.parseAnd();
    while (this.eat('or')) {
      const right = this.parseAnd();
      left = { t: 'or', left, right };
    }
    return left;
  }
  private parseAnd(): TagExpr {
    let left = this.parseNot();
    while (true) {
      const p = this.peek();
      if (!p) break;
      if (p.k === 'and') { this.pos++; }
      else if (p.k === 'tag' || p.k === 'not' || p.k === 'lp') {
        // Implicit AND
      } else break;
      const right = this.parseNot();
      left = { t: 'and', left, right };
    }
    return left;
  }
  private parseNot(): TagExpr {
    if (this.eat('not')) return { t: 'not', expr: this.parseNot() };
    return this.parseAtom();
  }
  private parseAtom(): TagExpr {
    if (this.eat('lp')) {
      const e = this.parseOr();
      if (!this.eat('rp')) throw new Error('Parenthèse fermante manquante');
      return e;
    }
    const t = this.eat('tag');
    if (!t || t.k !== 'tag') throw new Error('Tag attendu');
    return { t: 'tag', name: t.v };
  }
}

export function parseTagExpr(input: string): TagExpr | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const tokens = tokenize(trimmed);
  if (tokens.length === 0) return null;
  return new Parser(tokens).parse();
}

export function tryParseTagExpr(input: string): { expr: TagExpr | null; error: string | null } {
  try {
    return { expr: parseTagExpr(input), error: null };
  } catch (e) {
    return { expr: null, error: (e as Error).message };
  }
}
