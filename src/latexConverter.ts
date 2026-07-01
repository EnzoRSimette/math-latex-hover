// src/latexConverter.ts
// Converte AST → string LaTeX com suporte completo a Python (math.*, np.*) e R

import { ASTNode } from './mathParser';

// --- Custom symbols (loaded from settings.json) ---------------------------------
let _custom: Record<string, string> = {};

export function setCustomSymbols(map: Record<string, string>): void {
  _custom = { ...map };
}

function applyTemplate(template: string, args: ASTNode[]): string {
  let argIdx = 0;
  const result = template.replace(/\{\}/g, () => {
    const arg = args[argIdx++];
    return arg ? `{${toLatex(arg)}}` : '{}';
  });
  if (argIdx === 0 && args.length > 0) {
    return result + `\\!\\left(${args.map(toLatex).join(', ')}\\right)`;
  }
  return result;
}


// ─── Precedências ─────────────────────────────────────────────────────────────
const PREC: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '**': 3 };

// ─── Mapa de variáveis especiais → LaTeX ─────────────────────────────────────
const VAR_MAP: Record<string, string> = {
  // Constantes Python
  'math.pi': '\\pi', 'np.pi': '\\pi', 'numpy.pi': '\\pi', 'pi': '\\pi',
  'math.e': 'e',     'np.e': 'e',
  'math.tau': '2\\pi',
  'math.inf': '\\infty', 'np.inf': '\\infty', 'numpy.inf': '\\infty',
  'inf': '\\infty',  'Inf': '\\infty',  'Infinity': '\\infty',
  'math.nan': '\\text{NaN}', 'np.nan': '\\text{NaN}', 'NaN': '\\text{NaN}',
  // Letras gregas minúsculas
  'alpha': '\\alpha', 'beta': '\\beta', 'gamma': '\\gamma', 'delta': '\\delta',
  'epsilon': '\\epsilon', 'varepsilon': '\\varepsilon', 'zeta': '\\zeta',
  'eta': '\\eta', 'theta': '\\theta', 'vartheta': '\\vartheta',
  'iota': '\\iota', 'kappa': '\\kappa', 'lambda': '\\lambda', 'mu': '\\mu',
  'nu': '\\nu', 'xi': '\\xi', 'rho': '\\rho', 'varrho': '\\varrho',
  'sigma': '\\sigma', 'varsigma': '\\varsigma', 'upsilon': '\\upsilon',
  'phi': '\\phi', 'varphi': '\\varphi', 'chi': '\\chi', 'psi': '\\psi',
  'omega': '\\omega',
  // Letras gregas maiúsculas
  'Gamma': '\\Gamma', 'Delta': '\\Delta', 'Theta': '\\Theta',
  'Lambda': '\\Lambda', 'Xi': '\\Xi', 'Pi': '\\Pi', 'Sigma': '\\Sigma',
  'Upsilon': '\\Upsilon', 'Phi': '\\Phi', 'Psi': '\\Psi', 'Omega': '\\Omega',
};

// ─── Normalização de nome de função ──────────────────────────────────────────
function normFn(name: string): string {
  const last = name.split('.').pop()!.toLowerCase();
  const alias: Record<string, string> = {
    'acos': 'arccos', 'asin': 'arcsin', 'atan': 'arctan', 'atan2': 'arctan2',
    'ceiling': 'ceil', 'fabs': 'abs', 'absolute': 'abs',
    'acosh': 'arccosh', 'asinh': 'arcsinh', 'atanh': 'arctanh',
    'power': 'pow',
  };
  return alias[last] ?? last;
}

// ─── Renderização de variáveis ────────────────────────────────────────────────
function varLatex(name: string): string {
  if (_custom[name]) return _custom[name];
  if (VAR_MAP[name]) return VAR_MAP[name];

  // Subscript: x_1, sigma_i, etc.
  const us = name.lastIndexOf('_');
  if (us > 0 && us < name.length - 1) {
    const base = name.slice(0, us);
    const sub  = name.slice(us + 1);
    const baseL = VAR_MAP[base] ?? base;
    return `${baseL}_{${sub}}`;
  }

  return name;
}

// ─── Precedência e parênteses ─────────────────────────────────────────────────
function needsParens(node: ASTNode, parentOp: string, side: 'L' | 'R'): boolean {
  if (node.type !== 'binop') return false;
  const cp = PREC[node.op] ?? 0;
  const pp = PREC[parentOp] ?? 0;
  if (cp < pp) return true;
  // a - (b + c) ≠ a - b + c  →  proteger lado direito da subtração
  if (cp === pp && side === 'R' && parentOp === '-') return true;
  return false;
}

function wrap(n: ASTNode, parentOp: string, side: 'L' | 'R'): string {
  return needsParens(n, parentOp, side)
    ? `\\left(${toLatex(n)}\\right)`
    : toLatex(n);
}

// Base de uma potência: estruturas compostas precisam de parênteses
function powerBase(n: ASTNode): string {
  if (n.type === 'binop' || n.type === 'unary') return `\\left(${toLatex(n)}\\right)`;
  // Funções comuns: precisam de parênteses quando são base (cos(x)^2 → (cos x)^2)
  if (n.type === 'func' && normFn(n.name) !== 'sqrt') return `\\left(${toLatex(n)}\\right)`;
  return toLatex(n);
}

// ─── Renderização de funções ──────────────────────────────────────────────────
function fnLatex(name: string, args: ASTNode[]): string {
  // Custom symbols take priority (exact name match)
  if (_custom[name]) return applyTemplate(_custom[name], args);
  const fn = normFn(name);
  const a  = (i: number) => toLatex(args[i] ?? { type: 'number', value: '?' });
  const all = () => args.map(toLatex).join(', ');

  switch (fn) {
    // ── Trigonométricas ──────────────────────────────────────────────────────
    case 'cos':    return `\\cos\\!\\left(${a(0)}\\right)`;
    case 'sin':    return `\\sin\\!\\left(${a(0)}\\right)`;
    case 'tan':    return `\\tan\\!\\left(${a(0)}\\right)`;
    case 'cot':    return `\\cot\\!\\left(${a(0)}\\right)`;
    case 'sec':    return `\\sec\\!\\left(${a(0)}\\right)`;
    case 'csc':    return `\\csc\\!\\left(${a(0)}\\right)`;
    // ── Inversas ────────────────────────────────────────────────────────────
    case 'arccos': return `\\arccos\\!\\left(${a(0)}\\right)`;
    case 'arcsin': return `\\arcsin\\!\\left(${a(0)}\\right)`;
    case 'arctan': return `\\arctan\\!\\left(${a(0)}\\right)`;
    case 'arctan2':return `\\arctan\\!\\left(\\dfrac{${a(0)}}{${a(1)}}\\right)`;
    // ── Hiperbólicas ─────────────────────────────────────────────────────────
    case 'cosh':   return `\\cosh\\!\\left(${a(0)}\\right)`;
    case 'sinh':   return `\\sinh\\!\\left(${a(0)}\\right)`;
    case 'tanh':   return `\\tanh\\!\\left(${a(0)}\\right)`;
    case 'arccosh':return `\\operatorname{arcosh}\\!\\left(${a(0)}\\right)`;
    case 'arcsinh':return `\\operatorname{arsinh}\\!\\left(${a(0)}\\right)`;
    case 'arctanh':return `\\operatorname{artanh}\\!\\left(${a(0)}\\right)`;
    // ── Raízes / Potências ───────────────────────────────────────────────────
    case 'sqrt':   return `\\sqrt{${a(0)}}`;
    case 'cbrt':   return `\\sqrt[3]{${a(0)}}`;
    case 'hypot':  return `\\sqrt{${a(0)}^{2}+${a(1)}^{2}}`;
    case 'pow':    return `${powerBase(args[0])}^{${a(1)}}`;
    // ── Exponencial / Logaritmo ──────────────────────────────────────────────
    case 'exp':    return `e^{${a(0)}}`;
    case 'expm1':  return `e^{${a(0)}} - 1`;
    case 'log':
      return args.length === 1
        ? `\\ln\\!\\left(${a(0)}\\right)`
        : `\\log_{${a(1)}}\\!\\left(${a(0)}\\right)`;
    case 'log2':   return `\\log_{2}\\!\\left(${a(0)}\\right)`;
    case 'log10':  return `\\log_{10}\\!\\left(${a(0)}\\right)`;
    case 'log1p':  return `\\ln\\!\\left(1+${a(0)}\\right)`;
    // ── Arredondamento ───────────────────────────────────────────────────────
    case 'floor':  return `\\lfloor ${a(0)} \\rfloor`;
    case 'ceil':   return `\\lceil ${a(0)} \\rceil`;
    case 'round':  return `\\operatorname{round}\\!\\left(${all()}\\right)`;
    case 'trunc':  return `\\operatorname{trunc}\\!\\left(${a(0)}\\right)`;
    case 'sign':   return `\\operatorname{sgn}\\!\\left(${a(0)}\\right)`;
    case 'abs':    return `\\left|${a(0)}\\right|`;
    // ── Combinatória ─────────────────────────────────────────────────────────
    case 'factorial': return `${a(0)}!`;
    case 'gcd':    return `\\gcd\\!\\left(${all()}\\right)`;
    case 'lcm':    return `\\operatorname{lcm}\\!\\left(${all()}\\right)`;
    case 'comb':   return `\\binom{${a(0)}}{${a(1)}}`;
    case 'perm':   return `P\\!\\left(${a(0)},\\,${a(1)}\\right)`;
    // ── Especiais ────────────────────────────────────────────────────────────
    case 'erf':    return `\\operatorname{erf}\\!\\left(${a(0)}\\right)`;
    case 'erfc':   return `\\operatorname{erfc}\\!\\left(${a(0)}\\right)`;
    case 'gamma':  return `\\Gamma\\!\\left(${a(0)}\\right)`;
    case 'lgamma': return `\\ln\\Gamma\\!\\left(${a(0)}\\right)`;
    case 'digamma':return `\\psi\\!\\left(${a(0)}\\right)`;
    case 'beta':   return `\\mathrm{B}\\!\\left(${all()}\\right)`;
    case 'zeta':   return `\\zeta\\!\\left(${a(0)}\\right)`;
    // ── Álgebra linear (numpy / R) ───────────────────────────────────────────
    case 'norm':      return `\\left\\|${a(0)}\\right\\|`;
    case 'det':       return `\\det\\!\\left(${a(0)}\\right)`;
    case 'trace':     return `\\operatorname{tr}\\!\\left(${a(0)}\\right)`;
    case 'dot':       return `${a(0)} \\cdot ${a(1)}`;
    case 'cross':     return `${a(0)} \\times ${a(1)}`;
    case 'outer':     return `${a(0)} \\otimes ${a(1)}`;
    case 'inv':       return `${powerBase(args[0])}^{-1}`;
    case 'transpose': return `${powerBase(args[0])}^{\\top}`;
    case 'diag':      return `\\operatorname{diag}\\!\\left(${a(0)}\\right)`;
    case 'solve':     return `${powerBase(args[0])}^{-1}${a(1)}`;
    // ── Estatística ──────────────────────────────────────────────────────────
    case 'mean':   return `\\bar{${a(0)}}`;
    case 'std':    return `\\sigma\\!\\left(${a(0)}\\right)`;
    case 'var':    return `\\sigma^{2}\\!\\left(${a(0)}\\right)`;
    case 'median': return `\\operatorname{med}\\!\\left(${a(0)}\\right)`;
    case 'sum':    return `\\sum\\left(${a(0)}\\right)`;
    case 'prod':   return `\\prod\\left(${a(0)}\\right)`;
    case 'cumsum': return `\\operatorname{cumsum}\\!\\left(${a(0)}\\right)`;
    case 'max':    return `\\max\\!\\left(${all()}\\right)`;
    case 'min':    return `\\min\\!\\left(${all()}\\right)`;
    case 'clip':   return `\\operatorname{clip}\\!\\left(${all()}\\right)`;
    case 'corr':   return `\\rho\\!\\left(${all()}\\right)`;
    case 'cov':    return `\\operatorname{Cov}\\!\\left(${all()}\\right)`;
    // ── Default ──────────────────────────────────────────────────────────────
    default: {
      const dispName = name.split('.').pop() ?? name;
      return `\\operatorname{${dispName}}\\!\\left(${all()}\\right)`;
    }
  }
}

// ─── Conversor principal ──────────────────────────────────────────────────────
export function toLatex(node: ASTNode): string {
  switch (node.type) {
    case 'number':   return node.value;
    case 'variable': return varLatex(node.name);
    case 'abs':      return `\\left|${toLatex(node.operand)}\\right|`;
    case 'func':     return fnLatex(node.name, node.args);

    case 'unary': {
      const inner = toLatex(node.operand);
      if (node.op === '-') {
        return node.operand.type === 'binop'
          ? `-\\left(${inner}\\right)`
          : `-${inner}`;
      }
      return inner;
    }

    case 'binop': {
      const { op, left, right } = node;

      // Fração com \dfrac (tamanho display)
      if (op === '/') return `\\dfrac{${toLatex(left)}}{${toLatex(right)}}`;

      // Potência
      if (op === '**') return `${powerBase(left)}^{${toLatex(right)}}`;

      const L = wrap(left,  op, 'L');
      const R = wrap(right, op, 'R');

      if (op === '*') {
        // Multiplicação implícita para pares simples (2x, ab)
        const lSimple = left.type  === 'number' || left.type  === 'variable';
        const rIsVar  = right.type === 'variable';
        return (lSimple && rIsVar) ? `${L}\\,${R}` : `${L} \\cdot ${R}`;
      }

      return `${L} ${op} ${R}`;
    }
  }
}
