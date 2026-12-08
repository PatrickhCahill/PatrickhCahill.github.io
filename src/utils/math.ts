import katex from 'katex'

/**
 * Maths in cv.json is LaTeX between dollar signs, as in a paper: `$L^p$`
 * inline and `$$\sum_n a_n$$` on a line of its own. `\(…\)` and `\[…\]` work
 * too, and `\$` is a literal dollar sign. Like Pandoc, an opening `$` must be
 * followed by a non-space and a closing `$` preceded by one and not followed
 * by a digit, so "costs $5 or $10" stays plain text.
 */
const MATH = /\\\$|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=\S)((?:\\.|[^$\\])+)(?<=\S)\$(?!\d)/g

type MathSegment
  = | { type: 'text', value: string }
    | { type: 'math', value: string, display: boolean }

export function splitMath(source: string): MathSegment[] {
  const segments: MathSegment[] = []
  let text = ''
  let last = 0
  for (const match of source.matchAll(MATH)) {
    const [whole, display, bracket, paren, inline] = match
    text += source.slice(last, match.index)
    last = match.index + whole.length
    if (whole === '\\$') {
      text += '$'
      continue
    }
    if (text)
      segments.push({ type: 'text', value: text })
    text = ''
    segments.push({
      type: 'math',
      value: (display ?? bracket ?? paren ?? inline ?? '').trim(),
      display: display !== undefined || bracket !== undefined,
    })
  }
  text += source.slice(last)
  if (text)
    segments.push({ type: 'text', value: text })
  return segments
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`)
}

const rendered = new Map<string, string>()

/**
 * HTML for a cv.json string: plain text escaped, maths typeset by KaTeX at
 * build time. A TeX error stops the build and names the string it came from.
 */
export function renderMath(source: string): string {
  const cached = rendered.get(source)
  if (cached !== undefined)
    return cached

  const html = splitMath(source).map((segment) => {
    if (segment.type === 'text')
      return escapeHtml(segment.value)
    try {
      return katex.renderToString(segment.value, { displayMode: segment.display, throwOnError: true })
    }
    catch (error) {
      const reason = error instanceof Error
        ? error.message
        : String(error)
      throw new Error(`Could not typeset the maths in "${source}": ${reason}`)
    }
  }).join('')
  rendered.set(source, html)
  return html
}

const SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  ell: 'ℓ',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  sqrt: '√',
  sum: '∑',
  prod: '∏',
  int: '∫',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  ne: '≠',
  neq: '≠',
  sim: '∼',
  approx: '≈',
  to: '→',
  in: '∈',
  subset: '⊂',
  subseteq: '⊆',
  cup: '∪',
  cap: '∩',
  times: '×',
  cdot: '·',
  pm: '±',
  mid: '|',
  ldots: '…',
  dots: '…',
  cdots: '⋯',
  quad: ' ',
  qquad: ' ',
  left: '',
  right: '',
}

/** Letterlike double-struck capitals; the rest live in the maths alphanumerics. */
const LETTERLIKE: Record<string, string> = {
  C: 'ℂ',
  H: 'ℍ',
  N: 'ℕ',
  P: 'ℙ',
  Q: 'ℚ',
  R: 'ℝ',
  Z: 'ℤ',
}

function plainTex(tex: string): string {
  return tex
    .replace(/\\mathbb\s*\{?([A-Z])\}?/g, (_, letter: string) => LETTERLIKE[letter] ?? String.fromCodePoint(0x1D538 + letter.charCodeAt(0) - 65))
    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\(?:math[a-z]+|text[a-z]*|operatorname|boldsymbol)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\([a-z]+)/gi, (_, name: string) => SYMBOLS[name] ?? name)
    .replace(/\\[,;:! ]|~/g, ' ')
    .replace(/([_^])\{([^{}]*)\}/g, (_, mark: string, body: string) => body.length > 1
      ? `${mark}(${body})`
      : `${mark}${body}`)
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * A readable plain-text version for places that cannot hold markup: meta
 * tags, ARIA labels and image captions. `$\alpha$-stable` becomes
 * "α-stable" and `$\mathbb{Z}^{d+1}$` becomes "ℤ^(d+1)".
 */
export function plainMath(source: string): string {
  return splitMath(source)
    .map(segment => segment.type === 'text'
      ? segment.value
      : plainTex(segment.value))
    .join('')
}
