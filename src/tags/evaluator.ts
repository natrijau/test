import type { TagExpr } from './parser';

export function evaluate(expr: TagExpr, tags: Set<string>): boolean {
  switch (expr.t) {
    case 'tag': return tags.has(expr.name);
    case 'not': return !evaluate(expr.expr, tags);
    case 'and': return evaluate(expr.left, tags) && evaluate(expr.right, tags);
    case 'or':  return evaluate(expr.left, tags) || evaluate(expr.right, tags);
  }
}
