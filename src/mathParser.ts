// src/mathParser.ts
// Tokenizador + parser descendente recursivo para Python e R

export type Language = 'python' | 'r';

export type ASTNode =
  | { type: 'number';   value: string }
  | { type: 'variable'; name: string }
  | { type: 'binop';    op: string; left: ASTNode; right: ASTNode }
  | { type: 'unary';    op: string; operand: ASTNode }
  | { type: 'func';     name: string; args: ASTNode[] }
  | { type: 'abs';      operand: ASTNode };

// ─── Tokenizer ────────────────────────────────────────────────────────────────

type TK = 'num' | 'id' | 'op' | 'lp' | 'rp' | 'cm';
interface Tok { k: TK; v: string }

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }

    // Número (int, float, científico)
    if (/\d/.test(ch)) {
      let v = '';
      while (i < src.length && /[\d.]/.test(src[i])) v += src[i++];
      if (i < src.length && /[eE]/.test(src[i])) {
        v += src[i++];
        if (i < src.length && /[+\-]/.test(src[i])) v += src[i++];
        while (i < src.length && /\d/.test(src[i])) v += src[i++];
      }
      out.push({ k: 'num', v }); continue;
    }

    // Identificador com sufixo pontilhado: math.cos, np.sqrt, numpy.linalg.norm
    if (/[a-zA-Z_]/.test(ch)) {
      let v = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) v += src[i++];
      while (i < src.length && src[i] === '.' && /[a-zA-Z_]/.test(src[i + 1] ?? '')) {
        v += src[i++]; // '.'
        while (i < src.length && /[a-zA-Z0-9_]/.test(src[i])) v += src[i++];
      }
      out.push({ k: 'id', v }); continue;
    }

    // Operador duplo: **
    if (ch === '*' && src[i + 1] === '*') { out.push({ k: 'op', v: '**' }); i += 2; continue; }

    if (ch === '(') { out.push({ k: 'lp', v: '(' }); i++; continue; }
    if (ch === ')') { out.push({ k: 'rp', v: ')' }); i++; continue; }
    if (ch === ',') { out.push({ k: 'cm', v: ',' }); i++; continue; }
    if ('+-*/^'.includes(ch)) { out.push({ k: 'op', v: ch }); i++; continue; }
    i++; // skip desconhecido
  }
  return out;
}

// ─── Parser ───────────────────────────────────────────────────────────────────

const ABS_NAMES = /^(abs|fabs|math\.fabs|np\.abs|numpy\.(abs|absolute))$/;

class Parser {
  private p = 0;
  constructor(private ts: Tok[], private lang: Language) {}

  private get c(): Tok | undefined { return this.ts[this.p]; }
  private eat(): Tok { return this.ts[this.p++]; }
  private is(...vs: string[]): boolean { return vs.includes(this.c?.v ?? ''); }

  parse(): ASTNode { return this.expr(); }

  // Adição / Subtração
  private expr(): ASTNode {
    let n = this.term();
    while (this.is('+', '-')) {
      const op = this.eat().v;
      n = { type: 'binop', op, left: n, right: this.term() };
    }
    return n;
  }

  // Multiplicação / Divisão
  private term(): ASTNode {
    let n = this.pow();
    while (this.is('*', '/')) {
      const op = this.eat().v;
      n = { type: 'binop', op, left: n, right: this.pow() };
    }
    return n;
  }

  // Exponenciação (** Python, ^ R) — right-associative
  private pow(): ASTNode {
    const base = this.unary();
    const opSym = this.lang === 'python' ? '**' : '^';
    if (this.is(opSym)) {
      this.eat();
      return { type: 'binop', op: '**', left: base, right: this.pow() };
    }
    return base;
  }

  // Unário
  private unary(): ASTNode {
    if (this.is('-')) { this.eat(); return { type: 'unary', op: '-', operand: this.primary() }; }
    if (this.is('+')) { this.eat(); }
    return this.primary();
  }

  // Átomos: literal, identificador, chamada de função, parênteses
  private primary(): ASTNode {
    const t = this.c;
    if (!t) throw new Error('Fim inesperado da expressão');

    // (expr)
    if (t.k === 'lp') {
      this.eat();
      const inner = this.expr();
      if (this.is(')')) this.eat();
      return inner;
    }

    // Número
    if (t.k === 'num') { this.eat(); return { type: 'number', value: t.v }; }

    // Identificador (variável ou chamada de função)
    if (t.k === 'id') {
      this.eat();
      if (!this.is('(')) return { type: 'variable', name: t.v };

      // Chamada de função
      this.eat(); // '('
      const args: ASTNode[] = [];
      if (!this.is(')')) {
        args.push(this.expr());
        while (this.is(',')) { this.eat(); args.push(this.expr()); }
      }
      if (this.is(')')) this.eat();

      if (ABS_NAMES.test(t.v)) {
        return { type: 'abs', operand: args[0] ?? { type: 'number', value: '0' } };
      }
      return { type: 'func', name: t.v, args };
    }

    throw new Error(`Token inesperado: "${t.v}"`);
  }
}

// ─── API pública ──────────────────────────────────────────────────────────────

export function tryParse(expr: string, lang: Language): ASTNode | null {
  try {
    const ts = lex(expr.trim());
    if (!ts.length) return null;
    return new Parser(ts, lang).parse();
  } catch {
    return null;
  }
}

export function isMathNode(node: ASTNode): boolean {
  return node.type === 'binop'
    || node.type === 'func'
    || node.type === 'abs'
    || node.type === 'unary';
}
