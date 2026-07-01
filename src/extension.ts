// src/extension.ts
import * as vscode from 'vscode';
import { MathLatexHoverProvider } from './hoverProvider';
import { warmupMathJax } from './latexRenderer';

export function activate(context: vscode.ExtensionContext): void {
  // Pré-aquece MathJax para que o primeiro hover seja rápido
  warmupMathJax();

  const provider = new MathLatexHoverProvider();

  context.subscriptions.push(
    vscode.languages.registerHoverProvider(
      [
        { scheme: 'file', language: 'python' },
        { scheme: 'file', language: 'r'      },
        { scheme: 'file', language: 'rmd'    },
        { scheme: 'file', language: 'qmd'    },
        { scheme: 'vscode-notebook-cell', language: 'python' },
        { scheme: 'vscode-notebook-cell', language: 'r'      },
      ],
      provider
    )
  );
}

export function deactivate(): void {}
