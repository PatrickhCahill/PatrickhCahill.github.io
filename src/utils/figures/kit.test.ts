import { scaleLinear } from 'd3-scale'
import { describe, expect, it } from 'vitest'
import { seededGaussian } from '../seed'
import { densities, fill, formatNumber, histogramBars, histogramOutline, packUnit, sampleDistance, ticks, unpackUnit } from './kit'

const BINS = {
  domain: [0, 1],
  count: 4,
} as const

describe('figure kit', () => {
  it('makes densities that integrate to one, counting outliers in the end bins', () => {
    const density = densities([-5, 0.1, 0.3, 0.6, 0.9, 7], BINS)
    expect(density.reduce((sum, d) => sum + d * 0.25, 0)).toBeCloseTo(1, 12)
    expect(density).toEqual([8 / 6, 4 / 6, 4 / 6, 8 / 6])
  })

  it('draws one bar per bin and an outline across their tops', () => {
    const x = scaleLinear([0, 1], [0, 100])
    const y = scaleLinear([0, 2], [50, 0])
    const bars = histogramBars([1, 2, 0, 1], BINS, x, y)
    expect(bars).toHaveLength(4)
    expect(bars.every(bar => bar.height >= 0 && bar.width > 0)).toBe(true)
    expect(bars[1]!.height).toBe(50)
    expect(histogramOutline([1, 2, 0, 1], BINS, x, y)).toMatch(/^M0,25/)
  })

  it('measures the distance between samples as the mean quantile gap', () => {
    const normal = seededGaussian(1)
    const samples = Array.from({ length: 500 }, () => normal())
    expect(sampleDistance(samples, samples)).toBe(0)
    expect(sampleDistance(samples, samples.map(v => v + 0.3))).toBeCloseTo(0.3, 10)
  })

  it('fills placeholders and leaves unknown ones alone', () => {
    expect(fill('At {a} and {b}', { a: 1 })).toBe('At 1 and {b}')
  })

  it('writes numbers with a true minus sign, and no sign on a rounded zero', () => {
    expect(formatNumber(-0.384, 2)).toBe('−0.38')
    expect(formatNumber(-0.001, 2)).toBe('0.00')
    expect(formatNumber(0.5, 1)).toBe('0.5')
  })

  it('packs values in [0, 1] to within half a byte step, clamping the rest', () => {
    const values = [0, 0.25, 0.5, 0.999, 1, -0.2, 1.3]
    const back = unpackUnit(packUnit(values))
    values.forEach((value, i) => expect(Math.abs(back[i]! - Math.min(1, Math.max(0, value)))).toBeLessThanOrEqual(0.5 / 255))
  })

  it('makes ticks free of rounding noise', () => {
    expect(ticks(0, 0.3, 0.1)).toEqual([0, 0.1, 0.2, 0.3])
  })
})

describe('seeded normal draws', () => {
  it('have mean zero and variance one, and repeat for a seed', () => {
    const normal = seededGaussian(7)
    const draws = Array.from({ length: 40_000 }, () => normal())
    const mean = draws.reduce((sum, x) => sum + x, 0) / draws.length
    const variance = draws.reduce((sum, x) => sum + (x - mean) ** 2, 0) / draws.length
    expect(mean).toBeCloseTo(0, 1)
    expect(variance).toBeCloseTo(1, 1)
    const again = seededGaussian(7)
    expect(draws.slice(0, 5)).toEqual(Array.from({ length: 5 }, () => again()))
  })
})
