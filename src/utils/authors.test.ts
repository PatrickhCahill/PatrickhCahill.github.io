import { describe, expect, it } from 'vitest'
import { isSameAuthor } from './authors'

describe('isSameAuthor', () => {
  it.each([
    'P. H. Cahill',
    'Patrick Cahill',
    'P Cahill',
    'Cahill, P. H.',
    'cahill, patrick',
  ])('matches %s to the full name', (author) => {
    expect(isSameAuthor(author, 'Patrick H. Cahill')).toBe(true)
  })

  it.each([
    'J. Cahill',
    'P. Cahillane',
    'A. Coauthor',
    'Cahill',
    '',
  ])('does not match %s', (author) => {
    expect(isSameAuthor(author, 'Patrick H. Cahill')).toBe(false)
  })

  it('ignores accents', () => {
    expect(isSameAuthor('É. Galois', 'Évariste Galois')).toBe(true)
    expect(isSameAuthor('E. Galois', 'Évariste Galois')).toBe(true)
  })
})
