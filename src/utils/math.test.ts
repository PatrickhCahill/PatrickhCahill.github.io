import { describe, expect, it } from 'vitest'
import { plainMath, renderMath, splitMath } from './math'

describe('splitMath', () => {
  it('finds inline and display maths', () => {
    expect(splitMath('Bounds in $L^p$ and $$\\sum_n a_n$$ hold')).toEqual([
      { type: 'text', value: 'Bounds in ' },
      { type: 'math', value: 'L^p', display: false },
      { type: 'text', value: ' and ' },
      { type: 'math', value: '\\sum_n a_n', display: true },
      { type: 'text', value: ' hold' },
    ])
  })

  it('accepts \\(…\\) and \\[…\\]', () => {
    expect(splitMath('\\(x\\) and \\[y\\]')).toEqual([
      { type: 'math', value: 'x', display: false },
      { type: 'text', value: ' and ' },
      { type: 'math', value: 'y', display: true },
    ])
  })

  it.each([
    'Costs $5 or $10',
    'A lone $ sign',
    'Spaced $ x $ is not maths',
    'Nothing to see',
  ])('leaves %s as text', (source) => {
    expect(splitMath(source)).toEqual([
      { type: 'text', value: source },
    ])
  })

  it('turns \\$ into a literal dollar', () => {
    expect(splitMath('Paid \\$5 for $x$')).toEqual([
      { type: 'text', value: 'Paid $5 for ' },
      { type: 'math', value: 'x', display: false },
    ])
  })

  it('allows escaped characters inside maths', () => {
    expect(splitMath('$\\{x\\}$')).toEqual([
      { type: 'math', value: '\\{x\\}', display: false },
    ])
  })
})

describe('renderMath', () => {
  it('escapes plain text', () => {
    expect(renderMath('A <b> & "c"')).toBe('A &#60;b&#62; &#38; &#34;c&#34;')
  })

  it('typesets maths with KaTeX', () => {
    const html = renderMath('Walks on $\\mathbb{Z}^d$')
    expect(html.startsWith('Walks on <span class="katex">')).toBe(true)
    expect(html).toContain('<annotation encoding="application/x-tex">\\mathbb{Z}^d</annotation>')
  })

  it('marks display maths', () => {
    expect(renderMath('$$x$$')).toContain('katex-display')
  })

  it('names the string when the TeX is wrong', () => {
    expect(() => renderMath('Broken $\\frac{1}$')).toThrow('Could not typeset the maths in "Broken $\\frac{1}$"')
  })
})

describe('plainMath', () => {
  it.each([
    ['$\\alpha$-stable processes', 'α-stable processes'],
    ['Walks on $\\mathbb{Z}^{d+1}$', 'Walks on ℤ^(d+1)'],
    ['$L^p$ bounds for $p \\ge 2$', 'L^p bounds for p ≥ 2'],
    ['$\\mathbb{E}[X]$', '𝔼[X]'],
    ['$\\frac{1}{2}$', '(1)/(2)'],
    ['$\\operatorname{Var}(X_n)$', 'Var(X_n)'],
    ['$\\log n$ mixing', 'log n mixing'],
    ['No maths at all', 'No maths at all'],
  ])('reads %s as %s', (source, expected) => {
    expect(plainMath(source)).toBe(expected)
  })
})
