import { describe, expect, it } from 'vitest'
import rawCv from '../../cv.json'
import { cvSchema, publicationSchema, talkSchema, workSchema } from './schema'

describe('cvSchema', () => {
  it('accepts the cv.json shipped with the repository', () => {
    const result = cvSchema.safeParse(rawCv)

    expect(result.error?.issues).toBeUndefined()
    expect(result.success).toBe(true)
  })

  it('refuses two projects showing the same figure, whose ids would clash', () => {
    const project = { name: 'A', description: 'B', figure: 'change' }
    const result = cvSchema.safeParse({
      basics: { name: 'Tester', label: 'Dev' },
      projects: [
        project,
        { ...project, name: 'C' },
      ],
    })

    expect(result.success).toBe(false)
  })

  it('applies defaults for optional collections', () => {
    const parsed = cvSchema.parse({
      basics: { name: 'Tester', label: 'Dev' },
    })

    expect(parsed.work).toEqual([])
    expect(parsed.basics.theme).toBe('red')
  })

  it('treats an empty link as missing', () => {
    const parsed = cvSchema.parse({
      basics: { name: 'Tester', label: 'Dev', url: '' },
    })

    expect(parsed.basics.url).toBeUndefined()
  })

  it('rejects malformed dates', () => {
    const result = workSchema.safeParse({
      name: 'Acme',
      position: 'Dev',
      startDate: '2022/06/01',
    })

    expect(result.success).toBe(false)
  })

  it('accepts a bare year when the month is unknown', () => {
    const result = workSchema.safeParse({
      name: 'Acme',
      position: 'Dev',
      startDate: '2025',
      endDate: '2026',
    })

    expect(result.success).toBe(true)
  })

  it('rejects removed layout options instead of silently ignoring them', () => {
    const result = cvSchema.safeParse({
      basics: { name: 'Tester', label: 'Dev' },
      pageLayout: 'two',
    })

    expect(result.success).toBe(false)
  })
})

describe('publicationSchema', () => {
  it.each([
    '2401.01234',
    '2401.01234v2',
    '0704.0001',
    'math/0601001',
    'math.DS/0601001v3',
  ])('accepts arXiv identifier %s', (arxiv) => {
    expect(publicationSchema.safeParse({ name: 'Paper', arxiv }).success).toBe(true)
  })

  it.each([
    'https://arxiv.org/abs/2401.01234',
    'arXiv:2401.01234',
    '2401.123',
  ])('rejects arXiv value %s', (arxiv) => {
    expect(publicationSchema.safeParse({ name: 'Paper', arxiv }).success).toBe(false)
  })

  it('accepts a bare DOI and rejects a doi.org address', () => {
    expect(publicationSchema.safeParse({ name: 'Paper', doi: '10.1007/s00440-024-01234-5' }).success).toBe(true)
    expect(publicationSchema.safeParse({ name: 'Paper', doi: 'https://doi.org/10.1007/s00440-024-01234-5' }).success).toBe(false)
  })

  it('accepts a PDF in public/ as well as an address', () => {
    expect(publicationSchema.safeParse({ name: 'Paper', pdf: '/papers/paper.pdf' }).success).toBe(true)
    expect(publicationSchema.safeParse({ name: 'Paper', pdf: 'https://example.com/paper.pdf' }).success).toBe(true)
  })

  it('treats empty identifiers as missing', () => {
    const parsed = publicationSchema.parse({
      name: 'Paper',
      arxiv: '',
      doi: '',
      pdf: '',
    })

    expect(parsed.arxiv).toBeUndefined()
    expect(parsed.doi).toBeUndefined()
    expect(parsed.pdf).toBeUndefined()
  })

  it('rejects an unknown status', () => {
    expect(publicationSchema.safeParse({ name: 'Paper', status: 'draft' }).success).toBe(false)
  })
})

describe('talkSchema', () => {
  it('needs a title and date; the event is optional', () => {
    expect(talkSchema.safeParse({ title: 'Talk', event: 'Seminar', date: '2026-05' }).success).toBe(true)
    expect(talkSchema.safeParse({ title: 'Poster', date: '2026' }).success).toBe(true)
    expect(talkSchema.safeParse({ event: 'Seminar', date: '2026-05' }).success).toBe(false)
    expect(talkSchema.safeParse({ title: 'Talk', event: 'Seminar' }).success).toBe(false)
  })

  it('accepts a poster with authors, a summary, a local PDF and a preview', () => {
    expect(talkSchema.safeParse({
      title: 'Poster',
      date: '2026',
      type: 'poster',
      authors: ['P. H. Cahill', 'K. Webster'],
      summary: 'What it shows.',
      pdf: '/research/poster.pdf',
      image: '/research/poster.webp',
    }).success).toBe(true)
  })

  it('rejects a preview path that leaves public/', () => {
    expect(talkSchema.safeParse({ title: 'Poster', date: '2026', image: '/research/../secret.png' }).success).toBe(false)
  })

  it('rejects an unknown talk type', () => {
    expect(talkSchema.safeParse({
      title: 'Talk',
      event: 'Seminar',
      date: '2026-05',
      type: 'keynote-ish',
    }).success).toBe(false)
  })
})
