// src/expressionFinder.ts
// Extrai expressões matemáticas de uma linha de código Python ou R

import { Language } from './mathParser';

export interface ExprResult { expr: string }

// ─── Expressão completa da linha ──────────────────────────────────────────────
export function extractFullExpression(line: string, lang: Language): ExprResult | null {
  let s = line;

  const ci = findCommentStart(s);
  if (ci >= 0) s = s.slice(0, ci);
  s = s.trim();
  if (!s) return null;

  // Python: strip 'return '
  if (lang === 'python' && /^return\s+/.test(s)) s = s.replace(/^return\s+/, '');

  // R: atribuição  x <- expr  ou  x <<- expr
  if (lang === 'r') {
    const m = s.match(/^[a-zA-Z_.][a-zA-Z0-9_.]*\s*<<?\-\s*/);
    if (m) s = s.slice(m[0].length);
  }

  // Python/R: atribuição simples  x = expr  (não ==, !=, <=, >=)
  const eq = s.match(/^.*?[^!=<>]=(?!=)\s*/);
  if (eq) s = s.slice(eq[0].length);

  s = s.trim();
  return s ? { expr: s } : null;
}

// ─── Subexpressão mais interna ao redor do cursor ────────────────────────────
export function findInnermostExpr(line: string, col: number): string | null {
  const regions: { start: number; end: number; content: string }[] = [];
  const stack: number[] = [];

  for (let i = 0; i < line.length; i++) {
    if (line[i] === '(') { stack.push(i); continue; }
    if (line[i] === ')' && stack.length > 0) {
      const start = stack.pop()!;
      if (col > start && col <= i) {
        regions.push({ start, end: i, content: line.slice(start + 1, i).trim() });
      }
    }
  }

  regions.sort((a, b) => (a.end - a.start) - (b.end - b.start));
  return regions[0]?.content ?? null;
}

// ─── Auxiliar ─────────────────────────────────────────────────────────────────
function findCommentStart(s: string): number {
  let inStr = false, strCh = '';
  for (let i = 0; i < s.length; i++) {
    if (inStr) { if (s[i] === strCh && (i === 0 || s[i-1] !== '\\')) inStr = false; }
    else if (s[i] === '"' || s[i] === "'") { inStr = true; strCh = s[i]; }
    else if (s[i] === '#') return i;
  }
  return -1;
}
