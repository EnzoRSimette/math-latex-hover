// src/latexRenderer.ts

/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-var-requires */

let _mj: any = null;
let _initPromise: Promise<void> | null = null;

function ensureInit(): Promise<void> {
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    const mod = require('mathjax-full/es5/node-main.js');
    _mj = await mod.init({ loader: { load: ['input/tex', 'output/svg'] } });
  })();
  return _initPromise;
}

export type FormulaColor = 'auto' | 'white' | 'black';

/**
 * Converte LaTeX → SVG → data URL base64.
 * @param color 'auto' mantém currentColor; 'white'/'black' substitui no SVG.
 */
export async function latexToSvg(latex: string, color: FormulaColor = 'auto'): Promise<string> {
  await ensureInit();

  const node: any = await _mj.tex2svgPromise(latex, { display: true, em: 16, ex: 8 });
  const fullHtml: string = _mj.startup.adaptor.outerHTML(node);

  const start = fullHtml.indexOf('<svg');
  const end   = fullHtml.lastIndexOf('</svg>') + 6;
  if (start < 0 || end < 6) throw new Error('MathJax não gerou SVG');

  let svg = fullHtml.slice(start, end);

  // Substitui currentColor se o usuário escolheu uma cor fixa
  if (color === 'white' || color === 'black') {
    svg = svg.replaceAll('currentColor', color);
  }

  const b64 = Buffer.from(svg, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${b64}`;
}

export function warmupMathJax(): void {
  ensureInit().catch(() => {});
}
