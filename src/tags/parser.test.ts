import { describe, it, expect } from 'vitest';
import { parseTagExpr } from './parser';
import { evaluate } from './evaluator';

function match(expr: string, tags: string[]): boolean {
  const e = parseTagExpr(expr);
  if (!e) return true;
  return evaluate(e, new Set(tags));
}

describe('Tag expression parser', () => {
  it('tag simple', () => {
    expect(match('math', ['math'])).toBe(true);
    expect(match('math', ['physics'])).toBe(false);
  });
  it('AND explicite', () => {
    expect(match('math AND algebra', ['math', 'algebra'])).toBe(true);
    expect(match('math AND algebra', ['math'])).toBe(false);
  });
  it('AND implicite', () => {
    expect(match('#math #algebra', ['math', 'algebra'])).toBe(true);
    expect(match('#math #algebra', ['math'])).toBe(false);
  });
  it('OR', () => {
    expect(match('math OR physics', ['physics'])).toBe(true);
    expect(match('math OR physics', ['chemistry'])).toBe(false);
  });
  it('NOT', () => {
    expect(match('NOT archived', ['math'])).toBe(true);
    expect(match('NOT archived', ['archived'])).toBe(false);
  });
  it('parenthèses et précédence', () => {
    expect(match('math AND (easy OR todo)', ['math', 'todo'])).toBe(true);
    expect(match('math AND (easy OR todo)', ['math'])).toBe(false);
  });
  it('synonymes français', () => {
    expect(match('math ET NOT archive', ['math'])).toBe(true);
    expect(match('math OU physique', ['physique'])).toBe(true);
  });
  it('# optionnel', () => {
    expect(match('#math', ['math'])).toBe(true);
    expect(match('math', ['math'])).toBe(true);
  });
  it('tag avec accents', () => {
    expect(match('algèbre', ['algèbre'])).toBe(true);
  });
});
