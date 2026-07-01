// src/hoverProvider.ts

import * as vscode from 'vscode';
import { tryParse, isMathNode, Language } from './mathParser';
import { toLatex, setCustomSymbols } from './latexConverter';
import { extractFullExpression, findInnermostExpr } from './expressionFinder';
import { latexToSvg, FormulaColor } from './latexRenderer';

function getLang(doc: vscode.TextDocument): Language {
  return doc.languageId === 'python' ? 'python' : 'r';
}

function waitOrCancel(ms: number, token: vscode.CancellationToken): Promise<boolean> {
  return new Promise(resolve => {
    if (token.isCancellationRequested) { resolve(true); return; }
    const t = setTimeout(() => resolve(false), ms);
    token.onCancellationRequested(() => { clearTimeout(t); resolve(true); });
  });
}

export class MathLatexHoverProvider implements vscode.HoverProvider {

  async provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    token: vscode.CancellationToken
  ): Promise<vscode.Hover | undefined> {

    const cfg = vscode.workspace.getConfiguration('mathLatexHover');
    if (!cfg.get<boolean>('enabled', true)) return undefined;

    // ── Configs ───────────────────────────────────────────────────────────────
    const showCode   = cfg.get<boolean>('showCode', true);
    const color      = cfg.get<FormulaColor>('formulaColor', 'auto');
    const customSyms = cfg.get<Record<string, string>>('customSymbols', {});

    // Injeta símbolos customizados no conversor (leitura por valor a cada hover
    // para pegar mudanças no settings.json sem recarregar a extensão)
    setCustomSymbols(customSyms);

    // ── Delay extra ───────────────────────────────────────────────────────────
    const extraMs = cfg.get<number>('extraDelay', 0);
    if (extraMs > 0) {
      const cancelled = await waitOrCancel(extraMs, token);
      if (cancelled) return undefined;
    }

    if (token.isCancellationRequested) return undefined;

    // ── Parse ────────────────────────────────────────────────────────────────
    const lang = getLang(document);
    const line = document.lineAt(position.line).text;
    const col  = position.character;

    const full = extractFullExpression(line, lang);
    if (!full) return undefined;

    const fullAst = tryParse(full.expr, lang);
    if (!fullAst || !isMathNode(fullAst)) return undefined;

    let fullLatex: string;
    try { fullLatex = toLatex(fullAst); } catch { return undefined; }

    let innerLatex: string | null = null;
    const inner = findInnermostExpr(line, col);
    if (inner && inner !== full.expr) {
      const innerAst = tryParse(inner, lang);
      if (innerAst && isMathNode(innerAst)) {
        try { innerLatex = toLatex(innerAst); } catch { /* ignora */ }
      }
    }

    if (token.isCancellationRequested) return undefined;

    // ── Renderiza SVG ────────────────────────────────────────────────────────
    let svgDataUrl: string;
    try {
      svgDataUrl = await latexToSvg(fullLatex, color);
    } catch {
      // Fallback sem imagem
      const md = new vscode.MarkdownString('', true);
      md.isTrusted = true;
      md.appendMarkdown(`\n\n---\n\n\`\`\`latex\n${fullLatex}\n\`\`\``);
      return new vscode.Hover(md);
    }

    if (token.isCancellationRequested) return undefined;

    // ── Monta hover ──────────────────────────────────────────────────────────
    const md = new vscode.MarkdownString('', true);
    md.isTrusted = true;
    md.supportHtml = true;

    md.appendMarkdown('\n\n---\n\n');

    // Subexpressão no cursor (se diferente da fórmula completa)
    if (innerLatex && innerLatex !== fullLatex) {
      md.appendMarkdown(`*cursor:* \`${innerLatex}\`\n\n`);
    }

    // SVG renderizado
    md.appendMarkdown(`![formula](${svgDataUrl})\n\n`);

    // Código LaTeX bruto (opcional)
    if (showCode) {
      md.appendMarkdown(`\`\`\`latex\n${fullLatex}\n\`\`\``);
    }

    return new vscode.Hover(md);
  }
}
