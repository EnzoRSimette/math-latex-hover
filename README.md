# Math LaTeX Hover

Passe o mouse sobre qualquer fórmula em Python ou R e, após **1,5 segundos**, veja ela renderizada em LaTeX no tooltip.

---

## Como funciona

| Código Python | LaTeX gerado |
|---|---|
| `math.cos(math.sqrt(abs((a+b)**2) + abs((b-a)**1)))` | $\cos\!\left(\sqrt{\|(a+b)^2\| + \|(b-a)^1\|}\right)$ |
| `(x - mu) / math.sqrt(sigma**2 + epsilon)` | $(x - \mu) / \sqrt{\sigma^2 + \varepsilon}$ |
| `math.log(p / (1 - p))` | $\ln\!\left(\dfrac{p}{1-p}\right)$ |
| `math.comb(n, k) * p**k * (1-p)**(n-k)` | $\binom{n}{k} \cdot p^k \cdot (1-p)^{n-k}$ |

### Comportamento do delay

```
mouse para   →   VSCode espera editor.hover.delay (300 ms)
                 →   nosso provider espera (hoverDelay - 300) ms a mais
                     →   tooltip aparece
                         Total: ~1500 ms
```

Se o mouse mover qualquer momento antes, o timer é cancelado imediatamente (sem flickering).

---

## Instalação

### Pré-requisitos
- [Node.js](https://nodejs.org) v16+
- VSCode 1.74+ (suporte a KaTeX em tooltips)

### Desenvolvimento / Teste

```bash
git clone ...
cd math-latex-hover
npm install
npm run compile   # gera ./out/
```

Pressione **F5** no VSCode para abrir o Extension Development Host e testar.

### Empacotar como `.vsix`

```bash
npm install -g @vscode/vsce
vsce package
# gera math-latex-hover-0.1.0.vsix
```

**Instalar no VSCode:**  
Extensions panel → `⋯` → *Install from VSIX...*

---

## Configurações

```jsonc
// settings.json
{
  // Delay total em ms (padrão: 1500)
  "mathLatexHover.hoverDelay": 1500,

  // Ligar/desligar sem desinstalar
  "mathLatexHover.enabled": true,

  // Delay nativo do VSCode (não mexa — a extensão desconta automaticamente)
  "editor.hover.delay": 300
}
```

> **Dica:** Se quiser ver mais rápido durante testes, baixe para `"mathLatexHover.hoverDelay": 800`.

---

## Funções suportadas

### Python — `math.*`, `np.*`, `numpy.*`, `scipy.*`

| Código | LaTeX |
|--------|-------|
| `math.sqrt(x)` | `\sqrt{x}` |
| `abs(x)` / `np.abs(x)` | `\|x\|` |
| `math.cos/sin/tan(x)` | `\cos/\sin/\tan` |
| `math.acos/asin/atan(x)` | `\arccos/\arcsin/\arctan` |
| `math.cosh/sinh/tanh(x)` | `\cosh/\sinh/\tanh` |
| `math.exp(x)` | `e^{x}` |
| `math.log(x)` | `\ln(x)` |
| `math.log(x, b)` | `\log_b(x)` |
| `math.log2/log10(x)` | `\log_2/\log_{10}` |
| `math.floor/ceil(x)` | `\lfloor x \rfloor / \lceil x \rceil` |
| `math.factorial(n)` | `n!` |
| `math.comb(n, k)` | `\binom{n}{k}` |
| `math.perm(n, k)` | `P(n,k)` |
| `math.gcd(a, b)` | `\gcd(a,b)` |
| `math.erf(x)` | `\operatorname{erf}(x)` |
| `math.gamma(x)` | `\Gamma(x)` |
| `np.dot(a, b)` | `a \cdot b` |
| `np.cross(a, b)` | `a \times b` |
| `np.norm(x)` | `\|x\|` |
| `np.det(A)` | `\det(A)` |
| `np.mean(x)` | `\bar{x}` |
| `np.std(x)` | `\sigma(x)` |
| `np.var(x)` | `\sigma^2(x)` |

### R

| Código | LaTeX |
|--------|-------|
| `sqrt(x)` | `\sqrt{x}` |
| `abs(x)` | `\|x\|` |
| `cos/sin/tan(x)` | `\cos/\sin/\tan` |
| `log(x)` | `\ln(x)` |
| `log(x, b)` | `\log_b(x)` |
| `exp(x)` | `e^{x}` |
| `x^n` | `x^{n}` |
| `floor/ceiling(x)` | `\lfloor x \rfloor / \lceil x \rceil` |
| `choose(n, k)` | `\binom{n}{k}` |
| `factorial(n)` | `n!` |

### Variáveis → Símbolos automáticos

```python
pi, math.pi   →  π        alpha, beta, gamma  →  α β γ
math.inf      →  ∞        sigma, mu, omega    →  σ μ ω
x_1, sigma_i  →  x₁, σᵢ  math.e              →  e
```

---

## Dois níveis de preview

Quando você passa o mouse dentro de uma expressão aninhada, a extensão mostra:

1. **🔬 Subexpressão** — os parênteses mais internos ao redor do cursor
2. **📐 Fórmula completa** — o lado direito da atribuição toda

---

## Limitações conhecidas

- Expressões multi-linha não são suportadas (apenas a linha do cursor)
- Indexação de arrays (`x[0]`) é ignorada pelo parser
- `lambda`, list comprehensions e chamadas encadeadas complexas podem não parsear

---

## Licença

MIT
